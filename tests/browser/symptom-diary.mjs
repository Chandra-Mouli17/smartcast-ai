import assert from "node:assert/strict";
import { chromium } from "playwright-core";

const origin = new URL(process.env.SMOKE_BASE_URL ?? "http://127.0.0.1:3000");
assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(origin.hostname));
const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage({ baseURL: origin.href, reducedMotion: "reduce", timezoneId: "Asia/Kolkata" });
page.setDefaultTimeout(12000);
await page.clock.setFixedTime(new Date("2026-12-26T14:30:00Z"));
const wallet = "/patient/wallet";
const diary = wallet + "/symptom-diary";
const widths = [360, 390, 430, 768, 1280, 1366, 1920];
const issues = [];
const requests = [];
page.on("pageerror", error => issues.push(error.message));
page.on("console", message => {
  if (["error", "warning"].includes(message.type())) issues.push(page.url() + " " + message.text());
});
page.on("request", request => requests.push({ url: request.url(), method: request.method(), body: request.postData() }));
const main = page.getByRole("main");
const nav = page.getByRole("navigation", { name: "Patient", exact: true });
const text = value => main.getByText(value, { exact: true }).waitFor({ state: "visible" });
const button = (name, root = main) => root.getByRole("button", { name, exact: true });
const heading = (name, level) => page.getByRole("heading", { name, exact: true, ...(level && { level }) });
const link = (name, root = main) => root.getByRole("link", { name, exact: typeof name === "string" });
const rows = main.getByRole("list", { name: "Diary entries" }).getByRole("button");
const period = main.getByRole("combobox", { name: "History period" });
const mode = main.getByRole("combobox", { name: "Simulated diary view" });
const pain = main.getByRole("slider", { name: "Pain score" });
const date = main.getByLabel("Observation date and time (local)");
const notes = main.getByRole("textbox", { name: "Notes (optional)" });
const row = value => rows.filter({ hasText: value });
const visible = locator => locator.waitFor({ state: "visible" });
const openOptions = () => main.locator("summary").filter({ hasText: "Diary demo options" }).click();

async function focus(locator) {
  await page.waitForFunction(element => document.activeElement === element, await locator.elementHandle());
}

async function shot(name) {
  if (process.env.WALLET_SCREENSHOTS !== "1") return;
  const viewport = page.viewportSize();
  const height = await page.evaluate(() => {
    window.scrollTo(0, 0);
    return document.documentElement.scrollHeight;
  });
  const expand = viewport.width < 768 && height > viewport.height;
  if (expand) await page.setViewportSize({ width: viewport.width, height });
  try {
    await page.screenshot({ path: "artifacts/phase-07c/" + name + ".png", fullPage: true, caret: "initial" });
  } finally {
    if (expand) await page.setViewportSize(viewport);
  }
}

async function layout(screen, width) {
  await page.evaluate(() => document.fonts.ready);
  // The responsive chart commits its SVG dimensions through ResizeObserver.
  await page.waitForFunction(() => {
    const chart = document.querySelector(".diary-chart .chart");
    const svg = chart?.querySelector(".recharts-surface");
    return !chart || (svg && Math.abs(svg.getBoundingClientRect().width - chart.clientWidth) < 2);
  });
  const result = await page.evaluate(() => {
    const root = document.querySelector(".wallet");
    const controls = [...root.querySelectorAll("a, button, summary, input:not([type=checkbox]), select, textarea, .toggle")];
    const min = Math.min(...controls.filter(item => item.getClientRects().length)
      .map(item => item.getBoundingClientRect().height));
    window.scrollTo(0, document.documentElement.scrollHeight);
    const bottom = document.querySelector("#primary-nav").getBoundingClientRect().top - root.getBoundingClientRect().bottom;
    window.scrollTo(0, 0);
    return { min, bottom, overflow: document.documentElement.scrollWidth - innerWidth };
  });
  assert.ok(result.overflow <= 1, `${screen} at ${width}px overflows by ${result.overflow}px`);
  assert.ok(result.min >= 43.5, `${screen} at ${width}px has a ${result.min}px target`);
  if (width < 768) assert.ok(result.bottom >= 0, `${screen} at ${width}px overlaps the lower navigation`);
}

async function matrix(screen, theme) {
  for (const width of widths) {
    await page.setViewportSize({ width, height: width < 768 ? 900 : 960 });
    await layout(screen, width);
    if (["wallet", "diary"].includes(screen) && [390, 1366].includes(width)) await shot(`${screen}-${width}-${theme}`);
    if (screen === "entry form" && theme === "light" && width === 390) await shot("add-entry");
  }
}

async function openDiaryFromWallet() {
  await link(/^Symptom diary/).click();
  await page.waitForURL(diary);
  await visible(heading("Diary history"));
  assert.equal(await link("Smart Wallet", nav).getAttribute("aria-current"), "location");
}

async function checkStorage() {
  const data = await page.evaluate(async () => ({
    local: Object.keys(localStorage), session: Object.keys(sessionStorage),
    cookies: document.cookie, databases: await indexedDB.databases(),
  }));
  assert.ok(data.local.every(key => ["smartcast.theme", "smartcast.language"].includes(key)));
  assert.deepEqual(data.session, []);
  assert.equal(data.cookies, "");
  assert.deepEqual(data.databases, []);
}

