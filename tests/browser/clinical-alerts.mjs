import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { samples } from "../../src/data/mock/accounts.ts";
import { sampleDoctors } from "../../src/data/mock/portal-accounts.ts";

const origin = new URL(process.env.SMOKE_BASE_URL ?? "http://127.0.0.1:3000");
assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(origin.hostname));
const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage({ baseURL: origin.href, timezoneId: "Asia/Kolkata", colorScheme: "light", reducedMotion: "reduce" });
await page.clock.install({ time: new Date("2026-12-26T06:30:00Z") });
page.setDefaultTimeout(20000);
const warnings = [];
const requests = [];
page.on("pageerror", error => warnings.push(error.message));
page.on("console", message => { if (["warning", "error"].includes(message.type())) warnings.push(message.text()); });
page.on("request", request => requests.push([request.url(), request.method(), request.postData()]));

const main = page.getByRole("main");
const title = name => page.getByRole("heading", { name, exact: true });
const button = name => page.getByRole("button", { name, exact: true });
const link = name => main.getByRole("link", { name, exact: true });
const select = name => main.getByRole("combobox", { name, exact: true });
const summary = name => main.locator("summary").filter({ hasText: name });
const bell = count => page.locator(`button[aria-label="Notifications, ${count} unread"]`);
const panel = page.getByRole("dialog", { name: "Your notifications" });
const center = "/doctor/alerts";
const critical = center + "/DEMO-A01";
const timeline = "/doctor/patients/DEMO-P001/timeline";
const cards = main.locator(".review-records > li");
async function navigate(path) {
  await page.waitForFunction(() => typeof window.next?.router?.push === "function");
  await page.evaluate(path => window.next.router.push(path), path);
  await page.waitForURL(url => url.pathname + url.search === path);
}

async function login(number = samples.doctor) {
  await title("Doctor Portal").waitFor();
  await page.getByLabel("Mobile number", { exact: true }).fill(number);
  await button("Get sample code").click();
  await page.getByLabel("Six-digit code").fill("123456");
  await button("Verify code").click();
  await title(number === samples.doctor ? "Welcome, Dr Mira Sample" : "Access denied").waitFor();
}

async function shot(name, target) {
  if (process.env.CLINICAL_ALERT_SCREENSHOTS !== "1") return;
  const path = `artifacts/phase-08g/${name}.png`;
  if (target) await target.screenshot({ path });
  else await page.screenshot({ path });
}

async function theme(mode) {
  await button("Choose theme").click();
  await button(mode).click();
  if (mode !== "System") await page.waitForFunction(value =>
    getComputedStyle(document.documentElement).colorScheme === value, mode.toLowerCase());
}

async function fits() {
  const dimensions = await page.evaluate(() => {
    const nav = document.querySelector(".clinical-sidebar").getBoundingClientRect();
    const main = document.querySelector("main").getBoundingClientRect();
    return { width: innerWidth, nav: nav.toJSON(), main: main.toJSON(), fits: document.documentElement.scrollWidth <= innerWidth + 1,
      clear: main.left >= nav.right - 1 || main.top >= nav.bottom - 1 };
  });
  assert.ok(dimensions.fits && dimensions.clear, JSON.stringify(dimensions));
}

