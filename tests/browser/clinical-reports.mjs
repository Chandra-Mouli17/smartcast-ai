import assert from "node:assert/strict";
import { mkdir, readFile } from "node:fs/promises";
import { chromium } from "playwright-core";
import { samples, samplePatientReference } from "../../src/data/mock/accounts.ts";
import { sampleDoctors } from "../../src/data/mock/portal-accounts.ts";
import { reportTypes } from "../../src/types/clinical-reports.ts";

const origin = new URL(process.env.SMOKE_BASE_URL ?? "http://127.0.0.1:3000");
assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(origin.hostname));
const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage({ baseURL: origin.href, timezoneId: "Asia/Kolkata", reducedMotion: "reduce" });
await page.clock.install({ time: new Date("2026-12-26T06:30:00Z") });
page.setDefaultTimeout(25000);
const warnings = [];
const requests = [];
page.on("pageerror", error => warnings.push(error.message));
page.on("console", message => { if (["warning", "error"].includes(message.type())) warnings.push(message.text()); });
page.on("request", request => requests.push([request.url(), request.method(), request.postData()]));
const main = page.getByRole("main");
const heading = name => page.getByRole("heading", { name, exact: true });
const button = name => page.getByRole("button", { name, exact: true });
const field = name => ["Patient", "Report type", "Report scenario"].includes(name)
  ? main.getByRole("combobox", { name, exact: true }) : main.getByLabel(name, { exact: true });
const preview = main.locator(".report-preview");
const center = "/doctor/reports";
const output = "artifacts/phase-08i";
const patient = samplePatientReference;
const widths = [360, 390, 430, 768, 1280, 1366, 1920];
const shots = process.env.REPORT_SCREENSHOTS === "1";

