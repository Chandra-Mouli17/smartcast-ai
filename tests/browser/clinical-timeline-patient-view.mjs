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

const id = "DEMO-P001";
const profile = `/doctor/patients/${id}`;
const timeline = `${profile}/timeline`;
const patientView = `/doctor/patient-view?patient=${id}`;
const main = page.getByRole("main");
const title = name => page.getByRole("heading", { name, exact: true });
const button = name => page.getByRole("button", { name, exact: true });
const link = name => main.getByRole("link", { name, exact: true });
const label = name => main.getByLabel(name, { exact: true });
const select = name => main.getByRole("combobox", { name, exact: true });
const summary = name => main.locator("summary").filter({ hasText: name });
const timelineItems = main.locator(".timeline-item");
const banner = main.getByText("Read-only Patient View", { exact: true });
const marker = "Fictional Eight F encounter";
const privateNote = "Fictional internal narrative Eight F";
const amendment = "Fictional internal amendment Eight F";
const plan = "Fictional internal plan Eight F";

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
  if (process.env.CLINICAL_TIMELINE_SCREENSHOTS !== "1") return;
  const path = `artifacts/phase-08f/${name}.png`;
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
    return { fits: document.documentElement.scrollWidth <= innerWidth + 1,
      clear: main.left >= nav.right - 1 || main.top >= nav.bottom - 1 };
  });
  assert.ok(dimensions.fits && dimensions.clear, JSON.stringify(dimensions));
}

