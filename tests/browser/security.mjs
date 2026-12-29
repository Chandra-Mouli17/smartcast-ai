import assert from "node:assert/strict";
import { chromium } from "playwright-core";

const origin = new URL(process.env.SMOKE_BASE_URL ?? "http://127.0.0.1:3000");
assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(origin.hostname));
const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage({ baseURL: origin.href, reducedMotion: "reduce" });
const widths = [360, 390, 430, 768, 1280, 1366, 1920];
const errors = [];
const requests = [];
page.setDefaultTimeout(15000);
page.on("pageerror", error => errors.push(error.message));
page.on("console", message => {
  if (["error", "warning"].includes(message.type())) errors.push(page.url() + " " + message.text());
});
page.on("request", request => requests.push({ url: request.url(), method: request.method(), body: request.postData() }));
const main = page.getByRole("main");
const heading = name => page.getByRole("heading", { name, exact: true });
const btn = name => page.getByRole("button", { name, exact: true });
const link = name => page.getByRole("link", { name, exact: true });
const patientNav = page.getByRole("navigation", { name: "Patient", exact: true });
const doctorNav = page.getByRole("navigation", { name: "Doctor", exact: true });
const phone = page.getByLabel("Mobile number", { exact: true });
const code = page.getByRole("textbox", { name: "Six-digit code" });
const diary = "/patient/wallet/symptom-diary";

async function shot(name) {
  if (process.env.SECURITY_SCREENSHOTS !== "1") return;
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: "artifacts/phase-07d/" + name + ".png", fullPage: true, caret: "initial" });
}

async function layout(screen, enlarged = false) {
  await heading(screen).waitFor();
  await page.evaluate(() => document.fonts.ready);
  const result = await page.evaluate(() => {
    const root = document.querySelector("main");
    return {
      overflow: document.documentElement.scrollWidth - innerWidth,
      minimum: Math.min(...[...root.querySelectorAll("a,button,input:not([type=radio]),select")]
        .filter(item => item.getClientRects().length).map(item => item.getBoundingClientRect().height)),
    };
  });
  assert.ok(result.overflow <= 1, `${screen} overflows by ${result.overflow}px`);
  assert.ok(result.minimum >= 43.5, `${screen} has a ${result.minimum}px target`);
  assert.equal(await heading(screen).isVisible(), true);
  if (enlarged) assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).fontSize), "32px");
}

async function matrix(screen, slug, mode) {
  for (const width of widths) {
    await page.setViewportSize({ width, height: width < 768 ? 880 : 970 });
    await layout(screen);
    if ([390, 1366].includes(width)) await shot(`${slug}-${width}-${mode}`);
  }
}

async function doctorLogin(number) {
  await heading("Doctor Portal").waitFor();
  if (number) await phone.fill(number);
  else await btn("Fill example").click();
  await btn("Get sample code").click();
  await code.fill("123456");
  await btn("Verify code").click();
  await heading("Doctor dashboard").waitFor();
}

async function inspectPatientTarget(query) {
  await page.evaluate(value => window.history.pushState(null, "", "/doctor/patient-view?" + value), query);
  await page.waitForURL("**/doctor/patient-view?" + query);
}

async function privacy() {
  const state = await page.evaluate(async () => ({
    keys: Object.keys(localStorage), session: Object.keys(sessionStorage),
    cookies: document.cookie, databases: await indexedDB.databases(),
  }));
  assert.ok(state.keys.every(key => ["smartcast.theme", "smartcast.language"].includes(key)));
  assert.deepEqual(state.session, []);
  assert.equal(state.cookies, "");
  assert.deepEqual(state.databases, []);
}