async function addNote(value) {
  await button("Add symptom entry").click();
  await notes.fill(value);
  await button("Save entry").click();
  await visible(row(value));
}

try {
  for (const theme of ["light", "dark"]) {
    await page.emulateMedia({ colorScheme: theme, reducedMotion: "reduce" });
    await page.goto(wallet);
    await visible(link(/^Symptom diary/));
    assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme), theme);
    const sections = page.getByRole("navigation", { name: "Smart Wallet sections" }).getByRole("link");
    assert.equal(await sections.count(), 6);
    assert.match(await sections.nth(5).innerText(), /^Appointments & follow-ups/);
    assert.match(await sections.nth(3).innerText(), /^Medical records/);
    assert.match(await sections.nth(4).innerText(), /^Symptom diary/);
    assert.deepEqual(await nav.getByRole("link").allTextContents(), ["Home", "Monitoring", "Battery", "Smart Wallet", "Profile"]);
    await matrix("wallet", theme);
    await openDiaryFromWallet();
    await visible(main.locator(".recharts-surface").first());
    await matrix("diary", theme);
    await rows.first().click();
    await visible(heading("Symptom entry", 2));
    await matrix("entry detail", theme);
    await button("Back to diary history").click();
    await button("Add symptom entry").click();
    await visible(main.getByRole("form", { name: "Add symptom entry" }));
    await main.getByRole("checkbox", { name: "Record a pain score" }).check();
    await matrix("entry form", theme);
    await button("Cancel").click();
  }
  console.log("56/56 layouts across seven viewport widths and both themes, touch targets and bottom navigation passed");

  await page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" });
  await page.setViewportSize({ width: 390, height: 900 });
  await text("4 entries in this period");
  const dates = await rows.locator("time").evaluateAll(items => items.map(item => item.dateTime));
  assert.deepEqual(dates, [...dates].sort().reverse());
  const plot = main.locator(".recharts-scatter-symbol");
  assert.equal(await plot.count(), 3);
  const ticks = main.locator(".recharts-yAxis-tick-labels .recharts-cartesian-axis-tick-value");
  await visible(ticks.first());
  assert.deepEqual(await ticks.allTextContents(), ["0", "2", "4", "6", "8", "10"]);
  const dataTable = main.getByRole("table", { name: "Patient-reported pain scores in chronological order" });
  await main.locator("summary").filter({ hasText: "View data table" }).focus();
  await page.keyboard.press("Enter");
  await visible(dataTable);
  assert.equal(await dataTable.getByRole("cell", { name: "Not recorded", exact: true }).count(), 1);
  assert.equal(await dataTable.getByRole("cell", { name: "0/10", exact: true }).count(), 1);
  await shot("pain-history");
  await period.selectOption("30");
  await text("5 entries in this period");
  await period.selectOption("all");
  await text("6 entries in this period");
  await period.selectOption("7");

  await button("Add symptom entry").focus();
  await page.keyboard.press("Enter");
  await focus(date);
  assert.equal(await date.inputValue(), "2026-12-26T20:00");
  assert.equal(await date.evaluate(element => getComputedStyle(element).outlineStyle), "solid");
  await button("Save entry").click();
  await text("Record a pain score, symptom, or observation before saving.");
  assert.equal(await main.getByRole("alert").count(), 1);
  await shot("validation-error");
  await date.fill("2026-12-27T00:00");
  const include = main.getByRole("checkbox", { name: "Record a pain score" });
  await include.check();
  await button("Save entry").click();
  await text("Enter a valid date and time that is now or earlier.");
  await date.fill("2026-12-26T20:00");
  await pain.focus();
  await page.keyboard.press("End");
  assert.match(await pain.getAttribute("aria-valuetext"), /10 out of 10, worst imaginable pain/);
  await page.keyboard.press("Home");
  assert.match(await pain.getAttribute("aria-valuetext"), /0 out of 10, no pain/);
  const noSymptoms = main.getByRole("checkbox", { name: "No symptoms reported" });
  const itching = main.getByRole("checkbox", { name: "Itching", exact: true });
  const swelling = main.getByRole("checkbox", { name: "Swelling", exact: true });
  await itching.check();
  await swelling.check();
  assert.equal(await itching.isChecked(), true);
  assert.equal(await swelling.isChecked(), true);
  await noSymptoms.check();
  assert.equal(await itching.isChecked(), false);
  assert.equal(await swelling.isChecked(), false);
  const other = main.getByRole("checkbox", { name: "Other", exact: true });
  await other.check();
  assert.equal(await noSymptoms.isChecked(), false);
  await main.getByRole("textbox", { name: "Describe other symptoms (optional)" }).fill("Fictional 07C Other");
  const sample = "Fictional 07C Diary Observation";
  await notes.fill(sample);
  await button("Save entry").click();
  await text("Entry saved.");
  await focus(row(sample));
  await text("5 entries in this period");
  assert.match(await rows.first().innerText(), /Pain 0\/10 · Other/);
  await row(sample).press("Enter");
  await focus(heading("Symptom entry", 2));
  await text("Fictional 07C Other");
  await shot("entry-detail");
  await button("Back to diary history").click();
  await focus(row(sample));
  await link("Back to Smart Wallet").click();
  await openDiaryFromWallet();
  await visible(row(sample));
  await row(sample).click();

  await button("Edit entry").click();
  await notes.fill("Fictional 07C Cancelled");
  await button("Cancel").click();
  await text("Edit cancelled.");
  await text(sample);
  await button("Edit entry").click();
  await include.uncheck();
  await noSymptoms.check();
  const edited = "Fictional 07C Edited";
  await notes.fill(edited);
  await button("Save entry").click();
  await text("Changes saved.");
  await text("No symptoms reported");
  await text("Not recorded");
  await text(edited);
  await checkStorage();
  const remove = button("Delete entry");
  await remove.click();
  const dialog = page.getByRole("dialog", { name: "Delete this entry?" });
  const keep = button("Keep entry", dialog);
  await focus(keep);
  await page.keyboard.press("Tab");
  await focus(button("Confirm deletion", dialog));
  await shot("delete-confirmation");
  await page.keyboard.press("Escape");
  await dialog.waitFor({ state: "hidden" });
  await focus(remove);
  await remove.click();
  await keep.click();
  await focus(remove);
  await text(edited);
  await remove.click();
  await button("Confirm deletion", dialog).click();
  await text("Entry deleted.");
  await focus(heading("Diary history"));
  await text("4 entries in this period");

  await openOptions();
  await mode.selectOption("empty");
  await text("Loading symptom diary");
  await text("No diary entries yet. Add a sample observation to start.");
  await shot("empty-history");
  await button("Add symptom entry").click();
  await date.fill("2026-12-15T10:30");
  await notes.fill("Fictional 07C Earlier");
  await button("Save entry").click();
  assert.equal(await period.inputValue(), "all");
  await text("1 entry in this period");
  await text("No pain scores recorded in this period.");
  await period.selectOption("7");
  await text("No entries in this period.");
  await openOptions();
  await mode.selectOption("error");
  await visible(main.getByRole("alert"));
  await shot("error-retry");
  await button("Retry").click();
  await text("No entries in this period.");
  await focus(heading("Diary history"));
  await mode.selectOption("sample");
  await text("4 entries in this period");

  await page.evaluate(() => { document.documentElement.style.fontSize = "200%"; });
  await layout("200% diary", 390);
  await rows.first().click();
  await layout("200% detail", 390);
  await button("Back to diary history").click();
  await button("Add symptom entry").click();
  await include.check();
  await layout("200% form", 390);
  await button("Cancel").click();
  await page.evaluate(() => { document.documentElement.style.fontSize = ""; });
  assert.equal(await page.evaluate(() => matchMedia("(prefers-reduced-motion: reduce)").matches), true);
  console.log("History periods, fixed chart scale, unscored observations, keyboard pain scale, CRUD, focus, retry and 200% text passed");

  await addNote("Fictional 07C Public");
  await link("Profile", nav).click();
  await button("Sign in").click();
  await visible(heading("Patient Portal"));
  await button("Fill example").click();
  await button("Preview sign-in").click();
  await visible(heading("Home"));
  await link("Smart Wallet", nav).click();
  await openDiaryFromWallet();
  await text("4 entries in this period");
  assert.equal(await row("Fictional 07C Public").count(), 0);
  await addNote("Fictional 07C Signed In");
  await link("Profile", nav).click();
  await button("Sign out").click();
  await visible(heading("Patient Portal"));
  await page.goBack();
  await visible(heading("Diary history"));
  assert.equal(await row("Fictional 07C Signed In").count(), 0);
  await addNote("Fictional 07C Reset");
  await link("Profile", nav).click();
  await button("Reset preview").click();
  await visible(heading("Choose your portal"));
  await page.goBack();
  await visible(heading("Diary history"));
  assert.equal(await row("Fictional 07C Reset").count(), 0);
  await addNote("Fictional 07C Reload");
  await page.setViewportSize({ width: 1366, height: 960 });
  const appearance = page.getByRole("group", { name: "Appearance", exact: true });
  await button("Dark", appearance).click();
  await button("System", appearance).click();
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  await page.reload();
  await text("4 entries in this period");
  assert.equal(await button("System", appearance).getAttribute("aria-pressed"), "true");
  assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme), "dark");
  await checkStorage();
  assert.ok(requests.length);
  for (const request of requests) {
    const url = new URL(request.url);
    assert.equal(url.origin, origin.origin);
    assert.equal(request.method, "GET");
    assert.equal(request.body, null);
    assert.doesNotMatch(decodeURIComponent(url.href), /Fictional[ +]07C|sample-diary-\d/);
  }
  assert.deepEqual(issues, []);
  console.log("Session isolation, sign-out, reset, document reload, System theme and network/storage privacy passed with no browser warnings or errors");
} finally {
  await browser.close();
}
