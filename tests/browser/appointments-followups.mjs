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
const center = "/doctor/appointments";
const wallet = "/patient/wallet/appointments";
const profile = "/doctor/patients/DEMO-P001";
const agenda = main.locator(".review-records > li");
const form = main.locator(".care-form");
const field = name => form.getByLabel(name, { exact: true });
const dialog = page.getByRole("dialog");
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
  if (process.env.APPOINTMENT_SCREENSHOTS !== "1") return;
  const path = `artifacts/phase-08h/${name}.png`;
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
    if (name === "patient") {
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      if (width < 768) {
        await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
        const nav = await page.locator("#primary-nav").boundingBox();
        const body = await main.locator(".wallet").boundingBox();
        assert.ok(body.y + body.height <= nav.y + 1);
        await page.evaluate(() => window.scrollTo(0, 0));
      }
    } else await fits();
    if ([390, 1366].includes(width)) await shot(`${name}-${width}-${mode}`);
  }
  for (const width of [360, 1366]) {
    await page.setViewportSize({ width, height: 900 });
    await page.evaluate(() => { document.documentElement.style.fontSize = "200%"; });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    await page.evaluate(() => { document.documentElement.style.fontSize = ""; });
  }
}

async function confirm(capture) {
  await button("Review appointment action").click();
  await dialog.waitFor();
  assert.ok(await button("Cancel confirmation").evaluate(node => document.activeElement === node));
  if (capture) await shot(capture, dialog);
  await button("Confirm").click();
  await dialog.waitFor({ state: "hidden" });
}

async function changeTimes(start, end) {
  await field("Start (required)").fill(start);
  await field("End (required)").fill(end);
}

async function booking(day) {
  await select("Appointment type (required)").selectOption("Initial consultation");
  await field("Purpose (required)").fill("Fictional appointment purpose");
  await field("Location (required)").fill("Example Clinic");
  await changeTimes(day + "T14:00", day + "T14:30");
}

async function action(name, reason, capture) {
  await button(name).click();
  if (reason) await form.getByRole("textbox", { name: "Reason (required)" }).fill(reason);
  await confirm(capture);
  await main.getByText("Appointment updated.", { exact: true }).waitFor();
}