try {
  for (const mode of ["light", "dark"]) {
    await page.emulateMedia({ colorScheme: mode, reducedMotion: "reduce" });
    await page.goto("/patient/sign-in");
    await heading("Patient Portal").waitFor();
    await matrix("Patient Portal", "patient-sign-in", mode);
    await link("Switch to doctor").click();
    await page.waitForURL("**/doctor/sign-in");
    await heading("Doctor Portal").waitFor();
    assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme), mode);
    await matrix("Doctor Portal", "doctor-sign-in", mode);
    assert.equal(await link("Explore doctor preview").count(), 0);
    await page.goto("/doctor/dashboard");
    await heading("Doctor sign-in required").waitFor();
    assert.equal(await patientNav.count(), 0);
    await matrix("Doctor sign-in required", "doctor-sign-in-required", mode);
    await link("Doctor sign-in").click();
    await doctorLogin();
    await doctorNav.waitFor();
    assert.equal(await patientNav.count(), 0);
    await matrix("Welcome, Dr Mira Sample", "doctor-placeholder", mode);
    await link("Open Patient View").click();
    await heading("Ari Sample").waitFor();
    await main.getByText("Read-only", { exact: true }).waitFor();
    await matrix("Ari Sample", "patient-view", mode);
    await link("Choose a portal").click();
    await link("Patient Portal").click();
    assert.equal(await link("Explore patient preview").count(), 0);
    // Keep the clinician session active while testing cross-portal navigation.
    await page.evaluate(() => window.next.router.push("/patient/dashboard"));
    await heading("Access denied").waitFor();
    await matrix("Access denied", "access-denied", mode);
    assert.equal(await patientNav.count(), 0);
    await link("Return to Doctor Portal").click();
    await link("Open Patient View").click();
    await main.getByText("DEMO-D001", { exact: true }).waitFor();
  }
  console.log("84/84 layouts at seven viewport widths in Light and Dark passed for the separate authentication and portal states");

  await page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" });
  await page.setViewportSize({ width: 360, height: 880 });
  await page.evaluate(() => { document.documentElement.style.fontSize = "200%"; });
  await layout("Ari Sample", true);
  const back = link("Back to clinical home");
  await back.focus();
  await page.keyboard.press("Tab");
  assert.ok(await page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle === "solid"));
  assert.equal(await main.getByRole("textbox").count(), 0);
  for (const id of ["DEMO-P101", "DEMO-P102", "DEMO-P103", "unknown"]) {
    await inspectPatientTarget("patient=" + id);
    await heading("Access denied").waitFor();
    assert.equal(await main.getByText(/Ren Sample|Kai Sample|Lee Sample/).count(), 0);
    assert.equal(await heading("Ari Sample").count(), 0);
  }
  await inspectPatientTarget("patient=DEMO-P001&patient=DEMO-P103");
  await heading("Access denied").waitFor();
  await link("Return to clinical home").click();
  await layout("Welcome, Dr Mira Sample", true);
  await link("Choose a portal").click();
  await link("Doctor Portal").click();
  await layout("Doctor Portal", true);
  await link("Switch to patient").click();
  await layout("Patient Portal", true);
  await page.evaluate(() => { document.documentElement.style.fontSize = ""; });
  await btn("Fill example").click();
  await btn("Preview sign-in").click();
  await heading("Home").waitFor();
  assert.equal(await patientNav.getByRole("link").count(), 5);
  await page.locator(".preview-links summary").click();
  await link("Doctor dashboard").click();
  await heading("Access denied").waitFor();
  await main.getByText("A patient account cannot use the clinical portal.", { exact: true }).waitFor();
  await link("Return to Patient Portal").click();
  await heading("Home").waitFor();

  // Patient-scoped changes must be discarded when the authenticated account switches.
  await link("Smart Wallet").click();
  await main.getByRole("link", { name: /^Symptom diary/ }).click();
  await page.waitForURL(diary);
  await btn("Add symptom entry").click();
  const marker = "Fictional Phase 07D privacy marker";
  await page.getByRole("textbox", { name: "Notes (optional)" }).fill(marker);
  await btn("Save entry").click();
  await main.getByText(marker, { exact: true }).waitFor();
  await privacy();
  await page.locator(".preview-links summary").click();
  await link("Doctor dashboard").click();
  await link("Use another doctor account").click();
  await doctorLogin();
  await link("Open Patient View").click();
  await heading("Ari Sample").waitFor();
  assert.doesNotMatch(await main.innerText(), /Phase 07D privacy marker/);
  await link("Choose a portal").click();
  await link("Patient Portal").click();
  await btn("Fill example").click();
  await btn("Preview sign-in").click();
  await heading("Home").waitFor();
  await link("Smart Wallet").click();
  await main.getByRole("link", { name: /^Symptom diary/ }).click();
  await heading("Diary history").waitFor();
  assert.equal(await main.getByText(marker, { exact: true }).count(), 0);
  await link("Profile").click();
  await btn("Sign out").click();
  await page.waitForURL("**/patient/sign-in");
  console.log("Assigned, unassigned, pending and revoked relationship checks, read-only Patient View and cross-portal account isolation passed");

  for (const [number, message] of [
    ["0000000005", "Review pending. Access requires an approved doctor account."],
    ["0000000006", "This doctor account is suspended."],
  ]) {
    await link("Switch to doctor").click();
    await doctorLogin(number);
    await heading("Access denied").waitFor();
    await main.getByText(message, { exact: true }).waitFor();
    assert.equal(await doctorNav.count(), 0);
    await btn("Reset preview").click();
    await heading("Choose your portal").waitFor();
    await link("Patient Portal").click();
  }

  await page.goto("/doctor/patient-view?patient=DEMO-P001");
  await heading("Doctor sign-in required").waitFor();
  assert.equal(await heading("Ari Sample").count(), 0);
  await page.clock.install();
  await page.goto("/doctor/sign-in");
  await doctorLogin();
  await heading("Welcome, Dr Mira Sample").waitFor();
  await page.clock.fastForward(30 * 60 * 1000 + 1000);
  await heading("Session expired").waitFor();
  assert.equal(await doctorNav.count(), 0);
  await link("Doctor sign-in").click();
  await doctorLogin();
  await btn("Sign out").click();
  await page.waitForURL("**/doctor/sign-in");
  await page.goto("/doctor/dashboard");
  await heading("Doctor sign-in required").waitFor();
  await privacy();
  assert.ok(requests.length);
  for (const request of requests) {
    assert.equal(new URL(request.url).origin, origin.origin);
    assert.equal(request.method, "GET");
    assert.equal(request.body, null);
    assert.doesNotMatch(decodeURIComponent(request.url), /privacy.marker|000000000[1256]|123456/i);
  }
  assert.deepEqual(errors, []);
  console.log("Direct access, simulated verification statuses, expiration, sign-out, reset, keyboard, text enlargement and privacy passed with no browser warnings or errors");
} finally {
  await browser.close();
}
