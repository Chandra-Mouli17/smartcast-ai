import assert from "node:assert/strict";
import { chromium } from "playwright-core";

const origin = new URL(process.env.SMOKE_BASE_URL ?? "http://127.0.0.1:3000");
assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(origin.hostname));
const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage({ baseURL: origin.href, colorScheme: "light", reducedMotion: "reduce" });
page.setDefaultTimeout(8000);
const errors = [];
page.on("pageerror", error => errors.push(error.message));
page.on("console", message => {
  if (message.type() === "error") errors.push(message.text().slice(0, 300));
});
const button = name => page.getByRole("button", {name, exact: true});
const link = name => page.getByRole("link", {name, exact: true});
const menu = button("Navigation menu");
const header = page.getByRole("banner");
const mobileNav = page.getByRole("navigation", {name: "Mobile"});
const patientNav = page.getByRole("navigation", {name: "Patient"});

async function chooseTheme(name) {
  await button("Choose theme").click();
  await button(name).click();
  assert.ok(await page.locator("#public-theme").isHidden());
}
async function checkTheme(mode) {
  await page.waitForFunction(expected => getComputedStyle(document.documentElement).colorScheme === expected, mode);
  const bg = await page.locator(".landing").evaluate(el => getComputedStyle(el).backgroundColor);
  assert.equal(bg, mode === "dark" ? "rgb(30, 41, 59)" : "rgb(255, 255, 255)");
}
async function checkLayout() {
  const issues = await page.evaluate(() => {
    const failed = [];
    if (document.documentElement.scrollWidth > innerWidth) failed.push("page overflow");
    for (const el of document.querySelectorAll(".landing :is(a:not(.skip),button,h1,h2,h3,p,.reading-label)")) {
      const box = el.getBoundingClientRect();
      if (!box.width) continue;
      if (box.left < -1 || box.right > innerWidth + 1 || el.scrollWidth > el.clientWidth + 1)
        failed.push("overflow " + el.innerText);
      if (el.matches("a,button") && Math.min(box.height, box.width) < 44)
        failed.push("small target " + el.innerText);
    }
    return failed;
  });
  assert.deepEqual(issues, [], page.viewportSize().width + "px " + issues.join(", "));
}
async function openSection(name, id) {
  if (await menu.isVisible()) await menu.click();
  await header.getByRole("link", {name, exact: true}).click();
  await page.waitForURL("**/#" + id);
  assert.ok(await mobileNav.isHidden());
  assert.ok(await page.locator("#" + id).evaluate(el => el.getBoundingClientRect().top < innerHeight));
}

try {
  await page.goto("/");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  assert.equal(await page.evaluate(() => document.activeElement.id), "main-content");
  await page.goto("/");
  await checkTheme("light");
  await button("Choose theme").focus();
  await page.keyboard.press("Enter");
  await page.locator("#public-theme").waitFor();
  await page.keyboard.press("Escape");
  assert.ok(await page.locator("#public-theme").isHidden());
  await page.emulateMedia({colorScheme:"dark"});
  await checkTheme("dark");

  for (const mode of ["light", "dark"]) {
    await page.emulateMedia({colorScheme: mode === "light" ? "dark" : "light"});
    await chooseTheme(mode === "dark" ? "Dark" : "Light");
    await page.reload();
    await checkTheme(mode);
    assert.equal(await patientNav.count(), 0);
    assert.equal(await page.locator("#features li").count(), 4);
    assert.equal(await page.locator("#how-it-works li").count(), 4);
    await page.evaluate(() => document.fonts.ready);
    await page.locator("figure img").evaluate(img => img.decode());
    for (const [width,height] of [[360,800],[390,844],[768,1024],[1366,900],[1920,1080]]) {
      await page.setViewportSize({width,height});
      await page.mouse.move(0,0);
      await checkLayout();
      assert.equal(await menu.isVisible(), width < 768);
      if (width === 390 || width === 1366) {
        const size = width === 390 ? "mobile" : "desktop";
        await page.screenshot({path: `artifacts/phase-03/${size}-${mode}.png`, fullPage:true});
      }
      if (width < 768) {
        await menu.focus();
        await page.keyboard.press("Enter");
        await mobileNav.waitFor();
        await checkLayout();
        await page.keyboard.press("Escape");
        assert.ok(await menu.evaluate(el => el === document.activeElement));
      }
      await openSection("Features","features");
      await openSection("How It Works","how-it-works");
      await openSection("Home","home");
      await link("Get Started").click();
      await page.waitForURL("**/#portals");
      await page.getByRole("contentinfo").getByText("Home").click();
      await page.waitForURL("**/#home");
    }
    console.log(mode, "5 landing layouts, navigation, portal section and theme persistence passed");
  }
  await chooseTheme("System");
  await checkTheme("light");
  for (const width of [1366,360]) {
    await page.setViewportSize({width, height: 800});
    await page.goto("/");
    if (width === 360) {
      const style = await page.addStyleTag({content:"html{font-size:200%}"});
      await checkLayout();
      await style.evaluate(el => el.remove());
      await menu.click();
    }
    await header.getByRole("link", {name:"Sign In"}).click();
    await page.waitForURL("**/login");
    await page.getByRole("heading", {name:"Choose your portal"}).waitFor();
  }

  for (const role of ["patient","doctor"]) {
    const name = role === "patient" ? "Patient Portal" : "Doctor Portal";
    await page.goto("/");
    await link("Get Started").click();
    await link(name).click();
    await page.waitForURL("**/" + role + "/sign-in");
    await page.getByRole("heading", {name}).waitFor();
    assert.equal(await link("Explore " + role + " preview").count(), 0);
    await page.goto("/" + role + "/dashboard");
    await page.waitForURL("**/" + role + "/dashboard");
    assert.equal(await patientNav.count(), role === "patient" ? 1 : 0);
    if (role === "doctor") await page.getByRole("heading", { name: "Doctor sign-in required" }).waitFor();
  }
  await page.goto("/login?role=unknown");
  await page.getByRole("heading", {name:"Choose your portal"}).waitFor();

  for (const width of [360,390]) {
    await page.setViewportSize({width, height: 740});
    await page.goto("/");
    await link("Explore SmartCast AI").click();
    await page.waitForURL("**/patient/dashboard");
    await patientNav.waitFor();
    assert.deepEqual(await patientNav.getByRole("link").allTextContents(),
      ["Home","Monitoring","Battery","Smart Wallet","Profile"]);
    const cards = page.locator("main .shortcut");
    assert.equal(await cards.count(), 3);
    for (const card of await cards.all()) {
      await card.evaluate(el => el.scrollIntoView({block:"center"}));
      const box = await card.boundingBox();
      assert.ok(box.y >= 0 && box.y + box.height <= (await patientNav.boundingBox()).y);
      await card.click({trial:true});
    }
  }
  assert.deepEqual(errors, []);
  console.log("Skip link, 200% text, sign-in, role previews, demo and mobile card clearance passed");
} finally {
  await browser.close();
}