async function matrix(name, mode) {
  for (const width of [360, 390, 430, 768, 1280, 1366, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    await fits();
    if ([390, 1366].includes(width)) await shot(`${name}-${width}-${mode.toLowerCase()}`);
    if (name === "timeline" && width === 390) {
      await shot(`timeline-events-390-${mode.toLowerCase()}`,
        main.locator(".timeline-group").filter({ has: page.locator("li:nth-child(2)") }).first());
      await page.evaluate(() => window.scrollTo(0, 0));
    }
  }
  for (const width of [360, 1366]) {
    await page.setViewportSize({ width, height: 900 });
    await page.evaluate(() => { document.documentElement.style.fontSize = "200%"; });
    await fits();
    await page.evaluate(() => { document.documentElement.style.fontSize = ""; });
  }
}

async function readyTimeline() { await main.getByRole("searchbox", { name: "Search events" }).waitFor(); }
async function expand(disclosure) {
  if (!await disclosure.evaluate(node => node.parentElement.open)) await disclosure.click();
}

async function confirm() {
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Confirm", exact: true }).click();
  await dialog.waitFor({ state: "hidden" });
}

async function section(name, hash) {
  const nav = main.getByRole("navigation", { name: "Patient View sections" });
  await nav.getByRole("link", { name, exact: true }).click();
  await page.waitForURL(`**#${hash}`);
  const target = page.locator(`#${hash}`);
  assert.equal(await target.evaluate(node => node === document.activeElement), true);
  const bannerBox = await banner.boundingBox();
  const targetBox = await target.boundingBox();
  assert.ok(bannerBox && targetBox && targetBox.y >= bannerBox.y + bannerBox.height - 1);
  return target;
}

try {
  await page.goto(timeline);
  await title("Doctor sign-in required").waitFor();
  await shot("unauthenticated");
  await link("Doctor sign-in").click();
  await login();
  await page.getByRole("navigation", { name: "Doctor", exact: true }).getByRole("link", { name: "Patients", exact: true }).click();
  await link("View patient Ari Sample").click();
  await summary("More clinical tools").click();
  await shot("profile-integration", main.locator(".clinical-patients"));
  await link("Clinical timeline").click();
  await readyTimeline();
  const baselineCount = await timelineItems.count();
  assert.ok(baselineCount > 10);
  for (const mode of ["Light", "Dark"]) {
    await theme(mode);
    await matrix("timeline", mode);
    await navigate(patientView);
    await banner.waitFor();
    await matrix("patient-view", mode);
    await navigate(timeline);
    await readyTimeline();
  }
  await theme("System");
  for (const colorScheme of ["dark", "light"]) {
    await page.emulateMedia({ colorScheme });
    await page.waitForFunction(mode => getComputedStyle(document.documentElement).colorScheme.includes(mode), colorScheme);
  }
  console.log("14/14 timeline and 14/14 Patient View layouts in Light and Dark, with System theme and 200% text passed.");

  const search = main.getByRole("searchbox", { name: "Search events" });
  await search.focus();
  await page.keyboard.press("Tab");
  assert.equal(await select("Event category").evaluate(node => document.activeElement === node && getComputedStyle(node).outlineStyle === "solid"), true);
  await search.fill("wrist scan");
  assert.equal(await timelineItems.count(), 1);
  await search.fill("");
  await select("Event category").selectOption("records");
  assert.equal(await timelineItems.count(), 5);
  await shot("category-filter");
  await label("From date").fill("2026-12-20");
  await label("Through date").fill("2026-12-20");
  assert.equal(await timelineItems.count(), 1);
  await shot("date-filter");
  const scan = summary("Wrist scan sample");
  await scan.focus();
  await page.keyboard.press("Enter");
  await main.getByText("Time not recorded", { exact: false }).waitFor();
  await shot("expanded-event", timelineItems.first());
  await link("Open Medical Records Review").click();
  await title("Medical records review").waitFor();
  await navigate(timeline);
  await readyTimeline();
  const newest = await main.locator(".timeline-group h3").first().innerText();
  await select("Event order").selectOption("oldest");
  assert.notEqual(await main.locator(".timeline-group h3").first().innerText(), newest);
  await search.fill("no such fictional event");
  await title("No matching events").waitFor();
  await button("Clear filters").click();
  assert.equal(await timelineItems.count(), baselineCount);

  await navigate(`${profile}/clinical-notes`);
  await button("Create clinical note").click();
  await label("Note title (required)").fill(marker);
  await main.getByRole("textbox", { name: "Subjective observations", exact: true }).fill(privateNote);
  await button("Save draft").click();
  await main.getByText("Draft created.", { exact: true }).waitFor();
  await navigate(timeline);
  await readyTimeline();
  assert.equal(await timelineItems.count(), baselineCount);
  await navigate(`${profile}/clinical-notes`);
  await expand(summary(marker));
  await button("Finalize note").click();
  await button("Finalize note").click();
  await confirm();
  await main.getByText("Note finalized.", { exact: true }).waitFor();
  await navigate(timeline);
  await readyTimeline();
  assert.equal(await timelineItems.count(), baselineCount + 1);
  await expand(summary(marker));
  await summary(marker).locator("..").getByText("Dr Mira Sample (DEMO-D001)", { exact: true }).waitFor();
  assert.doesNotMatch(await main.innerText(), new RegExp(privateNote));
  await shot("after-finalization", summary(marker).locator(".."));
  await link("Open Clinical Notes").click();
  await title("Clinical note history").waitFor();
  await expand(summary(marker));
  await button("Add amendment").click();
  await label("Amendment reason (required)").fill("Fictional reason Eight F");
  await label("Amendment text (required)").fill(amendment);
  await button("Add amendment").click();
  await main.getByText("Amendment recorded.", { exact: true }).waitFor();
  await navigate(timeline);
  await readyTimeline();
  assert.equal(await timelineItems.count(), baselineCount + 2);
  assert.equal(await summary("Clinical note amendment").count(), 1);
  assert.equal(await summary(marker).count(), 1);

  await navigate(`${profile}/treatment`);
  for (const version of ["one", "two"]) {
    await button("Revise treatment plan").click();
    await main.getByRole("textbox", { name: "Recorded treatment plan", exact: true }).fill(`${plan} ${version}`);
    await label("Revision reason (required)").fill(`Fictional revision ${version}`);
    await button("Review treatment revision").click();
    await confirm();
    await main.getByText("Treatment revision saved.", { exact: true }).waitFor();
  }
  await navigate(timeline);
  await readyTimeline();
  assert.equal(await summary("Treatment plan version saved").count(), 2);
  await select("Event category").selectOption("treatment");
  await shot("after-treatment-revision");
  await summary("Treatment plan version saved").first().click();
  await link("Open Treatment Management").click();
  await button("Document cast event").click();
  await select("Cast event type (required)").selectOption("Cast reviewed");
  await label("Cast details (required)").fill("Fictional cast detail Eight F");
  await button("Save cast event").click();
  await main.getByText("Cast event recorded.", { exact: true }).waitFor();
  assert.equal(await summary(/^Revision \d/).count(), 2);
  await navigate(timeline);
  await readyTimeline();
  assert.equal(await timelineItems.count(), baselineCount + 5);
  await select("Event category").selectOption("cast");
  await summary("Cast reviewed").click();
  await shot("after-cast-event");
  await navigate(patientView);
  await banner.waitFor();
  assert.doesNotMatch(await main.innerText(), /Fictional Eight F|internal narrative Eight F|internal amendment Eight F|internal plan Eight F|Session action history/);
  await main.getByText("Reviewing clinician Dr Mira Sample (DEMO-D001)").waitFor();
  assert.equal(await page.getByRole("navigation", { name: "Doctor", exact: true }).count(), 1);
  const controls = main.locator("input, textarea, select, [contenteditable=true]");
  assert.equal(await controls.count(), 0);
  assert.equal(await main.getByRole("button", { name: /edit|add|upload|delete|pair|save|password|consent|record vital/i }).count(), 0);
  await shot("patient-overview");
  const monitoring = await section("Monitoring", "patient-monitoring");
  await monitoring.getByText("FSR raw ADC", { exact: true }).waitFor();
  await monitoring.getByText("Technical sensor details", { exact: true }).click();
  await monitoring.getByText("BME280 environmental pressure", { exact: true }).waitFor();
  await shot("patient-monitoring", monitoring);
  const battery = await section("Battery", "patient-battery");
  await battery.getByText("View charge history", { exact: true }).click();
  assert.equal(await battery.locator("li").count(), 4);
  await shot("patient-battery", battery);
  const wallet = await section("Smart Wallet", "patient-wallet");
  await shot("patient-wallet", wallet);
  for (const [name, hash, file] of [
    ["Medical information", "medical-information", "patient-medical-history"],
    ["Medical records", "patient-records", "patient-medical-records"],
    ["Symptom diary", "patient-symptoms", "patient-symptom-diary"],
    ["Cast & treatment", "cast-treatment", "patient-treatment"],
    ["Follow-up information", "follow-up-information", null],
    ["Vital signs", "manual-vitals", null],
  ]) {
    await wallet.getByRole("link", { name, exact: true }).click();
    await page.waitForURL(`**#${hash}`);
    const panel = page.locator(`#${hash}`);
    if (hash === "patient-records" || hash === "patient-symptoms") await panel.locator("summary").first().click();
    if (file) await shot(file, panel);
  }
  await section("Profile", "patient-details");
  await link("Back to patient overview").click();
  await page.waitForURL("**#patient-overview");
  assert.equal(await title("Ari Sample").evaluate(node => node === document.activeElement), true);
  await link("View complete patient information").click();
  await link("Back to clinical home").click();
  await title("Welcome, Dr Mira Sample").waitFor();
  await navigate(timeline);
  await readyTimeline();
  assert.equal(await timelineItems.count(), baselineCount + 5);

  const emptyTimeline = "/doctor/patients/DEMO-P106/timeline";
  await navigate(emptyTimeline);
  await title("No clinical events").waitFor();
  await shot("empty-timeline");
  await summary("Timeline test options").click();
  await select("Timeline scenario").selectOption("error");
  await main.getByText("Loading clinical timeline").waitFor();
  await main.getByRole("alert").getByText("The clinical timeline is temporarily unavailable.").waitFor();
  await shot("timeline-error");
  await button("Retry").click();
  await title("No clinical events").waitFor();
  assert.equal(await title("Noor Sample").evaluate(node => node === document.activeElement), true);

  for (const blocked of ["DEMO-P101", "DEMO-P102", "DEMO-P103", "unknown"]) {
    await navigate(`/doctor/patients/${blocked}/timeline`);
    await main.getByText(/Clinical timeline unavailable/).waitFor();
    assert.doesNotMatch(await main.innerText(), /Ari Sample|Ren Sample|Kai Sample|Lee Sample/);
    await navigate(`/doctor/patient-view?patient=${blocked}`);
    await title("Access denied").waitFor();
    assert.equal(await banner.count(), 0);
  }
  await shot("unauthorized-patient-view");
  await navigate("/doctor/patient-view");
  await title("Access denied").waitFor();
  await navigate(`/doctor/patient-view?patient=${id}&patient=DEMO-P106`);
  await title("Access denied").waitFor();
  await navigate(timeline);
  await readyTimeline();
  await page.clock.fastForward(30 * 60_000 + 1000);
  await title("Session expired").waitFor();
  assert.equal(await timelineItems.count(), 0);
  for (const doctor of sampleDoctors.slice(1)) {
    await navigate("/doctor/sign-in");
    await login(doctor.number);
    await navigate(timeline);
    await title("Access denied").waitFor();
  }
  await navigate("/patient/sign-in");
  await button("Fill example").click();
  await button("Preview sign-in").click();
  await title("Home").waitFor();
  await navigate(patientView);
  await title("Access denied").waitFor();
  await navigate("/doctor/sign-in");
  await login();
  await navigate(timeline);
  await readyTimeline();
  assert.equal(await timelineItems.count(), baselineCount);
  await page.reload();
  await title("Doctor sign-in required").waitFor();
  assert.equal(await timelineItems.count(), 0);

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
    assert.doesNotMatch(decodeURIComponent(url), /Eight F|wrist scan|Adhesive tape|Follow-up prescription/i);
  }
  assert.deepEqual(warnings, []);
  console.log("Timeline filtering, source links, session events, states, read-only navigation, identity, denial, expiry and privacy passed.");
} finally {
  await browser.close();
}
