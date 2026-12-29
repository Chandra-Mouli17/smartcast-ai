import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { chromium } from "playwright-core";
import { samples } from "../../src/data/mock/accounts.ts";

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
const heading = name => page.getByRole("heading", { name, exact: true });
const button = name => page.getByRole("button", { name, exact: true });
const link = name => page.getByRole("link", { name, exact: true });
const profile = id => "/doctor/patients/" + id;
const records = id => profile(id) + "/medical-records";
const symptoms = id => profile(id) + "/symptoms";
const ari = "DEMO-P001";
const widths = [360, 390, 430, 768, 1280, 1366, 1920];
const choose = name => main.getByRole("combobox", { name, exact: true });
const summary = text => main.locator("summary").filter({ hasText: text });

async function navigate(path) {
  await page.waitForFunction(() => typeof window.next?.router?.push === "function");
  await page.evaluate(path => window.next.router.push(path), path);
  await page.waitForURL(url => url.pathname + url.search === path);
}

async function shot(name, locator) {
  if (process.env.CLINICAL_REVIEW_SCREENSHOTS !== "1") return;
  const path = `artifacts/phase-08d/${name}.png`;
  if (locator) await locator.screenshot({ path, caret: "initial" });
  else {
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({ path, fullPage: true, caret: "initial" });
  }
}

async function matrix(name, mode) {
  for (const width of widths) {
    await page.setViewportSize({ width, height: 960 });
    await page.waitForFunction(() => {
      const chart = document.querySelector(".clinical-review .chart");
      if (!chart) return true;
      const svg = chart.querySelector("svg");
      return svg && Math.abs(svg.getBoundingClientRect().width - chart.clientWidth) < 2;
    });
    const result = await page.evaluate(() => {
      const nav = document.querySelector(".clinical-sidebar").getBoundingClientRect();
      const main = document.querySelector("main").getBoundingClientRect();
      const chart = document.querySelector(".clinical-review .chart");
      const svg = chart?.querySelector("svg");
      return { overflow: document.documentElement.scrollWidth - innerWidth,
        clearance: nav.right <= main.left + 1 || nav.bottom <= main.top + 1,
        chart: !svg || Math.abs(svg.getBoundingClientRect().width - chart.clientWidth) < 2 };
    });
    assert.ok(result.overflow <= 1 && result.clearance && result.chart, `${name} ${width}px ${JSON.stringify(result)}`);
    if ([390, 1366].includes(width) || (name === "records" && width === 768 && mode === "light")) await shot(`${name}-${width}-${mode}`);
  }
  await page.setViewportSize({ width: 360, height: 960 });
  await page.evaluate(() => { document.documentElement.style.fontSize = "200%"; });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  await page.evaluate(() => { document.documentElement.style.fontSize = ""; });
}

async function login() {
  await heading("Doctor Portal").waitFor();
  await page.getByLabel("Mobile number", { exact: true }).fill(samples.doctor);
  await button("Get sample code").click();
  await page.getByLabel("Six-digit code").fill("123456");
  await button("Verify code").click();
  await heading("Welcome, Dr Mira Sample").waitFor();
}

