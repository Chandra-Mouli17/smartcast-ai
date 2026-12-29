import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { samplePatientReference } from "../../src/data/mock/accounts.ts";
import { sampleDoctors } from "../../src/data/mock/portal-accounts.ts";

const origin = new URL(process.env.SMOKE_BASE_URL ?? "http://127.0.0.1:3000");
assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(origin.hostname));
const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage({
  baseURL: origin.href, colorScheme: "light", reducedMotion: "reduce", timezoneId: "Asia/Kolkata",
});
await page.clock.install({ time: new Date("2026-12-26T06:30:00Z") });
page.setDefaultTimeout(20000);
const issues = [];
const requests = [];
page.on("pageerror", error => issues.push(error.message));
page.on("console", message => {
  if (["warning", "error"].includes(message.type())) issues.push(page.url() + " " + message.text());
});
page.on("request", request => requests.push({ url: request.url(), method: request.method(), body: request.postData() }));

const main = page.getByRole("main");
const dir = "/doctor/patients";
const profile = id => dir + "/" + id;
const heading = name => page.getByRole("heading", { name, exact: true });
const button = name => page.getByRole("button", { name, exact: true });
const link = name => page.getByRole("link", { name, exact: true });
const filter = name => main.getByRole("combobox", { name, exact: true });
const search = main.getByRole("searchbox", { name: "Search by name or reference ID" });
const rows = () => main.getByRole("rowheader").allTextContents().then(values => values.map(value => value.split("DEMO-")[0]));
const widths = [360, 390, 430, 768, 1280, 1366, 1920];
const focus = async locator => page.waitForFunction(node => document.activeElement === node, await locator.elementHandle());

async function shot(name, selector) {
  if (process.env.PATIENT_DIRECTORY_SCREENSHOTS !== "1" && process.env.PORTAL_REFINEMENT_SCREENSHOTS !== "1") return;
  const folder = process.env.PORTAL_REFINEMENT_SCREENSHOTS === "1" ? "phase-08b1" : "phase-08b";
  const path = `artifacts/${folder}/${name}.png`;
  if (selector) await page.locator(selector).screenshot({ path });
  else {
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({ path, fullPage: true });
  }
}

async function navigate(path) {
  // Next's browser router keeps the current in-memory session for a direct route transition.
  await page.waitForFunction(() => typeof window.next?.router?.push === "function");
  await page.evaluate(path => window.next.router.push(path), path);
  await page.waitForURL(url => url.pathname + url.search === path);
}

async function doctorLogin(number) {
  await heading("Doctor Portal").waitFor();
  if (number) await page.getByLabel("Mobile number", { exact: true }).fill(number);
  else await button("Fill example").click();
  await button("Get sample code").click();
  await page.getByLabel("Six-digit code").fill("123456");
  await button("Verify code").click();
  await page.waitForURL("**/doctor/dashboard");
  await heading(number ? "Access denied" : "Welcome, Dr Mira Sample").waitFor();
}

async function theme(mode) {
  await button("Choose theme").click();
  await button(mode).click();
}

async function layout(expected, width, enlarged = false) {
  await heading(expected).waitFor();
  await page.evaluate(() => document.fonts.ready);
  const metrics = await page.evaluate(() => {
    const main = document.querySelector("#main-content");
    const side = document.querySelector(".clinical-sidebar").getBoundingClientRect();
    const rect = main.getBoundingClientRect();
    return {
      overflow: document.documentElement.scrollWidth - innerWidth,
      size: getComputedStyle(document.documentElement).fontSize,
      navClear: rect.left >= side.right - 1 || rect.top >= side.bottom - 1,
      tap: Math.min(...Array.from(main.querySelectorAll(".clinical-patients a, .clinical-patients button, .clinical-patients input, .clinical-patients select, .clinical-patients summary"))
        .filter(node => node.getClientRects().length).map(node => node.getBoundingClientRect().height)),
    };
  });
  assert.ok(metrics.overflow <= 1, `${expected} at ${width}px overflows by ${metrics.overflow}px`);
  assert.ok(metrics.navClear, `${expected} overlaps the clinical navigation at ${width}px`);
  assert.ok(metrics.tap >= 43.5, `${expected} has a ${metrics.tap}px control`);
  if (enlarged) assert.equal(metrics.size, "32px");
}