try {
  await page.goto(center + "/DEMO-F01");
  await title("Doctor sign-in required").waitFor();
  await shot("sign-in");
  await link("Doctor sign-in").click();
  await login();
  await page.getByRole("navigation", { name: "Doctor" }).getByRole("link", { name: "Appointments", exact: true }).click();
  await title("Appointment Center").waitFor();
  await agenda.first().waitFor();
  for (const mode of ["Light", "Dark"]) {
    await theme(mode);
    await matrix("center", mode);
    await agenda.filter({ hasText: "Ari Sample" }).getByRole("link", { name: "View appointment" }).click();
    await title("DEMO-F01").waitFor();
    assert.equal(await page.locator("main").count(), 1);
    assert.equal(await page.getByRole("navigation", { name: "Patient" }).count(), 0);
    await matrix("detail", mode);
    await link("Back to Appointment Center").click();
    await agenda.first().waitFor();
  }
  await theme("System");
  for (const colorScheme of ["dark", "light"]) {
    await page.emulateMedia({ colorScheme });
    await page.waitForFunction(mode => getComputedStyle(document.documentElement).colorScheme.includes(mode), colorScheme);
  }
  console.log("14/14 center and 14/14 detail layouts in Light and Dark, System and 200% text passed.");
  const calendar = main.locator(".appointment-calendar");
  await shot("calendar", calendar);
  const today = calendar.locator('[aria-pressed="true"]');
  await today.focus();
  await page.keyboard.press("ArrowRight");
  await page.waitForFunction(() => document.activeElement?.getAttribute("aria-pressed") === "true");
  assert.match(await today.getAttribute("aria-label"), /27 December/);
  assert.equal(await today.evaluate(node => getComputedStyle(node).outlineStyle), "solid");
  await button("Next month").click();
  await title("January 2027").waitFor();
  await button("Previous month").click();
  await title("December 2026").waitFor();
  await button("Today").click();
  await shot("daily-agenda", agenda.filter({ hasText: "Ari Sample" }));
  await button("List view").click();
  await title("Appointment list").waitFor();
  assert.equal(await agenda.count(), 4);
  await shot("appointment-list");
  await main.getByRole("searchbox").fill("Ari Sample");
  assert.equal(await agenda.count(), 2);
  await select("Status").selectOption("Requested");
  await select("Appointment type").selectOption("Routine follow-up");
  await main.getByLabel("From date", { exact: true }).fill("2026-12-28");
  await main.getByLabel("Through date", { exact: true }).fill("2026-12-28");
  assert.equal(await agenda.count(), 1);
  await shot("pending-requests");
  await main.getByRole("searchbox").fill("no fictional match");
  await title("No matching appointments").waitFor();
  await button("Clear filters").click();
  await button("Create appointment").click();
  await shot("scheduling-form", form);
  await select("Patient (required)").selectOption("DEMO-P001");
  await confirm();
  await main.getByRole("alert").waitFor();
  await shot("validation", form);
  await booking("2026-12-26");
  await changeTimes("2026-12-26T12:10", "2026-12-26T12:40");
  await confirm();
  await main.getByRole("alert").getByText(/overlaps/).waitFor();
  await shot("conflict", form);
  await changeTimes("2026-12-26T14:00", "2026-12-26T14:30");
  await confirm();
  await page.waitForURL("**/doctor/appointments/DEMO-AP*");
  const newPath = new URL(page.url()).pathname;
  await title("Appointment history").waitFor();
  await shot("appointment-detail");
  await button("Reschedule appointment").click();
  await changeTimes("2026-12-26T15:00", "2026-12-26T15:30");
  await form.getByRole("textbox", { name: "Reason (required)" }).fill("Fictional rescheduling reason");
  await shot("reschedule", form);
  await confirm();
  await main.getByText("Appointment updated.", { exact: true }).waitFor();
  await main.getByText(/Previous time/).waitFor();
  await shot("history", title("Appointment history").locator(".."));
  await navigate("/doctor/dashboard");
  await title("Welcome, Dr Mira Sample").waitFor();
  assert.equal(await main.locator(".clinical-metrics dd").nth(3).innerText(), "2");
  await shot("dashboard");
  await button("Notifications, 3 unread").click();
  await page.locator("dialog summary").filter({ hasText: "Appointment notices" }).click();
  await page.getByRole("dialog").getByText("Schedule change confirmed", { exact: true }).waitFor();
  await shot("notifications", dialog);
  await dialog.getByRole("button", { name: "Read appointment notice" }).first().click();
  await page.keyboard.press("Escape");
  await navigate(newPath);
  await action("Cancel appointment", "Fictional cancellation reason", "cancel-confirmation");
  await main.getByText("Cancelled", { exact: true }).waitFor();
  await link("Clinical timeline").click();
  await summary("Appointment cancelled").waitFor();
  await summary("Appointment cancelled").click();
  await shot("timeline", summary("Appointment cancelled").locator(".."));
  assert.equal(await summary("Appointment rescheduled").count(), 1);
  assert.equal(await summary("Appointment confirmed").count(), 1);
  assert.doesNotMatch(await main.innerText(), /Fictional cancellation reason/);
  await link("Open appointment").click();
  await title("Appointment history").waitFor();
  await navigate(center + "/DEMO-R01");
  await action("Accept request");
  await main.getByText("Confirmed", { exact: true }).waitFor();
  await navigate(center + "/DEMO-F02");
  await main.getByText(/Proposed time/).waitFor();
  await action("Decline request", "Fictional reason");
  await main.getByText("Confirmed", { exact: true }).waitFor();
  await navigate(profile);
  await summary("More clinical tools").click();
  await link("Appointments & follow-ups").click();
  await title("Patient appointment history").waitFor();
  assert.equal(await agenda.count(), 3);
  await navigate("/doctor/patient-view?patient=DEMO-P001");
  await main.getByText("Read-only Patient View", { exact: true }).waitFor();
  assert.doesNotMatch(await main.innerText(), /Fictional appointment purpose|Fictional cancellation reason/);
  assert.equal(await button("Request appointment").count(), 0);
  await navigate(center);
  await summary("Appointment test options").click();
  await select("Appointment scenario").selectOption("empty");
  await main.getByText("Loading appointments").waitFor();
  await title("No appointments").waitFor();
  await shot("empty", title("No appointments").locator("../.."));
  await select("Appointment scenario").selectOption("error");
  await main.getByRole("alert").waitFor();
  await shot("retry");
  await button("Retry").click();
  await title("No appointments").waitFor();
  await select("Appointment scenario").selectOption("sample");
  await agenda.first().waitFor();
  for (const path of [center + "/unknown", center + "/DEMO-F03", center + "?patient=DEMO-P103", center + "?patient=DEMO-P001&patient=DEMO-P104"]) {
    await navigate(path);
    await title("Appointment unavailable").waitFor();
    assert.doesNotMatch(await main.innerText(), /Ari Sample|Lee Sample|Revoked fixture/);
  }
  await shot("denied");
  await navigate(center + "/DEMO-F01");
  await title("DEMO-F01").waitFor();
  await page.clock.fastForward(15 * 60000);
  await action("Mark completed");
  await main.getByText("Completed", { exact: true }).waitFor();
  await page.clock.fastForward(16 * 60000);
  await title("Session expired").waitFor();
  for (const doctor of sampleDoctors.slice(1)) {
    await navigate("/doctor/sign-in");
    await login(doctor.number);
    await navigate(center);
    await title("Access denied").waitFor();
  }
  await navigate("/patient/sign-in");
  await button("Fill example").click();
  await button("Preview sign-in").click();
  await title("Home").waitFor();
  await title("Next confirmed appointment").waitFor();
  await navigate("/patient/wallet");
  await link("Appointments & follow-ups Bookings and requests").waitFor();
  await shot("wallet", main.locator(".wallet"));
  await link("Appointments & follow-ups Bookings and requests").click();
  await page.waitForURL("**" + wallet);
  await title("Next confirmed appointment").waitFor();
  for (const mode of ["light", "dark"]) {
    await page.emulateMedia({ colorScheme: mode });
    await page.waitForFunction(value => getComputedStyle(document.documentElement).colorScheme.includes(value), mode);
    await matrix("patient", mode);
  }
  await button("Request appointment").click();
  await booking("2026-12-29");
  await shot("patient-request", form);
  await confirm();
  await main.getByText("Request updated.", { exact: true }).waitFor();
  await summary("Initial consultation").click();
  await button("Withdraw request").click();
  await confirm();
  await summary("Cast review").click();
  await button("Request rescheduling").click();
  await changeTimes("2026-12-29T15:00", "2026-12-29T15:30");
  await form.getByRole("textbox", { name: "Reason (required)" }).fill("Fictional patient request");
  await shot("patient-reschedule", form);
  await confirm();
  await summary("Rescheduling requested").first().waitFor();
  assert.equal(await button("Accept request").count(), 0);
  await navigate("/notifications");
  await main.getByText("Rescheduling requested", { exact: true }).waitFor();
  await navigate(center);
  await title("Access denied").waitFor();
  await navigate("/doctor/sign-in");
  await login();
  await navigate(center + "/DEMO-F01");
  await title("DEMO-F01").waitFor();
  assert.doesNotMatch(await main.innerText(), /Fictional patient request|Fictional cancellation reason/);
  await page.clock.fastForward(11 * 60000);
  await action("Mark missed");
  await main.getByText("Missed", { exact: true }).waitFor();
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
    assert.doesNotMatch(decodeURIComponent(url), /Fictional appointment|Fictional patient|Fictional cancellation|Ari Sample/i);
  }
  assert.deepEqual(warnings, []);
  console.log("14/14 patient layouts, calendar, requests, booking lifecycle, notifications, timeline, session cleanup and privacy passed.");
} finally {
  await browser.close();
}
