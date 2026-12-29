import assert from "node:assert/strict";
import { chromium } from "playwright-core";

const origin = new URL(process.env.SMOKE_BASE_URL ?? "http://127.0.0.1:3000");
assert.ok(["localhost","127.0.0.1","[::1]"].includes(origin.hostname));
const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage({ baseURL: origin.href, colorScheme: "light", reducedMotion: "reduce", timezoneId: "Asia/Kolkata" });
await page.clock.install({ time: new Date("2026-12-26T06:30:00Z") });
page.setDefaultTimeout(15000);
const issues = [];
const requests = [];
page.on("pageerror", error => issues.push(error.message));
page.on("console", message => { if (["warning","error"].includes(message.type())) issues.push(page.url() + " " + message.text()); });
page.on("request", request => requests.push({ url: request.url(), method: request.method(), body: request.postData() }));
const main = page.getByRole("main");
const nav = page.getByRole("navigation", { name: "Doctor", exact: true });
const heading = name => page.getByRole("heading", { name, exact: true });
const button = name => page.getByRole("button", { name, exact: typeof name === "string" });
const link = (name, root = page) => root.getByRole("link", { name, exact: true });
const visible = locator => locator.waitFor({ state: "visible" });
const bell = count => button(new RegExp(`^Notifications, ${count} unread$`));
const scenario = main.getByRole("combobox", { name: "Dashboard scenario" });
const widths = [360,390,430,768,1280,1366,1920];
const section = id => page.locator("#" + id);

async function shot(name, target) {
  if (process.env.DOCTOR_SCREENSHOTS !== "1") return;
  const path = "artifacts/phase-08a/" + name + ".png";
  if (target) await target.screenshot({ path, caret: "initial" });
  else {
    await page.evaluate(() => window.scrollTo(0,0));
    await page.screenshot({ path, fullPage: true, caret: "initial" });
  }
}

async function login() {
  await visible(heading("Doctor Portal"));
  await button("Fill example").click();
  await button("Get sample code").click();
  await page.getByLabel("Six-digit code").fill("123456");
  await button("Verify code").click();
  await visible(heading("Welcome, Dr Mira Sample"));
  await visible(bell(3));
}

async function configuredTheme(mode) {
  await button("Choose theme").click();
  await button(mode).click();
}

async function layout(width) {
  const value = await page.evaluate(() => ({
    overflow: document.documentElement.scrollWidth - innerWidth,
    aside: document.querySelector(".clinical-sidebar").getBoundingClientRect().left,
    main: document.querySelector("main").getBoundingClientRect().left,
  }));
  assert.ok(value.overflow <= 1, `Unexpected overflow at ${width}px`);
  assert.equal(value.main > value.aside, width >= 1024);
}

async function focus(locator) {
  await page.waitForFunction(node => document.activeElement === node, await locator.elementHandle());
}

async function openBell(count) {
  await bell(count).focus();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog", { name: "Your notifications" });
  await visible(dialog);
  await focus(dialog.getByRole("button", { name: "Close", exact: true }));
  return dialog;
}