async function matrix(expected, destination, mode) {
  for (const width of widths) {
    await page.setViewportSize({ width, height: width < 768 ? 880 : 960 });
    await layout(expected, width);
    if ([390, 1366].includes(width) || (destination === "directory" && width === 768 && mode === "light")) {
      await shot(`${destination}-${width}-${mode}`);
    }
  }
  for (const width of [360, 1366]) {
    await page.setViewportSize({ width, height: 880 });
    await page.evaluate(() => { document.documentElement.style.fontSize = "200%"; });
    await layout(expected, width, true);
    await page.evaluate(() => { document.documentElement.style.fontSize = ""; });
  }
}

async function expectDirectory() {
  await heading("Patient directory").waitFor();
  await main.getByText("4 of 4 assigned patients", { exact: true }).waitFor();
  assert.doesNotMatch(await main.innerText(), /Ren Sample|Kai Sample|Lee Sample|Adhesive tape|Sam Sample/);
}

async function expectDenied() {
  await heading("Patient profile unavailable").waitFor();
  assert.doesNotMatch(await main.innerText(), /Ren Sample|Kai Sample|Lee Sample|Ari Sample|Revoked fixture|Adhesive tape/);
  return await main.locator(".portal-card").innerText();
}

try {
  for (const id of [samplePatientReference, "DEMO-P103", "unknown"]) {
    await page.goto(profile(id));
    await heading("Doctor sign-in required").waitFor();
    assert.doesNotMatch(await main.innerText(), /Ari Sample|Lee Sample|Adhesive tape/);
  }
  await link("Doctor sign-in").click();
  await doctorLogin();
  await page.setViewportSize({ width: 1366, height: 960 });

  const recent = page.locator("#recent-patients");
  await recent.waitFor();
  await shot("doctor-dashboard");
  await recent.getByRole("link", { name: "Ari Sample", exact: true }).click();
  await page.waitForURL("**" + profile(samplePatientReference));
  await heading("Ari Sample").waitFor();
  assert.equal(await page.getByRole("navigation", { name: "Doctor", exact: true }).getByText("Patients").getAttribute("aria-current"), "location");
  await page.locator("#patient-alerts summary").click();
  assert.match(await main.locator("#patient-alerts").innerText(), /Critical[\s\S]*Acknowledged · In review[\s\S]*Unresolved[\s\S]*Unread/);
  assert.doesNotMatch(await main.innerText(), /Device connection interrupted|different clinician|Revoked fixture/);
  await link("Back to patient directory").click();
  await expectDirectory();

  for (const mode of ["light", "dark"]) {
    await theme(mode === "light" ? "Light" : "Dark");
    await page.waitForFunction(mode => getComputedStyle(document.documentElement).colorScheme === mode, mode);
    await matrix("Patient directory", "directory", mode);
    await link("View patient Ari Sample").click();
    await matrix("Ari Sample", "clinical-profile", mode);
    await link("View complete patient information").click();
    await matrix("Ari Sample", "authorized-patient-view", mode);
    await link("Back to patient overview").click();
    await page.waitForURL("**#patient-overview");
    await link("Back to patient directory").click();
    await expectDirectory();
  }
  console.log("14/14 layouts each for directory, overview and Patient View, with 200% text at 360px and 1366px in both themes");

  await theme("System");
  for (const mode of ["dark", "light"]) {
    await page.emulateMedia({ colorScheme: mode, reducedMotion: "reduce" });
    await page.waitForFunction(mode => getComputedStyle(document.documentElement).colorScheme.includes(mode), mode);
  }
  await page.setViewportSize({ width: 1366, height: 960 });
  await search.focus();
  await page.keyboard.press("Tab");
  const filtersSummary = page.locator(".directory-options summary");
  await focus(filtersSummary);
  await page.keyboard.press("Enter");
  await page.keyboard.press("Tab");
  await focus(filter("Device connectivity"));
  assert.equal(await filter("Device connectivity").evaluate(node => getComputedStyle(node).outlineStyle), "solid");
  await search.fill("  dEmO-p104  ");
  await main.getByText("1 of 4 assigned patients", { exact: true }).waitFor();
  assert.deepEqual(await rows(), ["Dev Sample"]);
  await filter("Device connectivity").selectOption("Offline");
  await filter("Unresolved alerts").selectOption("technical");
  await filter("Cast record").selectOption("recorded");
  await shot("search-filtered");
  await filter("Unresolved alerts").selectOption("critical");
  await heading("No matching patients").waitFor();
  await shot("no-search-results");
  await button("Clear filters").click();
  await expectDirectory();
  assert.equal(await search.inputValue(), "");
  assert.equal(await filter("Unresolved alerts").inputValue(), "");
  await filter("Sort by").selectOption("name");
  assert.deepEqual(await rows(), ["Ari Sample", "Dev Sample", "Noor Sample", "Uma Sample"]);
  await filter("Sort by").selectOption("follow-up");
  assert.match(await main.getByRole("row").nth(1).innerText(), /Ari Sample[\s\S]*Cast review/);
  assert.match(await main.getByRole("row").nth(2).innerText(), /Dev Sample[\s\S]*Routine follow-up/);
  await button("Clear filters").click();
  assert.equal(await filter("Sort by").inputValue(), "recent");
  assert.deepEqual(await rows(), ["Ari Sample", "Dev Sample", "Uma Sample", "Noor Sample"]);

  await link("View patient Ari Sample").focus();
  await page.keyboard.press("Enter");
  await heading("Ari Sample").waitFor();
  const overview = main.locator(".patient-identity");
  assert.match(await overview.innerText(), /Age[\s\S]*32 years[\s\S]*Gender[\s\S]*Not recorded[\s\S]*Distal radius fracture[\s\S]*19 Dec 2026[\s\S]*Left Wrist/);
  assert.match(await overview.innerText(), /Latest sensor update[\s\S]*26 Dec 2026[\s\S]*Connected[\s\S]*Stale telemetry/);
  assert.doesNotMatch(await main.innerText(), /Adhesive tape|Sam Sample|118\/76 mmHg/);
  await shot("doctor-stale-telemetry", ".patient-identity");
  await link("View complete patient information").click();
  await heading("Patient View").waitFor();
  assert.equal(await main.getByRole("textbox").count(), 0);
  await link("Medical information").focus();
  await page.keyboard.press("Enter");
  await page.waitForURL("**#medical-information");
  await focus(page.locator("#medical-information"));
  const medical = page.locator("#medical-information");
  for (const text of ["Adhesive tape", "118/76 mmHg", "None reported", "Not known", "Not recorded", "Clinician-recorded", "Sam Sample"]) {
    assert.ok((await medical.innerText()).includes(text));
  }
  await shot("medical-information", "#medical-information");
  await link("Cast & treatment").click();
  await page.waitForURL("**#cast-treatment");
  assert.match(await page.locator("#cast-treatment").innerText(), /Distal radius fracture[\s\S]*Short arm cast[\s\S]*Left Wrist[\s\S]*Dr Mira Sample/);
  await shot("cast-treatment", "#cast-treatment");
  await link("Back to patient overview").click();
  await page.waitForURL("**#patient-overview");
  await focus(heading("Ari Sample"));
  await page.locator("#device-monitoring summary").click();
  const monitoring = page.locator("#device-monitoring");
  assert.match(await monitoring.innerText(), /demo-cast-001[\s\S]*79 %[\s\S]*29\.3 °C[\s\S]*58 % RH[\s\S]*1013\.2 hPa[\s\S]*1025 ADC counts[\s\S]*m\/s²[\s\S]*rad\/s/);
  await shot("device-summary", "#device-monitoring");
  await page.locator("#patient-alerts summary").click();
  await shot("patient-alerts", "#patient-alerts");
  for (const [id, name, status] of [
    ["DEMO-P104", "Dev Sample", "Offline"], ["DEMO-P105", "Uma Sample", "Unknown"], ["DEMO-P106", "Noor Sample", "No device assigned"],
  ]) {
    await navigate(profile(id));
    await heading(name).waitFor();
    if (!await monitoring.evaluate(element => element.open)) await monitoring.locator("summary").click();
    assert.ok((await monitoring.innerText()).includes(status));
    assert.match(await monitoring.innerText(), /No readings available for this patient/);
    assert.doesNotMatch(await main.innerText(), /demo-cast-001|1025 ADC|Cast concern flagged|Adhesive tape/);
  }
  let viewDenial;
  for (const id of ["DEMO-P101", "DEMO-P102", "DEMO-P103", "unknown"]) {
    await navigate("/doctor/patient-view?patient=" + id);
    await heading("Access denied").waitFor();
    const content = await main.locator(".portal-card").innerText();
    viewDenial ??= content;
    assert.equal(content, viewDenial);
    assert.doesNotMatch(content, /Ari Sample|Adhesive tape|Sam Sample/);
  }
  await shot("unauthorized-patient-view");
  let denial;
  for (const id of ["DEMO-P101", "DEMO-P102", "DEMO-P103", "unknown"]) {
    await navigate(profile(id));
    const text = await expectDenied();
    denial ??= text;
    assert.equal(text, denial);
  }
  await shot("unauthorized");
  await link("Back to patient directory").click();
  await expectDirectory();
  await main.getByText("Directory demo options", { exact: true }).click();
  await filter("Directory scenario").selectOption("empty");
  await main.getByText("Loading patient directory", { exact: true }).waitFor();
  await heading("No assigned patients").waitFor();
  await main.getByText("0 of 0 assigned patients", { exact: true }).waitFor();
  await shot("empty");
  await filter("Directory scenario").selectOption("sample");
  await expectDirectory();
  await filter("Directory scenario").selectOption("error");
  await main.getByRole("alert").waitFor();
  assert.equal(await main.getByRole("rowheader").count(), 0);
  await shot("error-retry");
  await button("Retry").click();
  await focus(heading("Patient results"));
  await expectDirectory();

  await link("View patient Ari Sample").click();
  await heading("Ari Sample").waitFor();
  await link("View complete patient information").click();
  await heading("Patient View").waitFor();
  await main.getByText("Adhesive tape",{exact:true}).waitFor();
  await page.clock.fastForward(30 * 60_000 + 1000);
  await heading("Session expired").waitFor();
  assert.equal(await heading("Ari Sample").count(), 0);
  await link("Doctor sign-in").click();
  await doctorLogin();
  await navigate(dir);
  await expectDirectory();
  assert.equal(await search.inputValue(), "");
  await button("Sign out").click();
  await doctorLogin(sampleDoctors[1].number);
  await navigate(profile(samplePatientReference));
  await heading("Access denied").waitFor();
  assert.equal(await heading("Ari Sample").count(), 0);
  await link("Use another doctor account").click();
  await doctorLogin(sampleDoctors[2].number);
  await navigate(profile(samplePatientReference));
  await heading("Access denied").waitFor();
  assert.equal(await heading("Ari Sample").count(), 0);
  await navigate("/patient/sign-in");
  await button("Fill example").click();
  await button("Preview sign-in").click();
  await heading("Home").waitFor();
  await navigate(profile(samplePatientReference));
  await heading("Access denied").waitFor();
  assert.equal(await heading("Ari Sample").count(), 0);
  await link("Use another doctor account").click();
  await doctorLogin();
  await navigate(profile(samplePatientReference));
  await heading("Ari Sample").waitFor();
  await button("Reset preview").click();
  await page.waitForURL("**/login");
  await navigate(profile(samplePatientReference));
  await heading("Doctor sign-in required").waitFor();

  const storage = await page.evaluate(async () => ({
    local: Object.entries(localStorage), session: Object.keys(sessionStorage), cookies: document.cookie,
    databases: await indexedDB.databases(), caches: await caches.keys(),
  }));
  assert.ok(storage.local.every(([key, value]) => (key === "smartcast.theme" && ["system", "light", "dark"].includes(value))
    || (key === "smartcast.language" && ["en", "ml", "ta", "hi", "te"].includes(value))));
  assert.deepEqual(storage.session, []);
  assert.equal(storage.cookies, "");
  assert.deepEqual(storage.databases, []);
  assert.deepEqual(storage.caches, []);
  for (const request of requests) {
    const url = new URL(request.url);
    assert.equal(url.origin, origin.origin);
    assert.equal(request.method, "GET");
    assert.equal(request.body, null);
    assert.doesNotMatch(decodeURIComponent(url.href), /Ari Sample|Adhesive tape|1025 ADC|Cast concern flagged|Distal radius fracture|DEMO-A0|demo-cast-001|\+910000000008/);
    assert.ok(!url.searchParams.has("search"));
    if (url.searchParams.has("patient")) {
      assert.equal(url.pathname, "/doctor/patient-view");
      assert.match(url.searchParams.get("patient"), /^(DEMO-P\d{3}|unknown)$/);
    }
  }
  assert.deepEqual(issues, []);
  console.log("Dashboard links, search/filter/sort, profile sections, direct URL denial, loading/empty/retry, focus, System theme, expiry, account switch, reset and privacy passed");
} finally {
  await browser.close();
}
