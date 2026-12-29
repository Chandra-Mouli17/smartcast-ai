import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { chromium } from "playwright-core";
import { samplePatientReference, samples } from "../../src/data/mock/accounts.ts";
import { sampleDoctors } from "../../src/data/mock/portal-accounts.ts";

const origin = new URL(process.env.SMOKE_BASE_URL ?? "http://127.0.0.1:3000");
assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(origin.hostname));
const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage({
  baseURL: origin.href, timezoneId: "Asia/Kolkata", reducedMotion: "reduce", colorScheme: "light",
});
await page.clock.install({ time: new Date("2026-12-26T06:30:00Z") });
page.setDefaultTimeout(20_000);
const errors = [];
const requests = [];
page.on("pageerror", error => errors.push(error.message));
page.on("console", message => {
  if (["warning", "error"].includes(message.type())) errors.push(page.url() + " " + message.text());
});
page.on("request", request => requests.push({ url: request.url(), method: request.method(), body: request.postData() }));

const route = "/doctor/monitoring";
const main = page.getByRole("main");
const heading = name => page.getByRole("heading", { name, exact: true });
const button = name => page.getByRole("button", { name, exact: true });
const link = name => page.getByRole("link", { name, exact: true });
const choose = name => main.getByRole("combobox", { name, exact: true });
const summary = title => main.locator("summary").filter({ hasText: new RegExp("^" + title + "$") });
const chart = main.locator(".analytics-chart");
const exportButton = button("Export simulated CSV");
const searchText = "Unknown clinical search marker";
const widths = [360, 390, 430, 768, 1280, 1366, 1920];

async function shot(name, target) {
  if (process.env.DOCTOR_ANALYTICS_SCREENSHOTS !== "1") return;
  const path = "artifacts/phase-08c/" + name + ".png";
  if (target) await target.screenshot({ path, caret: "initial" });
  else {
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({ path, caret: "initial", fullPage: true });
  }
}

async function navigate(path) {
  await page.waitForFunction(() => typeof window.next?.router?.push === "function");
  await page.evaluate(path => window.next.router.push(path), path);
  await page.waitForURL(url => url.pathname + url.search === path);
}

async function login(number = samples.doctor) {
  await heading("Doctor Portal").waitFor();
  await page.getByLabel("Mobile number", { exact: true }).fill(number);
  await button("Get sample code").click();
  await page.getByLabel("Six-digit code").fill("123456");
  await button("Verify code").click();
  await heading(number === samples.doctor ? "Welcome, Dr Mira Sample" : "Access denied").waitFor();
}

async function focus(locator) {
  await page.waitForFunction(node => document.activeElement === node, await locator.elementHandle());
}

async function layout(width) {
  await page.setViewportSize({ width, height: width < 768 ? 880 : 960 });
  await page.waitForFunction(() => {
    const holder = document.querySelector(".analytics-chart");
    const svg = holder?.querySelector("svg");
    return svg && Math.abs(svg.getBoundingClientRect().width - holder.clientWidth) <= 2;
  });
  const result = await page.evaluate(() => {
    const aside = document.querySelector(".clinical-sidebar").getBoundingClientRect();
    const content = document.querySelector("main").getBoundingClientRect();
    const navigation = [...document.querySelectorAll(".clinical-sidebar nav a")];
    const menuControls = [...document.querySelectorAll(".doctor-analytics :is(select,input,button,summary)")]
      .filter(element => element.getClientRects().length);
    return { overflow: document.documentElement.scrollWidth - innerWidth,
      clearance: content.left >= aside.right - 1 || content.top >= aside.bottom - 1,
      navigationClips: navigation.some(element => element.scrollWidth > element.clientWidth + 1),
      shortest: Math.min(...menuControls.map(element => element.getBoundingClientRect().height)) };
  });
  assert.ok(result.overflow <= 1, `${width}px overflow ${result.overflow}`);
  assert.ok(result.clearance && !result.navigationClips, `${width}px navigation clearance or clipping`);
  assert.ok(result.shortest >= 43.5, `${width}px control below 44px`);
}