try {
  await page.goto("/doctor/dashboard");
  await visible(heading("Doctor sign-in required"));
  await link("Doctor sign-in", main).click();
  await login();
  assert.equal(await page.getByRole("navigation", { name: "Patient", exact: true }).count(), 0);
  assert.deepEqual(await nav.getByRole("link").allTextContents(), ["Dashboard", "Patients", "Monitoring", "Alerts", "Appointments", "Reports", "Settings", "Profile"]);
  assert.deepEqual(await main.locator(".clinical-metrics dd").allTextContents(), ["4","1","1","1"]);
  assert.match(await section("priority-alerts").innerText(), /Critical[\s\S]+Acknowledged · In review/);
  assert.doesNotMatch(await main.innerText(), /Ren Sample|Lee Sample|Revoked fixture|different clinician/);
  assert.match(await main.innerText(), /Routine follow-up[\s\S]+New symptom entry/);
  assert.deepEqual(await main.locator(".clinical-connectivity dd").allTextContents(), ["1","1","1","1"]);

  for (const mode of ["light", "dark"]) {
    await page.emulateMedia({ colorScheme: mode, reducedMotion: "reduce" });
    assert.ok((await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme)).includes(mode));
    for (const width of widths) {
      await page.setViewportSize({ width, height: width < 768 ? 880 : 960 });
      await layout(width);
      if ([390,1366].includes(width) || (width === 768 && mode === "light")) await shot(`dashboard-${width}-${mode}`);
      const panel = await openBell(3);
      const rect = await panel.boundingBox();
      assert.ok(rect.x >= 0 && rect.x + rect.width <= width + 1);
      await page.keyboard.press("Escape");
      await panel.waitFor({ state: "hidden" });
      await focus(bell(3));
    }
  }
  console.log("14/14 dashboard and 14/14 notification panel layouts passed in Light and Dark");

  await page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1366, height: 960 });
  await shot("sidebar", page.locator(".clinical-sidebar"));
  await shot("priority-alerts", section("priority-alerts"));
  await shot("recent-patients", section("recent-patients"));
  const dialog = await openBell(3);
  await shot("notification-panel", dialog);
  const alert = dialog.getByRole("listitem").filter({ hasText: "Cast concern flagged" });
  await alert.getByRole("button", { name: "Mark as read", exact: true }).click();
  await visible(alert.getByRole("status").filter({ hasText: "Read" }));
  await focus(alert.getByRole("heading", { name: "Cast concern flagged for clinical review" }));
  assert.match(await alert.innerText(), /Acknowledged · In review/);
  await page.keyboard.press("Escape");
  await focus(bell(2));
  assert.equal(await main.locator(".clinical-metrics dd").nth(2).innerText(), "1");

  for (const label of ["Patients","Monitoring","Alerts","Appointments","Reports","Settings","Profile"]) {
    await link(label, nav).click();
    await visible(heading(label === "Patients" ? "Patient directory" : label === "Monitoring" ? "Advanced sensor analytics" :
      label === "Alerts" ? "Alert Center" : label === "Appointments" ? "Appointment Center" :
        label === "Reports" ? "Reports Center" : label === "Settings" ? "Appearance" : "Clinician profile"));
    await visible(heading(label));
    await visible(bell(2));
  }
  await link("Dashboard", nav).click();
  await visible(section("recent-patients"));
  await link("Open Patient View").click();
  await visible(heading("Ari Sample"));
  await main.getByText("DEMO-D001", { exact: true }).waitFor();
  await link("Dashboard", nav).click();
  await visible(heading("Welcome, Dr Mira Sample"));
  await page.setViewportSize({ width: 360, height: 880 });
  await page.evaluate(() => { document.documentElement.style.fontSize = "200%"; });
  await layout(360);
  await openBell(2);
  await page.keyboard.press("Escape");
  await focus(bell(2));
  assert.equal(await bell(2).evaluate(node => getComputedStyle(node).outlineStyle), "solid");
  await page.evaluate(() => { document.documentElement.style.fontSize = ""; });
  await configuredTheme("Dark");
  await configuredTheme("System");
  assert.equal(await page.evaluate(() => localStorage.getItem("smartcast.theme")), "system");

  await main.getByText("Dashboard test options", { exact: true }).click();
  await scenario.selectOption("empty");
  await visible(main.getByText("Loading clinical dashboard", { exact: true }));
  await main.getByText("No assigned patients in this view.", { exact: true }).waitFor();
  assert.deepEqual(await main.locator(".clinical-metrics dd").allTextContents(), ["0","0","0","0"]);
  await shot("empty");
  await scenario.selectOption("error");
  await visible(main.getByRole("alert"));
  assert.deepEqual(await main.locator(".clinical-metrics dd").allTextContents(), Array(4).fill("Unavailable"));
  await shot("error-retry");
  await button("Retry").click();
  await main.getByText("No assigned patients in this view.", { exact: true }).waitFor();
  await scenario.selectOption("sample");
  await visible(bell(2));
  await button("Sign out").click();
  await login();
  await link("Choose a portal").click();
  await link("Patient Portal").click();
  await button("Fill example").click();
  await button("Preview sign-in").click();
  await visible(heading("Home"));
  await page.locator(".preview-links summary").click();
  await link("Doctor dashboard").click();
  await visible(heading("Access denied"));
  assert.equal(await bell(3).count(), 0);
  await shot("unauthorized");

  const storage = await page.evaluate(async () => ({
    local: Object.keys(localStorage), session: Object.keys(sessionStorage), cookie: document.cookie, db: await indexedDB.databases(),
  }));
  assert.ok(storage.local.every(key => ["smartcast.theme","smartcast.language"].includes(key)));
  assert.deepEqual(storage.session, []);
  assert.equal(storage.cookie, "");
  assert.deepEqual(storage.db, []);
  for (const request of requests) {
    assert.equal(new URL(request.url).origin, origin.origin);
    assert.equal(request.method, "GET");
    assert.equal(request.body, null);
    assert.doesNotMatch(decodeURIComponent(request.url), /Cast concern flagged|Ren Sample|Lee Sample|DEMO-A0/);
  }
  assert.deepEqual(issues, []);
  console.log("Authorized counts, alert read isolation, clinical navigation, focus restoration, 200% text, retry, account switching and privacy passed");
} finally {
  await browser.close();
}