async function matrix(name, mode) {
  for (const width of [360, 390, 430, 768, 1280, 1366, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    await page.evaluate(() => window.scrollTo(0, 0));
    await fits();
    if ([390, 1366].includes(width)) await shot(`${name}-${width}-${mode}`);
    if (name === "center") {
      await bell(3).focus();
      await page.keyboard.press("Enter");
      await panel.waitFor();
      const box = await panel.boundingBox();
      assert.ok(box.x >= 0 && box.x + box.width <= width + 1);
      assert.ok(await panel.evaluate(node => node.scrollWidth <= node.clientWidth + 1));
      if (width === 390) await shot(`panel-${mode}`, panel);
      await page.keyboard.press("Escape");
      await panel.waitFor({ state: "hidden" });
      assert.ok(await bell(3).evaluate(node => document.activeElement === node));
    }
  }
  for (const width of [360, 1366]) {
    await page.setViewportSize({ width, height: 900 });
    await page.evaluate(() => { document.documentElement.style.fontSize = "200%"; });
    await fits();
    await page.evaluate(() => { document.documentElement.style.fontSize = ""; });
  }
}

async function action(name, note, capture) {
  await button(name).click();
  if (note) await main.getByRole("textbox").fill(note);
  await button("Review action").click();
  const dialog = page.getByRole("dialog");
  await dialog.waitFor();
  assert.ok(await button("Cancel confirmation").evaluate(node => node === document.activeElement));
  if (capture) await shot(capture, dialog);
  await button("Confirm").click();
  await dialog.waitFor({ state: "hidden" });
  await button("Review action").waitFor({ state: "hidden" });
}

try {
  await page.goto(critical);
  await title("Doctor sign-in required").waitFor();
  await shot("sign-in-required");
  await link("Doctor sign-in").click();
  await login();
  await page.getByRole("navigation", { name: "Doctor", exact: true }).getByRole("link", { name: "Alerts", exact: true }).click();
  await title("Alert Center").waitFor();
  await cards.first().waitFor();
  assert.equal(await cards.count(), 5);
  assert.match(await cards.first().innerText(), /Critical.*|Cast concern/);
  for (const mode of ["Light", "Dark"]) {
    await theme(mode);
    await matrix("center", mode);
    await cards.first().getByRole("link", { name: "View details" }).click();
    await title("DEMO-A01").waitFor();
    assert.equal(await page.locator("main").count(), 1);
    assert.equal(await page.getByRole("navigation", { name: "Patient", exact: true }).count(), 0);
    await matrix("detail", mode);
    await link("Back to Alert Center").click();
    await cards.first().waitFor();
  }
  await theme("System");
  for (const colorScheme of ["dark", "light"]) {
    await page.emulateMedia({ colorScheme });
    await page.waitForFunction(mode => getComputedStyle(document.documentElement).colorScheme.includes(mode), colorScheme);
  }
  console.log("14/14 Alert Center, 14/14 alert detail and 14/14 notification panel layouts passed, including System and 200% text.");
  const search = main.getByRole("searchbox", { name: "Search alerts" });
  await search.focus();
  await page.keyboard.press("Tab");
  assert.ok(await select("Severity").evaluate(node => node === document.activeElement && getComputedStyle(node).outlineStyle === "solid"));
  await search.fill("Dev Sample");
  assert.equal(await cards.count(), 1);
  await search.fill("");
  await select("Severity").selectOption("warning");
  await select("Workflow status").selectOption("Resolved");
  await select("Patient").selectOption("DEMO-P105");
  await main.getByLabel("From date", { exact: true }).fill("2026-12-26");
  await main.getByLabel("Through date", { exact: true }).fill("2026-12-26");
  assert.equal(await cards.count(), 1);
  await shot("filters");
  await main.getByLabel("Through date", { exact: true }).fill("2026-12-25");
  await main.getByRole("alert").waitFor();
  await title("No matching alerts").waitFor();
  await shot("invalid-range");
  await button("Clear filters").click();
  await select("Sort alerts").selectOption("newest");
  assert.match(await cards.first().innerText(), /Device connection interrupted/);
  await button("Clear filters").click();
  await bell(3).click();
  await shot("notification-panel", panel);
  const item = panel.getByRole("listitem").filter({ hasText: "Device connection interrupted" });
  await item.getByRole("button", { name: "Mark as read" }).click();
  await bell(2).waitFor({ state: "attached" });
  assert.match(await item.innerText(), /Not acknowledged/);
  await button("Mark all as read").click();
  await bell(0).waitFor({ state: "attached" });
  await item.getByRole("link", { name: "View details" }).click();
  await title("DEMO-A02").waitFor();
  await main.getByText(/No eligible escalation recipient/).waitFor();
  await button("Acknowledge alert").click();
  await button("Review action").click();
  await page.keyboard.press("Escape");
  await page.waitForFunction(() => document.activeElement?.textContent === "Review action");
  await button("Review action").click();
  await shot("acknowledgment", page.getByRole("dialog"));
  await button("Confirm").click();
  await main.getByText("Alert acknowledged.", { exact: true }).waitFor();
  assert.equal(await button("Resolve alert").count(), 0);
  await navigate(critical);
  await title("DEMO-A01").waitFor();
  await shot("critical-detail");
  await button("Request escalation").click();
  await main.getByRole("textbox").fill("Fictional escalation reason");
  await shot("escalation", main.locator(".care-form"));
  await button("Review action").click();
  await button("Confirm").click();
  await main.getByText("Escalation requested.", { exact: true }).waitFor();
  assert.equal(await button("Resolve alert").count(), 0);
  await button("Record clinical review").click();
  await main.getByRole("textbox").fill("Fictional review narrative");
  await shot("review", main.locator(".care-form"));
  await button("Review action").click();
  await button("Confirm").click();
  await main.getByText("Clinical review recorded.", { exact: true }).waitFor();
  await navigate("/doctor/dashboard");
  await title("Welcome, Dr Mira Sample").waitFor();
  assert.equal(await main.locator(".clinical-metrics dd").nth(2).innerText(), "1");
  await shot("dashboard");
  await navigate(critical);
  await action("Resolve alert", "Fictional resolution reason", "resolution");
  await main.getByText("Alert resolved.", { exact: true }).waitFor();
  await shot("history", title("Alert history").locator(".."));
  await link("Clinical timeline").click();
  await summary("Alert resolved").waitFor();
  const count = await main.locator(".timeline-item").count();
  assert.equal(await summary("Escalation requested").count(), 1);
  assert.doesNotMatch(await main.innerText(), /Fictional review narrative|Fictional escalation reason/);
  await summary("Alert resolved").click();
  await shot("timeline", summary("Alert resolved").locator(".."));
  await link("Open alert detail").click();
  await title("DEMO-A01").waitFor();
  await navigate(timeline);
  await summary("Alert resolved").waitFor();
  assert.equal(await main.locator(".timeline-item").count(), count);
  await navigate("/doctor/dashboard");
  await title("Welcome, Dr Mira Sample").waitFor();
  assert.equal(await main.locator(".clinical-metrics dd").nth(2).innerText(), "0");
  await navigate("/doctor/patients/DEMO-P001");
  await summary("Patient-specific alerts").click();
  await link("Patient alert history").click();
  await title("Patient alert history").waitFor();
  assert.equal(await cards.count(), 1);
  await navigate(center);
  await summary("Alert demo options").click();
  await select("Alert scenario").selectOption("empty");
  await main.getByText("Loading alerts").waitFor();
  await title("No alerts").waitFor();
  await shot("empty");
  await select("Alert scenario").selectOption("error");
  await main.getByRole("alert").waitFor();
  await shot("error-retry");
  await button("Retry").click();
  await title("No alerts").waitFor();
  await select("Alert scenario").selectOption("sample");
  await cards.first().waitFor();
  for (const path of [center + "/unknown", center + "/DEMO-A04", center + "/DEMO-A05", center + "?patient=DEMO-P103"]) {
    await navigate(path);
    await title("Alert unavailable").waitFor();
    assert.doesNotMatch(await main.innerText(), /Ari Sample|Lee Sample|Cast concern|Revoked fixture/);
  }
  await shot("denied");
  await navigate(critical);
  await title("DEMO-A01").waitFor();
  await page.clock.fastForward(30 * 60_000 + 1000);
  await title("Session expired").waitFor();
  for (const doctor of sampleDoctors.slice(1)) {
    await navigate("/doctor/sign-in");
    await login(doctor.number);
    await navigate(critical);
    await title("Access denied").waitFor();
  }
  await navigate("/patient/sign-in");
  await button("Fill example").click();
  await button("Preview sign-in").click();
  await title("Home").waitFor();
  await navigate(critical);
  await title("Access denied").waitFor();
  await navigate("/notifications");
  await title("Your notifications").waitFor();
  await main.getByText("Care update", { exact: true }).waitFor();
  assert.doesNotMatch(await main.innerText(), /DEMO-A|Fictional review|escalation|Dr Jules/);
  for (const mode of ["Light", "Dark"]) {
    await page.emulateMedia({ colorScheme: mode.toLowerCase() });
    await page.waitForFunction(value => getComputedStyle(document.documentElement).colorScheme.includes(value), mode.toLowerCase());
    for (const width of [360, 390, 430, 768, 1280, 1366, 1920]) {
      await page.setViewportSize({ width, height: 900 });
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      if ([390, 1366].includes(width)) await shot(`patient-${width}-${mode}`);
      if (width < 768) {
        await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
        const nav = await page.getByRole("navigation", { name: "Patient" }).boundingBox();
        const content = await main.locator(".card").boundingBox();
        assert.ok(content.y + content.height <= nav.y + 1);
        await page.evaluate(() => window.scrollTo(0, 0));
      }
    }
  }
  await navigate("/doctor/sign-in");
  await login();
  await navigate(critical);
  await title("DEMO-A01").waitFor();
  await bell(3).waitFor();
  assert.equal(await button("Resolve alert").count(), 0);
  await page.reload();
  await title("Doctor sign-in required").waitFor();
  const storage = await page.evaluate(async () => ({ local: Object.keys(localStorage), session: Object.keys(sessionStorage),
    cookies: document.cookie, db: await indexedDB.databases(), caches: await caches.keys() }));
  assert.ok(storage.local.every(key => ["smartcast.theme", "smartcast.language"].includes(key)));
  assert.deepEqual(storage.session, []);
  assert.equal(storage.cookies, "");
  assert.deepEqual(storage.db, []);
  assert.deepEqual(storage.caches, []);
  for (const [url, method, body] of requests) {
    assert.equal(new URL(url).origin, origin.origin);
    assert.equal(method, "GET");
    assert.equal(body, null);
    assert.doesNotMatch(decodeURIComponent(url), /Fictional review|Fictional resolution|Fictional escalation|Dev Sample|Cast concern/i);
  }
  assert.deepEqual(warnings, []);
  console.log("14/14 patient notification layouts, alert workflow, timeline, counts, access, cleanup and privacy passed.");
} finally {
  await browser.close();
}