try {
  await page.goto(route + "?patient=" + samplePatientReference);
  await heading("Doctor sign-in required").waitFor();
  assert.doesNotMatch(await main.innerText(), /Ari Sample|demo-cast-001/);
  await link("Doctor sign-in").click();
  await login();
  await link("Analytics for Ari Sample").click();
  await heading("Ari Sample").waitFor();
  await chart.waitFor();
  const doctorNav = page.getByRole("navigation", { name: "Doctor", exact: true });
  assert.equal(await doctorNav.getByRole("link", { name: "Monitoring", exact: true }).getAttribute("aria-current"), "page");
  assert.match(await main.innerText(), /demo-cast-001[\s\S]*Last received[\s\S]*Stale telemetry[\s\S]*79%/);
  assert.doesNotMatch(await main.innerText(), /Lee Sample|Kai Sample|Ren Sample/);
  for (const mode of ["Light", "Dark"]) {
    await button("Choose theme").click();
    await button(mode).click();
    await page.waitForFunction(mode => getComputedStyle(document.documentElement).colorScheme === mode, mode.toLowerCase());
    for (const width of widths) {
      await layout(width);
      if ([390, 1366].includes(width) || (width === 768 && mode === "Light")) {
        await shot(`analytics-${width}-${mode.toLowerCase()}`);
      }
    }
    for (const width of [360, 1366]) {
      await page.evaluate(() => { document.documentElement.style.fontSize = "200%"; });
      await layout(width);
      await page.evaluate(() => { document.documentElement.style.fontSize = ""; });
    }
  }
  await button("Choose theme").click();
  await button("System").click();
  for (const colorScheme of ["dark", "light"]) {
    await page.emulateMedia({ colorScheme });
    await page.waitForFunction(mode => getComputedStyle(document.documentElement).colorScheme.includes(mode), colorScheme);
  }
  await page.setViewportSize({ width: 1366, height: 960 });
  console.log("14/14 analytics layouts in Light and Dark, System theme and 200% text checks passed");

  const search = main.getByRole("searchbox", { name: "Search assigned patients" });
  await search.focus();
  await page.keyboard.press("Tab");
  await focus(choose("Assigned patient"));
  assert.equal(await choose("Assigned patient").evaluate(node => getComputedStyle(node).outlineStyle), "solid");
  await search.fill(searchText);
  assert.deepEqual(await choose("Assigned patient").getByRole("option").allTextContents(), ["No matching patients"]);
  await search.fill("samPLe");
  assert.equal(await choose("Assigned patient").getByRole("option").count(), 5);
  await shot("patient-selector", main.locator(".analytics-controls").first());
  await search.fill("");

  for (const [sensor, name, capture] of [
    ["temperature", "Environmental temperature · °C", "temperature"],
    ["humidity", "Relative humidity · % RH", "humidity"],
    ["airPressure", "Environmental air pressure · hPa", "air-pressure"],
    ["fsr", "FSR raw ADC · ADC counts", "fsr"],
    ["acceleration", "Acceleration · m/s²", "acceleration-axes"],
    ["gyroscope", "Angular velocity · rad/s", "angular-velocity-axes"],
    ["battery", "Battery charge · %", "battery"],
  ]) {
    await choose("Sensor").selectOption(sensor);
    await heading(name).waitFor();
    await chart.locator(".recharts-line-curve").first().waitFor();
    if (["acceleration", "gyroscope"].includes(sensor)) {
      assert.equal(await chart.locator(".recharts-line-curve").count(), 3);
      assert.deepEqual(await main.locator(".analytics-legend li").allTextContents(), ["X axis", "Y axis", "Z axis"]);
    }
    await shot(capture, heading("Historical analysis").locator(".."));
  }
  await choose("Sensor").selectOption("acceleration");
  await choose("Axes").selectOption("magnitude");
  assert.equal(await chart.locator(".recharts-line-curve").count(), 1);
  await choose("Axes").selectOption("y");
  assert.deepEqual(await main.locator(".analytics-legend li").allTextContents(), ["Y axis"]);
  await choose("Sensor").selectOption("temperature");
  for (const range of ["6 hours", "24 hours", "7 days", "1 hour"]) await choose("Time range").selectOption(range);
  await chart.scrollIntoViewIfNeeded();
  const bounds = await chart.boundingBox();
  await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 3);
  await chart.locator(".recharts-tooltip-wrapper").filter({ hasText: "°C" }).waitFor();
  await page.mouse.move(0, 0);
  await shot("statistics", heading("Statistical summary").locator(".."));

  await summary("Raw-data table").focus();
  await page.keyboard.press("Enter");
  const table = main.getByRole("table", { name: /Environmental temperature/ });
  await table.waitFor();
  assert.equal(await table.locator("tbody tr").count(), 12);
  await button("Next rows").click();
  await main.getByText(/^Rows 13–24 of /).waitFor();
  await button("Previous rows").click();
  const firstTimestamp = await table.locator("tbody time").first().getAttribute("datetime");
  await shot("raw-data-table", summary("Raw-data table").locator(".."));
  await summary("Telemetry quality").click();
  await main.getByText("Missing samples", { exact: true }).last().waitFor();
  await shot("telemetry-quality", summary("Telemetry quality").locator(".."));
  const downloaded = page.waitForEvent("download");
  await exportButton.click();
  const file = await downloaded;
  assert.equal(file.suggestedFilename(), "smartcast-simulated-telemetry.csv");
  const csv = await readFile(await file.path(), "utf8");
  assert.match(csv, /^"Timestamp \(UTC\)","Sensor","Unit","Source","Reading","Reading validity"/);
  assert.ok(csv.includes(firstTimestamp) && csv.includes(',"simulated",,"missing"'));
  assert.doesNotMatch(csv, /Ari Sample|DEMO-P001|demo-cast-001/);

  await choose("Time range").selectOption("custom");
  await main.getByLabel("Start (local time)").fill("2026-12-26T11:40");
  await main.getByLabel("End (local time)").fill("2026-12-26T11:42");
  const customRows = await table.locator("tbody time").evaluateAll(elements => elements.map(element => Date.parse(element.dateTime)));
  assert.ok(customRows.length >= 2 && customRows.length <= 3);
  assert.ok(customRows.every(time => time >= Date.parse("2026-12-26T06:10:00Z") && time <= Date.parse("2026-12-26T06:12:00Z")));
  await shot("custom-range", heading("Historical analysis").locator(".."));
  await main.getByLabel("Start (local time)").fill("2026-12-26T11:50");
  await main.getByRole("alert").filter({ hasText: "The end must be after the start" }).waitFor();
  assert.equal(await exportButton.count(), 0);
  await main.getByLabel("Start (local time)").fill("2026-12-01T12:30");
  await main.getByLabel("End (local time)").fill("2026-12-01T12:31");
  await main.getByText("No historical readings in this range.", { exact: true }).waitFor();
  assert.ok(await exportButton.isDisabled());
  await shot("empty-range");
  await choose("Time range").selectOption("1 hour");
  await shot("stale-telemetry", heading("Ari Sample").locator("../..").locator(".."));

  await summary("Analytics test options").click();
  await choose("Analytics scenario").selectOption("missing");
  await main.getByText("Loading analytics", { exact: true }).waitFor();
  await main.getByText(/The latest packet has no valid reading/).waitFor();
  assert.match(await main.innerText(), /The device is connected/);
  await shot("missing-sensor");
  await choose("Analytics scenario").selectOption("empty");
  await main.getByText("No historical readings in this range.", { exact: true }).waitFor();
  assert.ok(await exportButton.isDisabled());
  await choose("Analytics scenario").selectOption("error");
  await main.getByRole("alert").filter({ hasText: "Telemetry service unavailable" }).waitFor();
  await shot("error-retry");
  await button("Retry").click();
  await focus(heading("Advanced sensor analytics"));
  await chart.waitFor();
  await choose("Assigned patient").selectOption("DEMO-P104");
  await heading("Dev Sample").waitFor();
  assert.match(await main.innerText(), /Offline[\s\S]*No historical readings/);
  assert.doesNotMatch(await main.innerText(), /demo-cast-001|79%/);
  await shot("offline");
  await choose("Assigned patient").selectOption("DEMO-P105");
  await heading("Uma Sample").waitFor();
  assert.match(await main.innerText(), /Unknown[\s\S]*No historical readings/);
  await choose("Assigned patient").selectOption("DEMO-P106");
  await heading("No device assigned").waitFor();
  assert.equal(await exportButton.count(), 0);
  await shot("no-device");

  await navigate("/doctor/patients");
  await link("Analytics for Dev Sample").click();
  await heading("Dev Sample").waitFor();
  assert.equal(await choose("Assigned patient").inputValue(), "DEMO-P104");
  await navigate("/doctor/patients/" + samplePatientReference);
  await page.locator("#device-monitoring summary").click();
  await link("Advanced sensor analytics").click();
  await heading("Ari Sample").waitFor();
  assert.equal(await choose("Assigned patient").inputValue(), samplePatientReference);

  for (const query of ["DEMO-P101", "DEMO-P102", "DEMO-P103", "unknown", "DEMO-P001&patient=DEMO-P106"]) {
    await navigate(route + "?patient=" + query);
    const notice = main.getByRole("alert").filter({ hasText: "Patient analytics unavailable. Select an authorized patient." });
    await notice.waitFor();
    assert.equal(await chart.count(), 0);
    assert.equal(await exportButton.count(), 0);
    assert.doesNotMatch(await main.innerText(), /demo-cast-001|Lee Sample|Kai Sample|Ren Sample/);
  }
  await shot("unauthorized");
  await navigate(route);
  await chart.waitFor();
  await page.clock.fastForward(30 * 60_000 + 1000);
  await heading("Session expired").waitFor();
  assert.equal(await exportButton.count(), 0);
  for (const doctor of sampleDoctors.slice(1)) {
    await navigate("/doctor/sign-in");
    await login(doctor.number);
    await navigate(route);
    await heading("Access denied").waitFor();
    assert.equal(await choose("Assigned patient").count(), 0);
  }
  await navigate("/patient/sign-in");
  await button("Fill example").click();
  await button("Preview sign-in").click();
  await heading("Home").waitFor();
  await navigate(route);
  await heading("Access denied").waitFor();
  assert.equal(await exportButton.count(), 0);
  await navigate("/doctor/sign-in");
  await login();
  await navigate(route);
  await chart.waitFor();
  assert.equal(await search.inputValue(), "");
  await search.fill("sample");
  await choose("Time range").selectOption("6 hours");
  await button("Sign out").click();
  await login();
  await navigate(route);
  await chart.waitFor();
  assert.equal(await search.inputValue(), "");
  assert.equal(await choose("Time range").inputValue(), "1 hour");
  await button("Reset preview").click();
  await page.waitForURL("**/login");
  await navigate(route);
  await heading("Doctor sign-in required").waitFor();

  const storage = await page.evaluate(async () => ({
    local: Object.keys(localStorage), session: Object.keys(sessionStorage), cookie: document.cookie,
    databases: await indexedDB.databases(), caches: await caches.keys(),
  }));
  assert.ok(storage.local.every(key => ["smartcast.theme", "smartcast.language"].includes(key)));
  assert.deepEqual(storage.session, []);
  assert.equal(storage.cookie, "");
  assert.deepEqual(storage.databases, []);
  assert.deepEqual(storage.caches, []);
  for (const request of requests) {
    const url = new URL(request.url);
    if (url.protocol === "blob:") continue;
    assert.equal(url.origin, origin.origin);
    assert.equal(request.method, "GET");
    assert.equal(request.body, null);
    assert.doesNotMatch(decodeURIComponent(url.href), /Ari Sample|clinical search marker|demo-cast-001|Environmental temperature|2026-12-26/);
  }
  assert.deepEqual(errors, []);
  console.log("Sensors, range selection, statistics, paging, CSV, device states, authorization, session changes and privacy passed");
} finally {
  await browser.close();
}