async function shot(name, target = page) {
  if (shots) await target.screenshot({ path: output + "/" + name + ".png", animations: "disabled" });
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
async function theme(mode) {
  await button("Choose theme").click();
  await button(mode).click();
  if (mode !== "System") await page.waitForFunction(mode =>
    getComputedStyle(document.documentElement).colorScheme === mode, mode.toLowerCase());
}
async function fit() {
  const layout = await page.evaluate(() => {
    const nav = document.querySelector(".clinical-sidebar").getBoundingClientRect();
    const main = document.querySelector("main").getBoundingClientRect();
    return { width: innerWidth, overflow: document.documentElement.scrollWidth - innerWidth,
      clear: nav.right <= main.left + 1 || nav.bottom <= main.top + 1 };
  });
  assert.ok(layout.clear && layout.overflow <= 1, JSON.stringify(layout));
}
async function matrix(mode) {
  for (const width of widths) {
    await page.setViewportSize({ width, height: 960 });
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    await fit();
    if ([390, 768, 1366].includes(width)) await shot(mode + "-" + width);
  }
  await page.setViewportSize({ width: 360, height: 960 });
  await page.evaluate(() => { document.documentElement.style.fontSize = "200%"; });
  await fit();
  await page.evaluate(() => { document.documentElement.style.fontSize = ""; });
}
async function generate(type) {
  await field("Report type").selectOption(type);
  await button("Generate report").click();
  await heading(reportTypes[type]).waitFor();
  await page.waitForFunction(() => document.activeElement.textContent === "Report preview");
}
async function download(format, target = button("Download " + format.toUpperCase()).first()) {
  const [file] = await Promise.all([page.waitForEvent("download"), target.click()]);
  assert.match(file.suggestedFilename(), new RegExp("^SmartCast-AI-SC-[0-9a-f-]+\\." + format + "$"));
  const bytes = await readFile(await file.path());
  if (shots) await file.saveAs(output + "/recovery." + format);
  return bytes;
}

try {
  if (shots) await mkdir(output, { recursive: true });
  await page.setViewportSize({ width: 1366, height: 960 });
  await page.goto(center);
  await heading("Doctor sign-in required").waitFor();
  await shot("sign-in");
  await page.getByRole("link", { name: "Doctor sign-in" }).click();
  await login();
  await navigate(center + "?patient=DEMO-P103");
  await main.getByText("Report unavailable.").waitFor();
  assert.doesNotMatch(await main.innerText(), /Lee Sample|DEMO-P103/);
  await shot("denied");
  await navigate(center);
  await heading("Reports Center").waitFor();
  await field("Patient").waitFor();
  assert.equal(await field("Patient").locator("option").count(), 5);
  assert.doesNotMatch(await field("Patient").innerText(), /Lee Sample|Ren Sample|Kai Sample/);
  await shot("center");
  await field("Patient").selectOption(patient);
  await shot("configuration");
  await field("Start date (UTC)").fill("2027-03-01");
  await button("Generate report").click();
  await main.getByRole("alert").getByText(/End date must/).waitFor();
  await shot("invalid");
  await field("Start date (UTC)").fill("2026-12-01");
  await field("End date (UTC)").fill("2027-01-31");
  await field("Finalized clinical notes").uncheck();
  await button("Generate report").focus();
  await page.keyboard.press("Enter");
  await heading(reportTypes.recovery).waitFor();
  assert.equal(await preview.getByText("Finalized clinical notes").count(), 0);
  await button("Close preview").click();
  assert.ok(await button("Generate report").evaluate(node => node === document.activeElement));
  await field("Finalized clinical notes").check();
  await generate("recovery");
  await preview.locator("details[open] svg.recharts-surface").first().waitFor();
  await shot("recovery", preview);
  for (const mode of ["Light", "Dark"]) {
    await theme(mode);
    await matrix(mode);
  }
  await theme("System");
  await page.setViewportSize({ width: 1366, height: 960 });
  const pdf = await download("pdf");
  assert.equal(pdf.subarray(0, 5).toString(), "%PDF-");
  assert.match(pdf.subarray(-20).toString(), /%%EOF/);
  const csv = (await download("csv")).toString();
  assert.match(csv, /Environmental temperature/);
  assert.match(csv, /"UTC"|Timestamp \(UTC\)/);
  assert.match(csv, /,,"missing"/);
  assert.match(csv, /"Requested","Request"/);
  assert.doesNotMatch(csv, /Lee Sample|Revoked fixture/);
  for (const type of ["sensors", "symptoms", "treatment", "alerts", "appointments"]) {
    await generate(type);
    if (type === "sensors") {
      await preview.getByText(/Time series/).click();
      await preview.locator("svg.recharts-surface").first().waitFor();
    }
    assert.equal(await button("Download CSV").first().isEnabled(), type !== "treatment");
    await shot(type, preview);
  }
  await field("Patient").selectOption("DEMO-P104");
  await generate("sensors");
  await preview.getByText("No matching records.").waitFor();
  assert.equal(await button("Download CSV").first().isEnabled(), false);
  await shot("empty", preview);
  await button("Reopen report").last().click();
  await heading(reportTypes.recovery).waitFor();
  await shot("history", main.locator(".review-card").filter({ has: heading("Report history") }).first());
  const historyCsv = await download("csv", button("Download CSV").last());
  assert.match(historyCsv.toString(), /Patient-reported observations/);
  await main.getByText("Report demo options").click();
  await field("Report scenario").selectOption("empty");
  await heading("No patients available").waitFor();
  await shot("empty-roster");
  await main.getByText("Report demo options").click();
  await field("Report scenario").selectOption("error");
  await button("Retry").waitFor();
  await shot("error");
  await button("Retry").click();
  await field("Patient").waitFor();
  await navigate("/doctor/patients/" + patient);
  await main.getByText("More clinical tools").click();
  await shot("profile");
  await main.getByRole("link", { name: "Reports & exports" }).click();
  await field("Patient").waitFor();
  assert.equal(await field("Patient").inputValue(), patient);
  assert.equal(await button("Reopen report").count(), 8);
  await page.clock.fastForward(31 * 60000);
  await heading("Session expired").waitFor();
  await navigate("/doctor/sign-in");
  await login(sampleDoctors[1].number);
  await navigate(center);
  await heading("Access denied").waitFor();
  await navigate("/patient/sign-in");
  await button("Fill example").click();
  await button("Preview sign-in").click();
  await heading("Home").waitFor();
  await navigate("/patient/wallet");
  await main.getByRole("link", { name: "View patient details" }).waitFor();
  assert.equal(await main.locator("nav.wallet-links a").count(), 6);
  await shot("wallet");
  await navigate("/patient/wallet/medical-records");
  await main.getByText("Lab report sample").click();
  await main.getByText(/Patient-visible fictional report/).waitFor();
  await main.locator("img.record-preview").waitFor();
  await shot("patient-report");
  const [file] = await Promise.all([page.waitForEvent("download"), main.getByText("Download sample file").click()]);
  assert.deepEqual(await readFile(await file.path()), await readFile("public/wallet-samples/lab-report.png"));
  await navigate(center);
  await heading("Access denied").waitFor();
  await navigate("/doctor/sign-in");
  await login();
  await navigate(center);
  await main.getByText("No reports generated in this session.").waitFor();
  await field("Patient").selectOption(patient);
  await generate("symptoms");
  await page.reload();
  await heading("Doctor sign-in required").waitFor();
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
    assert.doesNotMatch(decodeURIComponent(url), /SC-[a-f0-9]{8}-|Ari Sample|Noticed an itch/);
  }
  assert.deepEqual(warnings, []);
  console.log("14 layouts, System, 200% text, six reports, PDF and CSV downloads, session isolation, Wallet, access and privacy passed.");
} catch (error) {
  console.error(await main.innerText(), warnings);
  throw error;
} finally {
  await browser.close();
}
