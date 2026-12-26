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
const link = name => page.getByRole("link", { name, exact: true });
const label = name => main.getByLabel(name, { exact: true });
const choose = name => main.getByRole("combobox", { name, exact: true });
const textbox = name => main.getByRole("textbox", { name, exact: true });
const summary = name => main.locator("summary").filter({ hasText: name });
const care = (id, section) => `/doctor/patients/${id}/${section}`;
const notes = care("DEMO-P001", "clinical-notes");
const treatment = care("DEMO-P001", "treatment");
const dialog = page.getByRole("dialog");
const save = () => button("Save draft").click();
const author = "Dr Mira Sample (DEMO-D001)";
const originalText = "Fictional narrative only for the browser workflow";
const amendedText = "Fictional addendum for the browser workflow";
const planMarker = "Fictional treatment version for workflow review";

async function navigate(path) {
  await page.waitForFunction(() => typeof window.next?.router?.push === "function");
  await page.evaluate(path => window.next.router.push(path), path);
  await page.waitForURL(url => url.pathname + url.search === path);
}

async function login(number = samples.doctor) {
  await title("Doctor Portal").waitFor();
  await page.getByLabel("Mobile number", { exact: true }).fill(number);
  await button("Get demo code").click();
  await page.getByLabel("Six-digit code").fill("123456");
  await button("Verify code").click();
  await title(number === samples.doctor ? "Welcome, Dr Mira Sample" : "Access denied").waitFor();
}

async function shot(name, target) {
  if (process.env.CLINICAL_TREATMENT_SCREENSHOTS !== "1") return;
  const path = `artifacts/phase-08e/${name}.png`;
  if (target) await target.screenshot({ path, caret: "initial" });
  else {
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({ path, fullPage: true, caret: "initial" });
  }
}

