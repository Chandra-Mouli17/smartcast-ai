import assert from "node:assert/strict";
import { readFile, mkdir } from "node:fs/promises";
import { chromium } from "playwright-core";
import { languages } from "../../src/lib/locales.ts";
import { samples, samplePatientReference } from "../../src/data/mock/accounts.ts";
import { messages } from "../../src/lib/messages.ts";

const origin = new URL(process.env.SMOKE_BASE_URL ?? "http://127.0.0.1:3000");
assert.ok(["127.0.0.1", "localhost", "[::1]"].includes(origin.hostname));
const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage({ baseURL: origin.href, reducedMotion: "reduce", timezoneId: "Asia/Kolkata" });
page.setDefaultTimeout(15000);
const notices = [];
const requests = [];
page.on("pageerror", error => notices.push(error.message));
page.on("console", message => { if (["warning","error"].includes(message.type())) notices.push(message.text()); });
page.on("request", request => requests.push([request.url(), request.method(), request.postData()]));
const main = page.getByRole("main");
const button = name => page.getByRole("button", { name, exact: true });
const heading = name => page.getByRole("heading", { name, exact: true });
const widths = [360, 390, 430, 768, 1280, 1366, 1920];
const output = "artifacts/phase-09";
const shots = process.env.MULTILINGUAL_SCREENSHOTS === "1";
let locale = "en";
let checked = 0;
const t = key => key.split(".").reduce((obj, name) => obj[name], messages[locale]);
async function shot(name, target = page) {
  if (shots) await target.screenshot({ path: output + "/" + locale + "-" + name + ".png", animations: "disabled" });
}
async function navigate(path) {
  await page.waitForFunction(() => typeof window.next?.router?.push === "function");
  await page.evaluate(path => window.next.router.push(path), path);
  await page.waitForURL(url => url.pathname + url.search === path);
}
async function change(code) {
  const url = page.url();
  await page.locator("header button[popovertarget]").filter({ has: page.locator(".lucide-languages") }).click();
  const menu = page.locator(".language-menu");
  await menu.waitFor();
  assert.deepEqual(await menu.getByRole("radio").evaluateAll(items => items.map(item => item.value)), languages.map(item => item.code));
  await menu.locator('input[value="' + code + '"]').click();
  await page.waitForFunction(code => document.documentElement.lang === code, code);
  locale = code;
  assert.equal(await page.evaluate(() => localStorage.getItem("smartcast.language") ?? "en"), locale);
  assert.equal(page.url(), url);
  await page.keyboard.press("Escape");
  await menu.waitFor({state:"hidden"});
}
async function theme(mode) {
  const sidebar = page.locator(".side-theme");
  if (await sidebar.isVisible()) await sidebar.getByRole("button", {name:t("common." + mode), exact:true}).click();
  else {
    await button(t("common.choose_theme")).click();
    await page.locator("#public-theme").getByRole("button", {name:t("common." + mode), exact:true}).click();
  }
  if (mode !== "system") await page.waitForFunction(value => getComputedStyle(document.documentElement).colorScheme === value, mode);
}
async function fit(name) {
  const result = await page.evaluate(() => {
    const side = document.querySelector(".sidebar,.clinical-sidebar");
    const nav = side?.getBoundingClientRect();
    const main = document.querySelector("main").getBoundingClientRect();
    const overflow = document.documentElement.scrollWidth - innerWidth;
    const clearance = !nav || nav.right <= main.left + 1 || nav.bottom <= main.top + 1 || nav.top >= main.bottom - 1 ||
      (side.classList.contains("sidebar") && innerWidth < 768 && nav.bottom <= innerHeight + 1);
    const offenders = overflow > 1 ? Array.from(document.querySelectorAll("main *,header *,nav *"))
      .filter(el => el.getBoundingClientRect().right > innerWidth + 1 && !el.closest(".table-wrap,.clinical-table"))
      .slice(0, 4).map(el => el.tagName + "." + el.className) : [];
    const art = document.querySelector(".patient-home .cast-art")?.getBoundingClientRect();
    const overlap = art?.width && [...document.querySelectorAll(".patient-home .hero-copy > *")].some(el => {
      const box = el.getBoundingClientRect();
      return box.right > art.left + 1 && box.bottom > art.top + 1 && box.top < art.bottom - 1;
    });
    return { width: innerWidth, overflow, clearance, offenders, overlap: Boolean(overlap) };
  });
  assert.ok(result.overflow <= 1 && result.clearance && !result.overlap, name + " " + locale + " " + JSON.stringify(result));
  checked++;
}
const scripts = { ml: /\p{Script=Malayalam}/u, ta: /\p{Script=Tamil}/u, hi: /\p{Script=Devanagari}/u, te: /\p{Script=Telugu}/u };
const fonts = { ml: "Malayalam", ta: "Tamil", hi: "Devanagari", te: "Telugu" };
async function matrix(name) {
  if (locale !== "en") {
    const text = await main.innerText();
    assert.match(text, scripts[locale], name + " must render native text");
    assert.doesNotMatch(text, /\b(?:common|authentication|doctor|patient|wallet|reports)\.[a-z_]+\b|\uFFFD/);
    const loaded = await page.evaluate(async ({family, sample}) => {
      const faces = await document.fonts.load('400 16px "Noto Sans ' + family + '"', sample);
      return faces.some(face => face.status === "loaded" && face.family.includes(family));
    }, {family: fonts[locale], sample: languages.find(item => item.code === locale).native});
    assert.ok(loaded, "Missing font for " + locale);
  }
  for (const mode of ["light", "dark"]) {
    await theme(mode);
    for (const width of widths) {
      await page.setViewportSize({width, height: 920});
      await page.evaluate(() => document.fonts.ready);
      await fit(name);
      if ((width === 390 && mode === "dark") || (width === 1366 && mode === "light")) await shot(name + "-" + width);
    }
  }
  await page.setViewportSize({width:360, height:920});
  await page.evaluate(() => { document.documentElement.style.fontSize = "200%"; });
  await fit(name + "-200%");
  await page.evaluate(() => { document.documentElement.style.fontSize = ""; });
  await page.setViewportSize({width:1366, height:920});
}
async function doctorLogin() {
  await heading(t("common.doctor_portal")).waitFor();
  await page.getByLabel(t("authentication.mobile_number"), {exact:true}).fill(samples.doctor);
  await button(t("authentication.get_demo_code")).click();
  await page.getByLabel(t("authentication.six_digit_code"), {exact:true}).fill("123456");
  await button(t("authentication.verify_code")).click();
  await heading(t("doctor.welcome_name").replace("{name}", samples.professional.name)).waitFor();
}
async function exercise(name, title) {
  for (const {code} of languages) {
    await change(code);
    await heading(t(title)).first().waitFor();
    if (name === "home" || name === "dashboard" || name === "doctor-profile") {
      assert.equal(await page.title(), t(title) + " | SmartCast AI");
    }
    if (name === "landing") {
      const trigger = page.locator("header button[popovertarget]").filter({ has: page.locator(".lucide-languages") });
      await trigger.focus();
      await page.keyboard.press("Enter");
      const menu = page.locator(".language-menu");
      await menu.waitFor();
      await page.keyboard.press("Tab");
      assert.ok(await menu.locator("input:focus").count());
      await shot("selector", menu);
      await page.keyboard.press("Escape");
      await menu.waitFor({state:"hidden"});
    }
    await matrix(name);
  }
}
try {
  if (shots) await mkdir(output, {recursive:true});
  await page.clock.install();
  await page.setViewportSize({width:1366,height:920});
  await page.goto("/");
  await exercise("landing", "landing.key_features");
  await page.reload();
  await heading(t("landing.key_features")).waitFor();
  assert.equal(await page.locator("html").getAttribute("lang"), locale);
  await theme("system");
  await navigate("/patient/sign-in");
  await heading(t("common.patient_portal")).waitFor();
  await page.locator("input[type=tel]").fill(samples.patient);
  await exercise("patient-login", "common.patient_portal");
  assert.equal(await page.locator("input[type=tel]").inputValue(), samples.patient);
  await button(t("authentication.demo_sign_in")).click();
  await main.getByRole("alert").waitFor();
  for (const {code} of languages) {
    await change(code);
    const error = await main.getByRole("alert").innerText();
    if (code !== "en") assert.match(error, scripts[code]);
    await shot("validation");
  }
  await button(t("authentication.fill_example")).click();
  await button(t("authentication.demo_sign_in")).click();
  await heading(t("common.home")).waitFor();
  await exercise("home", "common.home");
  await navigate("/patient/monitoring");
  await main.locator(".sensor-choice").first().waitFor();
  await page.locator(".sensor-choice").nth(1).click();
  await exercise("monitoring", "common.monitoring");
  assert.equal(await page.locator(".sensor-choice").nth(1).getAttribute("aria-pressed"), "true");
  await navigate("/patient/battery");
  await exercise("battery", "common.battery");
  await navigate("/patient/wallet");
  await main.locator(".wallet-links").waitFor();
  assert.equal(await main.locator(".wallet-links a").count(), 6);
  await exercise("wallet", "common.smart_wallet");
  await navigate("/patient/wallet/patient-details");
  await button(t("medicalHistory.edit_personal_information")).click();
  const field = main.locator("input[name=name]");
  await field.fill("Fictional patient draft");
  for (const {code} of languages) {
    await change(code);
    assert.equal(await field.inputValue(), "Fictional patient draft");
    await main.getByLabel(t("medicalHistory.full_name"), {exact:true}).waitFor();
  }
  await navigate("/patient/profile");
  await exercise("patient-profile", "common.profile");
  await navigate("/doctor/reports");
  await heading(t("authentication.access_denied")).waitFor();
  for (const {code} of languages) {
    await change(code);
    await heading(t("authentication.access_denied")).waitFor();
    await shot("denied");
  }
  await navigate("/doctor/sign-in");
  await exercise("doctor-login", "common.doctor_portal");
  await doctorLogin();
  await exercise("dashboard", "doctor.doctor_dashboard");
  const profile = "/doctor/patients/" + samplePatientReference;
  await navigate(profile);
  await heading(samples.profile.name).waitFor();
  await exercise("clinical-profile", "doctor.clinical_patient_profile");
  await navigate(profile + "/clinical-notes");
  await button(t("doctor.create_clinical_note")).click();
  const draft = "Fictional note — தமிழ் {sample}";
  await main.locator("textarea[name=subjective]").fill(draft);
  await change("ml");
  assert.equal(await main.locator("textarea[name=subjective]").inputValue(), draft);
  await change("hi");
  assert.equal(await main.locator("textarea[name=subjective]").inputValue(), draft);
  for (const {code} of languages) {
    await change(code);
    assert.equal(await main.locator("textarea[name=subjective]").inputValue(), draft);
    await shot("clinical-draft");
  }
  await navigate("/doctor/alerts");
  await heading(t("doctor.alert_center")).waitFor();
  await exercise("alerts", "doctor.alert_center");
  await navigate("/doctor/appointments");
  await heading(t("doctor.appointment_center")).waitFor();
  await exercise("appointments", "doctor.appointment_center");
  await navigate("/doctor/reports");
  await heading(t("reports.reports_center")).waitFor();
  const patient = main.locator("form select").first();
  await patient.selectOption(samplePatientReference);
  await main.locator("input[type=date]").first().fill("2026-12-01");
  await main.locator("input[type=date]").last().fill("2027-01-31");
  await main.locator("input[type=checkbox]").last().uncheck();
  await exercise("reports", "reports.reports_center");
  assert.equal(await patient.inputValue(), samplePatientReference);
  assert.equal(await main.locator("input[type=date]").first().inputValue(), "2026-12-01");
  assert.equal(await main.locator("input[type=checkbox]").last().isChecked(), false);
  await main.locator("input[type=checkbox]").last().check();
  await button(t("reports.generate_report")).click();
  await heading(t("reports.comprehensive_patient_recovery_report")).waitFor();
  for (const {code} of languages) {
    await change(code);
    await heading(t("reports.comprehensive_patient_recovery_report")).waitFor();
    await shot("preview", main.locator(".report-preview header"));
    const [download] = await Promise.all([page.waitForEvent("download"),
      button(t("common.download_pdf")).first().click()]);
    const data = await readFile(await download.path());
    assert.equal(data.subarray(0,5).toString(), "%PDF-");
    assert.match(data.subarray(-20).toString(), /%%EOF/);
    if (shots) await download.saveAs(output + "/" + code + "-report.pdf");
  }
  const [csv] = await Promise.all([page.waitForEvent("download"),button(t("common.download_csv")).first().click()]);
  const data = (await readFile(await csv.path())).toString("utf8");
  assert.match(data, /Timestamp \(UTC\)/);
  assert.match(data, /ADC counts/);
  await navigate("/doctor/settings");
  await exercise("doctor-settings", "common.settings");
  await navigate("/doctor/profile");
  await exercise("doctor-profile", "common.profile");
  await page.clock.fastForward(31 * 60000);
  await heading(t("authentication.demo_session_expired")).waitFor();
  const storage = await page.evaluate(async () => ({local:Object.keys(localStorage),session:Object.keys(sessionStorage),
    cookies:document.cookie,databases:await indexedDB.databases(),caches:await caches.keys()}));
  assert.deepEqual(storage.local.sort(), ["smartcast.language","smartcast.theme"]);
  assert.deepEqual(storage.session, []);
  assert.equal(storage.cookies, "");
  assert.deepEqual(storage.databases, []);
  assert.deepEqual(storage.caches, []);
  for (const [url, method, body] of requests) {
    assert.equal(new URL(url).origin, origin.origin);
    assert.equal(method, "GET");
    assert.equal(body, null);
    assert.doesNotMatch(decodeURIComponent(url), /Fictional note|Ari Sample|Noticed an itch/);
  }
  assert.deepEqual(notices, []);
  console.log(checked, "layouts checked. Preference, authentication, drafts, monitoring, reports, exports and privacy passed.");
} catch (error) {
  console.error("Locale",locale, "URL", page.url(), "Checks",checked, notices.slice(0,4));
  throw error;
} finally {
  await browser.close();
}