try {
  await page.goto(records(ari));
  await heading("Doctor sign-in required").waitFor();
  await link("Doctor sign-in").click();
  await login();
  await navigate(profile(ari));
  await summary("More clinical tools").click();
  await shot("profile-integration");
  await link("Medical records").click();
  await heading("Record filters").waitFor();
  for (const mode of ["light", "dark"]) {
    await button("Choose theme").click();
    await button(mode === "light" ? "Light" : "Dark").click();
    await page.waitForFunction(mode => getComputedStyle(document.documentElement).colorScheme === mode, mode);
    await matrix("records", mode);
    await navigate(symptoms(ari));
    await heading("Latest observation").waitFor();
    await main.locator(".recharts-surface").first().waitFor();
    await matrix("symptoms", mode);
    await navigate(records(ari));
    await heading("Record filters").waitFor();
  }
  await page.setViewportSize({ width: 1366, height: 960 });
  await button("Choose theme").click();
  await button("System").click();
  for (const colorScheme of ["dark", "light"]) {
    await page.emulateMedia({ colorScheme });
    await page.waitForFunction(mode => getComputedStyle(document.documentElement).colorScheme.includes(mode), colorScheme);
  }
  await main.getByRole("searchbox", { name: "Search records" }).fill("LAB");
  await main.getByText(/2 of 5 records/).waitFor();
  await choose("Record category").selectOption("labs");
  await page.getByLabel("Document date from").fill("2026-12-19");
  await page.getByLabel("Document date through").fill("2026-12-19");
  await main.getByText(/1 of 5 records/).waitFor();
  await shot("record-filters");
  await page.getByLabel("Document date from").fill("2026-12-20");
  await main.getByRole("alert").waitFor();
  await button("Clear record filters").click();
  await main.getByRole("searchbox", { name: "Search records" }).fill("privacy filter marker");
  await heading("No matching records").waitFor();
  await button("Clear record filters").click();
  const open = button("Preview Follow-up prescription");
  await open.focus();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog");
  await dialog.waitFor();
  const close = dialog.getByRole("button", { name: "Close preview" });
  await page.waitForFunction(node => document.activeElement === node, await close.elementHandle());
  assert.equal(await close.evaluate(node => getComputedStyle(node).outlineStyle), "solid");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Shift+Tab");
  await page.waitForFunction(node => document.activeElement === node, await close.elementHandle());
  assert.equal(await dialog.getByText(/PDF preview/).count(), 1);
  await shot("pdf-preview", dialog);
  const promise = page.waitForEvent("download");
  await dialog.getByRole("button", { name: "Download sample document" }).click();
  const download = await promise;
  assert.equal(download.suggestedFilename(), "prescription.pdf");
  assert.deepEqual(await readFile(await download.path()), await readFile("public/wallet-samples/prescription.pdf"));
  await page.keyboard.press("Escape");
  await dialog.waitFor({ state: "hidden" });
  await page.waitForFunction(node => document.activeElement === node, await open.elementHandle());
  for (const [name, capture] of [["Wrist scan sample", "image-preview"], ["Lab report sample", ""], ["Lab template archive", "preview-unavailable"]]) {
    await button("Preview " + name).click();
    await dialog.waitFor();
    if (name.includes("archive")) await dialog.getByText("Preview unavailable.").waitFor();
    else await dialog.getByRole("img").waitFor();
    if (capture) await shot(capture, dialog);
    await close.click();
  }
  await navigate(records("DEMO-P104"));
  await heading("No medical records").waitFor();
  await shot("empty-records");
  await navigate(symptoms(ari));
  await heading("Latest observation").waitFor();
  await shot("pain-history", main.getByRole("region", { name: "Pain history", exact: true }));
  await summary("View chronological observations").click();
  const observations = main.getByRole("table", { name: "Patient-reported observations in chronological order" });
  assert.match(await observations.innerText(), /0\/10[\s\S]*No symptoms reported/);
  assert.match(await observations.innerText(), /Not recorded[\s\S]*Tingling/);
  await summary("Itching · Pain 2/10").click();
  await main.getByText("Noticed an itch in the afternoon.").waitFor();
  await shot("observation-details", summary("Itching · Pain 2/10").locator(".."));
  await choose("Observation period").selectOption("7");
  await choose("Symptom category").selectOption("none");
  await main.getByText("1 observation", { exact: true }).waitFor();
  await button("Clear symptom filters").click();
  await summary("Compare symptoms with sensor history").click();
  await choose("Comparison sensor").selectOption("acceleration");
  await main.locator(".analytics-chart .recharts-line-curve").waitFor();
  await shot("comparison", summary("Compare symptoms with sensor history").locator(".."));
  await summary("View sensor data table").click();
  await main.getByRole("table", { name: /Acceleration/ }).getByText("missing", { exact: true }).first().waitFor();
  await choose("Observation period").selectOption("all");
  await choose("Symptom category").selectOption("unrecorded");
  await main.getByText(/No temporal overlap/).waitFor();
  await shot("non-overlap");
  assert.equal(await link("Open advanced sensor analytics").getAttribute("href"), "/doctor/monitoring?patient=" + ari);
  await navigate(symptoms("DEMO-P104"));
  await heading("No symptom observations").waitFor();
  await shot("empty-symptoms");
  await summary("Review test options").click();
  await choose("Review scenario").selectOption("error");
  await main.getByText("Loading patient review").waitFor();
  await main.getByRole("alert").waitFor();
  await shot("error-retry");
  await button("Retry").click();
  await heading("No symptom observations").waitFor();
  for (const id of ["DEMO-P101", "DEMO-P102", "DEMO-P103", "unknown"]) {
    await navigate(records(id));
    await main.getByText("Patient review unavailable. An authorized care relationship is required.").waitFor();
    assert.doesNotMatch(await main.innerText(), /Ari Sample|Follow-up prescription/);
    await navigate(symptoms(id));
    await main.getByText("Patient review unavailable. An authorized care relationship is required.").waitFor();
  }
  await shot("unauthorized");
  await navigate(records(ari));
  await open.click();
  await dialog.waitFor();
  await page.clock.fastForward(30 * 60_000 + 1000);
  await heading("Session expired").waitFor();
  assert.equal(await dialog.count(), 0);
  await navigate("/patient/sign-in");
  await button("Fill example").click();
  await button("Preview sign-in").click();
  await heading("Home").waitFor();
  await navigate(symptoms(ari));
  await heading("Access denied").waitFor();
  const storage = await page.evaluate(async () => ({
    local: Object.keys(localStorage), session: Object.keys(sessionStorage), cookie: document.cookie, databases: await indexedDB.databases(),
  }));
  assert.ok(storage.local.every(key => ["smartcast.theme", "smartcast.language"].includes(key)));
  assert.deepEqual(storage.session, []);
  assert.equal(storage.cookie, "");
  assert.deepEqual(storage.databases, []);
  for (const [url, method, body] of requests) {
    assert.equal(new URL(url).origin, origin.origin);
    assert.equal(method, "GET");
    assert.equal(body, null);
    assert.doesNotMatch(decodeURIComponent(url), /privacy filter marker|Ari Sample|Noticed an itch/);
  }
  assert.deepEqual(warnings, []);
  console.log("14/14 records and 14/14 symptom layouts; access, session expiry, comparison, focus, previews, download and privacy passed.");
} finally {
  await browser.close();
}