async function layout(name, mode) {
  for (const width of [360, 390, 430, 768, 1280, 1366, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    const result = await page.evaluate(() => {
      const nav = document.querySelector(".clinical-sidebar").getBoundingClientRect();
      const body = document.querySelector("main").getBoundingClientRect();
      return { fits: document.documentElement.scrollWidth <= innerWidth + 1,
        clear: body.left >= nav.right - 1 || body.top >= nav.bottom - 1 };
    });
    assert.ok(result.fits && result.clear, `${name} ${width}px ${JSON.stringify(result)}`);
    if ([390, 1366].includes(width)) await shot(`${name}-${width}-${mode}`);
  }
  await page.setViewportSize({ width: 360, height: 900 });
  await page.evaluate(() => { document.documentElement.style.fontSize = "200%"; });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  await page.evaluate(() => { document.documentElement.style.fontSize = ""; });
}

async function focus(locator) {
  await page.waitForFunction(node => document.activeElement === node, await locator.elementHandle());
}

async function mobileEditor() {
  await page.setViewportSize({ width: 360, height: 900 });
  await page.evaluate(() => { document.documentElement.style.fontSize = "200%"; });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  await page.evaluate(() => { document.documentElement.style.fontSize = ""; });
  await page.setViewportSize({ width: 1366, height: 940 });
}

async function confirm() {
  await dialog.waitFor();
  await dialog.getByRole("button", { name: "Confirm", exact: true }).click();
  await dialog.waitFor({ state: "hidden" });
}

try {
  await page.goto(notes);
  await title("Doctor sign-in required").waitFor();
  await link("Doctor sign-in").click();
  await login();
  const doctorNav = page.getByRole("navigation", { name: "Doctor", exact: true });
  await doctorNav.getByRole("link", { name: "Patients", exact: true }).click();
  await link("View patient Ari Sample").click();
  await summary("More clinical tools").click();
  await shot("profile-entry");
  await link("Clinical notes").click();
  await title("No clinical notes").waitFor();
  await shot("empty-notes");
  for (const mode of ["light", "dark"]) {
    await button("Choose theme").click();
    await button(mode === "light" ? "Light" : "Dark").click();
    await page.waitForFunction(mode => getComputedStyle(document.documentElement).colorScheme === mode, mode);
    await layout("clinical-notes", mode);
    await navigate(treatment);
    await title("Current treatment plan").waitFor();
    await layout("treatment", mode);
    await navigate(notes);
    await title("No clinical notes").waitFor();
  }
  await page.setViewportSize({ width: 1366, height: 940 });
  await button("Choose theme").click();
  await button("System").click();
  for (const colorScheme of ["dark", "light"]) {
    await page.emulateMedia({ colorScheme });
    await page.waitForFunction(mode => getComputedStyle(document.documentElement).colorScheme.includes(mode), colorScheme);
  }
  console.log("14/14 notes and 14/14 treatment layouts in Light and Dark, with 200% text and System theme passed.");

  await button("Create clinical note").focus();
  await page.keyboard.press("Enter");
  await focus(title("Create clinical note"));
  await page.keyboard.press("Tab");
  await focus(label("Note title (required)"));
  assert.equal(await label("Note title (required)").evaluate(node => getComputedStyle(node).outlineStyle), "solid");
  await mobileEditor();
  await shot("note-editor");
  await save();
  await main.getByRole("alert").getByText("Enter note title.").waitFor();
  await shot("validation");
  await label("Note title (required)").fill("Fictional encounter draft");
  await choose("Note category (required)").selectOption("Cast assessment");
  await label("Subjective observations").fill(originalText);
  page.once("dialog", prompt => prompt.dismiss());
  await link("Back to clinical profile").click();
  assert.equal(await label("Subjective observations").inputValue(), originalText);
  // Dispatch two submit events in one turn to exercise the synchronous duplicate guard.
  await main.locator(".care-form").evaluate(form => { form.requestSubmit(); form.requestSubmit(); });
  await main.getByText("Draft created.", { exact: true }).waitFor();
  assert.equal(await summary("Fictional encounter draft").count(), 1);
  await summary("Fictional encounter draft").click();
  await shot("saved-draft");
  await button("Edit draft").click();
  await label("Note title (required)").fill("Fictional encounter updated");
  await shot("draft-editing");
  await save();
  await main.getByText("Draft saved.", { exact: true }).waitFor();
  await summary("Draft version history").click();
  await summary("Version 1 · Fictional encounter draft").waitFor();
  await button("Finalize note").click();
  await button("Finalize note").click();
  await dialog.waitFor();
  await focus(dialog.getByRole("button", { name: "Cancel confirmation" }));
  await page.keyboard.press("Tab");
  await focus(dialog.getByRole("button", { name: "Confirm", exact: true }));
  await page.keyboard.press("Shift+Tab");
  await focus(dialog.getByRole("button", { name: "Cancel confirmation" }));
  await shot("finalization-confirmation", dialog);
  await page.keyboard.press("Escape");
  await dialog.waitFor({ state: "hidden" });
  await focus(button("Finalize note"));
  await button("Finalize note").click();
  await confirm();
  await main.getByText("Note finalized.", { exact: true }).waitFor();
  assert.equal(await button("Edit draft").count(), 0);
  assert.equal(await button("Discard draft").count(), 0);
  await shot("finalized-note");
  await button("Add amendment").click();
  await label("Amendment reason (required)").fill("Fictional correction reason");
  await label("Amendment text (required)").fill(amendedText);
  await button("Add amendment").click();
  const amendment = main.getByRole("heading", { name: "Amendment history" }).locator("..");
  await amendment.getByText(amendedText).waitFor();
  assert.match(await amendment.innerText(), /Dr Mira Sample \(DEMO-D001\)/);
  assert.ok(await amendment.locator("time[datetime]").count());
  await main.getByText(originalText, { exact: true }).first().waitFor();
  await shot("amendment-and-original");
  await label("Search notes").fill("FICTIONAL ENCOUNTER");
  await choose("Note category filter").selectOption("Cast assessment");
  await choose("Note status").selectOption("Draft");
  await title("No matching notes").waitFor();
  await choose("Note status").selectOption("Finalized");
  await summary("Fictional encounter updated").waitFor();
  await label("Search notes").fill("");
  await choose("Note category filter").selectOption("");
  await choose("Note status").selectOption("");
  await button("Create clinical note").click();
  await label("Note title (required)").fill("Disposable fictional draft");
  await save();
  await summary("Disposable fictional draft").click();
  await button("Discard draft").click();
  await button("Discard draft").click();
  await confirm();
  await main.getByText("Draft discarded.", { exact: true }).waitFor();
  assert.equal(await summary("Disposable fictional draft").count(), 0);
  await summary("Session action history").click();
  assert.match(await summary("Session action history").locator("..").innerText(), /Amendment added[\s\S]*Note finalized[\s\S]*Draft updated/);
  await shot("notes-audit", summary("Session action history").locator(".."));

  await navigate(treatment);
  await title("Current treatment plan").waitFor();
  await shot("treatment-overview");
  await button("Revise treatment plan").click();
  assert.equal(await label("Cast type").inputValue(), "Short arm cast");
  assert.equal(await label("Estimated cast removal date").inputValue(), "");
  await shot("treatment-editor");
  await label("Treating clinician").fill("Fictional treating clinician label");
  await mobileEditor();
  await textbox("Recorded treatment plan").fill(planMarker);
  await button("Review treatment revision").click();
  await shot("revision-confirmation", dialog);
  await dialog.getByRole("button", { name: "Cancel confirmation" }).click();
  assert.equal(await label("Revision reason (required)").inputValue(), "");
  await button("Review treatment revision").click();
  await confirm();
  await main.getByRole("alert").getByText("Enter revision reason.").waitFor();
  await label("Revision reason (required)").fill("Fictional version one");
  await button("Review treatment revision").click();
  await confirm();
  await main.getByText("Treatment revision saved.").waitFor();
  await button("Revise treatment plan").click();
  await textbox("Recorded treatment plan").fill("Fictional treatment version two");
  await label("Revision reason (required)").fill("Fictional version two");
  await button("Review treatment revision").click();
  await confirm();
  await main.getByText("Treatment revision saved.").waitFor();
  await summary("Treatment revision history").click();
  await summary("Revision 1 · Fictional version one").click();
  await summary("Shared fictional baseline").click();
  const history = summary("Treatment revision history").locator("..");
  await history.getByText(planMarker, { exact: true }).waitFor();
  await summary("Shared fictional baseline").locator("..").getByText("Short arm cast", { exact: true }).waitFor();
  assert.match(await history.innerText(), /Dr Mira Sample \(DEMO-D001\)/);
  await shot("revision-history", history);
  await button("Document cast event").click();
  assert.equal(await choose("Cast event type (required)").inputValue(), "");
  await choose("Cast event type (required)").selectOption("Cast reviewed");
  await label("Cast details (required)").fill("Fictional cast reviewed during UI exercise");
  await shot("cast-event-editor");
  await button("Save cast event").click();
  await main.getByText("Cast event recorded.").waitFor();
  await summary("Cast reviewed ·").click();
  const cast = summary("Cast reviewed ·").locator("..");
  assert.ok(await cast.locator("time[datetime]").count() >= 2);
  await cast.getByText(author, { exact: true }).waitFor();
  assert.equal(await summary("Cast applied ·").count(), 0);
  assert.equal(await summary(/^Revision \d/).count(), 2);
  await shot("cast-event-history");
  await summary("Session action history").click();
  assert.match(await summary("Session action history").locator("..").innerText(), /Cast event documented[\s\S]*Treatment plan revised/);
  await shot("treatment-audit");

  await navigate(care("DEMO-P106", "treatment"));
  await main.getByText("No treatment plan recorded.").waitFor();
  await shot("empty-treatment");
  await summary("Clinical workspace demo options").click();
  await choose("Workspace scenario").selectOption("error");
  await main.getByText("Loading clinical workspace").waitFor();
  await shot("loading");
  await main.getByRole("alert").waitFor();
  await shot("error-retry");
  await button("Retry").click();
  await focus(title("Noor Sample"));
  await main.getByText("No treatment plan recorded.").waitFor();
  for (const id of ["DEMO-P101", "DEMO-P102", "DEMO-P103", "unknown"]) {
    for (const section of ["clinical-notes", "treatment"]) {
      await navigate(care(id, section));
      await main.getByText(/Clinical workspace unavailable/).waitFor();
      assert.doesNotMatch(await main.innerText(), /Ari Sample|Fictional treatment version/);
    }
  }
  await shot("unauthorized");
  await navigate("/doctor/patient-view?patient=DEMO-P001");
  await title("Ari Sample").waitFor();
  assert.equal(await button("Revise treatment plan").count(), 0);
  assert.doesNotMatch(await main.innerText(), /Fictional treatment version|Fictional encounter/);
  await navigate(notes);
  await summary("Fictional encounter updated").waitFor();
  await page.clock.fastForward(30 * 60_000 + 1000);
  await title("Demo session expired").waitFor();
  assert.equal(await summary("Fictional encounter updated").count(), 0);
  for (const doctor of sampleDoctors.slice(1)) {
    await navigate("/doctor/sign-in");
    await login(doctor.number);
    await navigate(treatment);
    await title("Access denied").waitFor();
  }
  await navigate("/patient/sign-in");
  await button("Fill example").click();
  await button("Sign in").click();
  await title("Home").waitFor();
  await navigate(notes);
  await title("Access denied").waitFor();
  await navigate("/doctor/sign-in");
  await login();
  await navigate(notes);
  await title("No clinical notes").waitFor();
  await button("Sign out").click();
  await login();
  await navigate(treatment);
  await title("Current treatment plan").waitFor();
  assert.equal(await summary(/^Revision \d/).count(), 0);
  await button("Reset demo").click();
  await page.waitForURL("**/login");
  await navigate(notes);
  await title("Doctor sign-in required").waitFor();
  const storage = await page.evaluate(async () => ({
    local: Object.keys(localStorage), session: Object.keys(sessionStorage), cookies: document.cookie,
    db: await indexedDB.databases(), caches: await caches.keys(),
  }));
  assert.ok(storage.local.every(key => ["smartcast.theme", "smartcast.language"].includes(key)));
  assert.deepEqual(storage.session, []);
  assert.equal(storage.cookies, "");
  assert.deepEqual(storage.db, []);
  assert.deepEqual(storage.caches, []);
  for (const [url, method, body] of requests) {
    assert.equal(new URL(url).origin, origin.origin);
    assert.equal(method, "GET");
    assert.equal(body, null);
    assert.doesNotMatch(decodeURIComponent(url), /Fictional encounter|Fictional narrative|Fictional correction|Fictional treatment version/);
  }
  assert.deepEqual(warnings, []);
  console.log("Notes lifecycle, versions and amendments, treatment revisions, selected cast type, audit attribution, access, session cleanup and privacy passed.");
} finally {
  await browser.close();
}
