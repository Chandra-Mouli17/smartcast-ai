import assert from "node:assert/strict";
import { chromium } from "playwright-core";

const origin = new URL(process.env.SMOKE_BASE_URL ?? "http://127.0.0.1:3000");
assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(origin.hostname));
const browser = await chromium.launch({channel: "chrome"});
const page = await browser.newPage({baseURL: origin.href, reducedMotion: "reduce", colorScheme: "light"});
const errors = [];
page.on("pageerror", error => errors.push(error.message));
page.on("console", message => {
  if (message.type() === "error") errors.push(message.text().slice(0, 300));
});
const button = name => page.getByRole("button", {name, exact: true});
const nav = page.getByRole("navigation", { name: "Patient" });
const colors = { light: "rgb(248, 250, 252)", dark: "rgb(15, 23, 42)" };
const sizes = [[360,800], [390,844], [430,932], [768,1024], [1280,800], [1366,900], [1920,1080]];
const labels = ["Home", "Monitoring", "Battery", "Smart Wallet", "Profile"];
async function expectTheme(mode) {
  await page.waitForFunction(bg => getComputedStyle(document.body).backgroundColor === bg, colors[mode], { timeout: 5000 });
}

async function checkContrast() {
  const ratios = await page.evaluate(() => {
    const probe = document.createElement("span");
    document.body.append(probe);
    function luminance(token) {
      probe.style.color = "var(--" + token + ")";
      const [r, g, b] = getComputedStyle(probe).color.match(/\d+/g).map(channel => {
        const n = Number(channel) / 255;
        return n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    }
    const pairs = [
      ["ink","canvas"], ["muted","canvas"], ["muted","surface"], ["action","soft"],
      ["on-action","action"], ["positive","connected-bg"], ["hero-text","hero-end"],
      ["chart","surface"], ["focus","canvas"], ["control-line","surface"],
    ];
    const values = pairs.map(([text, bg]) => {
      const a = luminance(text), b = luminance(bg);
      return [text, bg, (Math.max(a,b) + .05) / (Math.min(a,b) + .05)];
    });
    probe.remove();
    return values;
  });
  for (const [text, bg, ratio] of ratios) {
    assert.ok(ratio >= (["chart","focus","control-line"].includes(text) ? 3 : 4.5), text + "/" + bg + " " + ratio);
  }
}
async function checkPage() {
  const issues = await page.evaluate(() => {
    const problems = [];
    if (document.documentElement.scrollWidth > innerWidth) problems.push("page overflow");
    for (const el of document.querySelectorAll("h1,h2,h3,main .card,nav a,.theme-options button,.btn,.icon-button,summary")) {
      const box = el.getBoundingClientRect();
      if (!box.width) continue;
      if (box.x < -1 || box.right > innerWidth + 1 || el.scrollWidth > el.clientWidth + 1)
        problems.push("clipped " + el.outerHTML.slice(0,85));
      if (el.matches("a,button,summary") && Math.min(box.width, box.height) < 44)
        problems.push("small control " + el.outerHTML.slice(0,85));
    }
    return problems;
  });
  assert.deepEqual(issues, [], page.url() + " at " + page.viewportSize().width + " " + issues.join(", "));
}

try {
  await page.goto("/patient/dashboard");
  await nav.waitFor();
  await page.evaluate(() => document.fonts.ready);
  await expectTheme("light");
  await page.emulateMedia({ colorScheme: "dark" });
  await expectTheme("dark");
  await button("Light").click();
  await expectTheme("light");
  await page.reload();
  await expectTheme("light");
  await button("Collapse sidebar").click();
  assert.ok((await nav.boundingBox()).width < 100);
  await button("Expand sidebar").click();
  assert.ok((await nav.boundingBox()).width > 150);

  for (const mode of ["light", "dark"]) {
    await page.setViewportSize({width: 1280, height: 800});
    await page.goto("/patient/dashboard");
    await button(mode === "light" ? "Light" : "Dark").click();
    await page.emulateMedia({colorScheme: mode === "light" ? "dark" : "light"});
    await page.reload();
    await expectTheme(mode);
    await checkContrast();
    for (const destination of ["dashboard","monitoring","battery","wallet","profile","../settings","../notifications","../design-system"]) {
      await page.goto("/patient/" + destination + (destination === "monitoring" ? "?simulation=fixed" : ""));
      await page.evaluate(() => document.fonts.ready);
      await expectTheme(mode);
      if (destination === "monitoring") {
        await page.locator(".recharts-line-curve").waitFor();
        await page.getByText("View data table").click();
        await page.waitForFunction(() => document.querySelectorAll("tbody tr").length === 61);
        assert.deepEqual((await page.locator("tbody td").allTextContents()).slice(-4),["29","29.1","29.2","29.3"]);
      }
      for (const [width,height] of sizes) {
        await page.setViewportSize({ width, height });
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
        await checkPage();
        if (destination !== "../design-system") {
          assert.deepEqual(await nav.getByRole("link").allTextContents(), labels);
          const active = await nav.locator("[aria-current=page]").allTextContents();
          assert.deepEqual(active, destination.startsWith(".") ? [] : [await page.locator("h1").innerText()]);
          const box = await nav.boundingBox();
          if (width < 768) {
            assert.ok(Math.abs(box.y + box.height - height) <= 2, "navigation must stay at viewport bottom");
            const clear = await page.evaluate(() => {
              window.scrollTo(0, document.documentElement.scrollHeight);
              const visible = document.querySelector("footer summary").getBoundingClientRect().bottom <=
                document.querySelector("nav").getBoundingClientRect().top;
              window.scrollTo(0, 0);
              return visible;
            });
            assert.ok(clear, "bottom navigation obscures footer");
          } else assert.ok(box.x + box.width <= 260 && box.height > box.width);
        }
        if (destination === "monitoring") {
          assert.ok(await page.locator(".chart").evaluate(el =>
            el.querySelector("svg").getBoundingClientRect().width <= el.clientWidth + 1));
        }
        if (destination === "dashboard" && [390, 1366].includes(width) ||
            destination === "monitoring" && width === 1280) {
          await page.mouse.move(0,0);
          await page.screenshot({ path: `artifacts/phase-02/${destination}-${width}-${mode}.png` });
        }
      }
    }
    console.log(mode, "8 pages × 7 widths passed");
  }

  await page.setViewportSize({ width:390, height:844 });
  await button("System").click();
  await expectTheme("light");
  await page.emulateMedia({colorScheme:"dark"});
  await expectTheme("dark");
  await page.getByRole("tab", {name:"Loading"}).focus();
  await page.keyboard.press("ArrowRight");
  assert.equal(await page.getByRole("tab", {name:"Empty"}).getAttribute("aria-selected"), "true");
  await button("Open dialog").click();
  await page.getByRole("dialog").waitFor();
  await page.keyboard.press("Escape");
  assert.ok(await button("Open dialog").evaluate(el => el === document.activeElement));
  await button("Examples").click();
  await page.keyboard.press("Tab");
  assert.ok(await page.locator(".dropdown a").first().evaluate(el => el === document.activeElement));
  await page.keyboard.press("Escape");
  assert.ok(await page.locator(".dropdown").isHidden());
  await page.getByRole("switch").focus();
  await page.keyboard.press("Space");
  assert.ok(await page.getByRole("switch").isChecked());
  await page.goto("/doctor/dashboard");
  assert.equal(await nav.count(),0);
  await page.goto("/patient/dashboard");
  await page.setViewportSize({width:360, height:800});
  const larger = await page.addStyleTag({content:"html { font-size:200% }"});
  await checkPage();
  assert.ok(await nav.locator("span").evaluateAll(labels => labels.every(label =>
    label.clientHeight <= parseFloat(getComputedStyle(label).lineHeight) + 1)));
  await larger.evaluate(el => el.remove());
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  assert.equal(await page.evaluate(() => document.activeElement.id), "main-content");
  await page.getByRole("link", {name:"Notifications", exact:true}).click();
  await page.waitForURL("**/notifications");
  await nav.getByText("Profile").click();
  await page.getByRole("link", { name: "Language preferences" }).click();
  await page.waitForURL("**/settings#language");
  assert.deepEqual(errors, []);
  console.log("Theme, sidebar, keyboard, clinician separation and secondary links passed. No browser errors.");
} finally {
  await browser.close();
}
