import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { chromium } from "playwright-core";

const origin = new URL(process.env.SMOKE_BASE_URL ?? "http://127.0.0.1:3000");
assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(origin.hostname));
const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage({ baseURL: origin.href, reducedMotion: "reduce", acceptDownloads: true });
page.setDefaultTimeout(12000);
await page.clock.setFixedTime(new Date("2026-12-26T09:30:00Z"));
const wallet = "/patient/wallet";
const listPath = wallet + "/medical-records";
const widths = [360, 390, 430, 768, 1280, 1366, 1920];
const issues = [];
const requests = [];
page.on("pageerror", error => issues.push(error.message));
page.on("console", message => {
  if (["error", "warning"].includes(message.type())) issues.push(`${page.url()} ${message.text()}`);
});
page.on("request", request => requests.push({ url: request.url(), method: request.method(), body: request.postData() }));
const main = page.getByRole("main");
const nav = page.getByRole("navigation", { name: "Patient", exact: true });
const button = (name, root = main) => root.getByRole("button", { name, exact: true });
const link = (name, root = main) => root.getByRole("link", { name, exact: typeof name === "string" });
const heading = name => page.getByRole("heading", { name, exact: true });
const visible = locator => locator.waitFor({ state: "visible" });
const text = value => visible(main.getByText(value, { exact: true }));
const rows = main.getByRole("list", { name: "Documents" }).getByRole("button");
const titles = () => rows.locator("strong").allTextContents();
const row = title => rows.filter({ has: page.getByText(title, { exact: true }) });
const form = name => main.getByRole("form", { name, exact: true });
const category = main.getByRole("combobox", { name: "Category filter", exact: true });
const search = main.getByRole("searchbox", { name: "Search records" });
const mode = main.getByRole("combobox", { name: "Simulated records view", exact: true });
const back = button("Back to medical records");
const defaults = ["Follow-up prescription", "Wrist scan sample", "Lab report sample", "Discharge summary sample", "Lab template archive"];

async function focused(locator) {
  await page.waitForFunction(element => element === document.activeElement, await locator.elementHandle());
}

async function shot(name) {
  if (process.env.WALLET_SCREENSHOTS === "1") {
    const viewport = page.viewportSize();
    const contentHeight = await page.evaluate(() => {
      window.scrollTo(0, 0);
      return document.documentElement.scrollHeight;
    });
    // Keep fixed mobile navigation at the bottom of the full-page evidence.
    const expand = viewport.width < 768 && contentHeight > viewport.height;
    if (expand) await page.setViewportSize({ width: viewport.width, height: contentHeight });
    try {
      await page.screenshot({ path: "artifacts/phase-07b/" + name + ".png", fullPage: true, caret: "initial" });
    } finally {
      if (expand) await page.setViewportSize(viewport);
    }
  }
}

async function checkLayout(label, width) {
  await page.evaluate(() => document.fonts.ready);
  const geometry = await page.evaluate(() => {
    const wallet = document.querySelector(".wallet");
    const nav = document.querySelector("#primary-nav");
    const controls = [...wallet.querySelectorAll("a, button, input, select, textarea, summary")]
      .filter(element => element.getClientRects().length);
    const minHeight = Math.min(...controls.map(element => element.getBoundingClientRect().height));
    window.scrollTo(0, document.documentElement.scrollHeight);
    const clearance = nav.getBoundingClientRect().top - wallet.getBoundingClientRect().bottom;
    window.scrollTo(0, 0);
    return { minHeight, clearance, overflow: document.documentElement.scrollWidth - innerWidth };
  });
  assert.ok(geometry.overflow <= 1, `${label} at ${width}px overflows by ${geometry.overflow}px`);
  assert.ok(geometry.minHeight >= 43.5, `${label} at ${width}px has a ${geometry.minHeight}px touch target`);
  if (width < 768) assert.ok(geometry.clearance >= 0, `${label} at ${width}px overlaps the bottom navigation`);
}

async function layoutMatrix(screen, mode) {
  for (const width of widths) {
    await page.setViewportSize({ width, height: width < 768 ? 844 : 900 });
    await checkLayout(screen, width);
    if (["wallet", "list"].includes(screen) && [390, 1366].includes(width)) await shot(`${screen}-${width}-${mode}`);
  }
}

async function openRecord(title) {
  await row(title).click();
  await visible(heading(title));
}

async function openRecordsFromWallet() {
  await link(/^Medical records/).click();
  await page.waitForURL(listPath);
  await visible(heading("Medical records"));
  assert.equal(await link("Smart Wallet", nav).getAttribute("aria-current"), "location");
}

async function assertPreview(name, width, height) {
  const image = main.getByRole("img", { name });
  await visible(image);
  await page.waitForFunction(({ element, width, height }) =>
    element.complete && element.naturalWidth === width && element.naturalHeight === height,
  { element: await image.elementHandle(), width, height });
}

async function assertDownload(filename) {
  const [download] = await Promise.all([page.waitForEvent("download"), link("Download sample file").click()]);
  assert.equal(download.suggestedFilename(), filename);
  assert.equal(await download.failure(), null);
  const data = await readFile(await download.path());
  assert.deepEqual(data, await readFile(new URL("../../public/wallet-samples/" + filename, import.meta.url)));
  if (filename.endsWith(".pdf")) {
    const pdf = data.toString("latin1");
    assert.match(pdf, /^%PDF-/);
    const offset = Number(/startxref\s+(\d+)/.exec(pdf)?.[1]);
    assert.equal(pdf.slice(offset, offset + 4), "xref");
  }
}

async function fillNew(title, sample = "prescription") {
  const add = form("Add document");
  await add.getByRole("textbox", { name: "Document title", exact: true }).fill(title);
  await add.getByRole("combobox", { name: "Document category", exact: true }).selectOption("other");
  await add.getByLabel("Document date", { exact: true }).fill("2026-12-26");
  await add.getByRole("textbox", { name: "Doctor or hospital (optional)", exact: true }).fill("Fictional 07B Browser Provider");
  await add.getByRole("textbox", { name: "Notes (optional)", exact: true }).fill("Fictional 07B Browser Notes");
  await add.getByRole("combobox", { name: "Bundled sample file", exact: true }).selectOption(sample);
}

async function addNew(title) {
  await button("Add Document").click();
  await fillNew(title);
  await button("Add sample document").click();
  await visible(row(title));
}

async function checkStorage() {
  const storage = await page.evaluate(async () => ({
    local: Object.keys(localStorage), session: Object.keys(sessionStorage),
    cookies: document.cookie, databases: await indexedDB.databases(),
  }));
  assert.ok(storage.local.every(key => ["smartcast.theme", "smartcast.language"].includes(key)));
  assert.deepEqual(storage.session, []);
  assert.equal(storage.cookies, "");
  assert.deepEqual(storage.databases, []);
}

try {
  for (const mode of ["light", "dark"]) {
    await page.emulateMedia({ colorScheme: mode, reducedMotion: "reduce" });
    await page.goto(wallet);
    await visible(link(/^Medical records/));
    assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme), mode);
    await layoutMatrix("wallet", mode);
    await openRecordsFromWallet();
    await layoutMatrix("list", mode);
    await openRecord(defaults[0]);
    await assertPreview(/Fictional prescription/, 896, 656);
    await layoutMatrix("detail", mode);
    await back.click();
    await button("Add Document").click();
    await visible(form("Add document"));
    await layoutMatrix("add", mode);
    await button("Cancel").click();
  }
  console.log("56/56 layouts across seven viewport widths and two themes, touch targets and mobile clearance passed");

  await page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" });
  await page.setViewportSize({ width: 390, height: 900 });
  assert.deepEqual(await titles(), defaults);
  const dates = await rows.locator("time").evaluateAll(items => items.map(item => item.dateTime));
  assert.deepEqual(dates, [...dates].sort().reverse());
  await search.focus();
  assert.equal(await search.evaluate(element => getComputedStyle(element).outlineStyle), "solid");
  await page.keyboard.press("Tab");
  await focused(category);
  for (const [index, value] of ["prescriptions", "imaging", "labs", "discharge", "other"].entries()) {
    await category.selectOption(value);
    assert.deepEqual(await titles(), [defaults[index]]);
    if (value === "imaging") await shot("category-filter");
  }
  await category.selectOption("all");
  await search.fill("eXaMpLe LaBoRaToRy");
  assert.deepEqual(await titles(), [defaults[2]]);
  await shot("search-results");
  await category.selectOption("imaging");
  await visible(heading("No matching records"));
  await button("Clear filters").click();
  assert.deepEqual(await titles(), defaults);

  await row(defaults[0]).focus();
  await page.keyboard.press("Enter");
  await visible(heading(defaults[0]));
  await focused(back);
  for (const [label, value] of [
    ["Category", "Prescriptions"], ["Document date", "21 Dec 2026"], ["Added date", "21 Dec 2026"],
    ["Source", "Fictional clinician-issued"], ["Doctor or hospital", "Example Clinic"],
    ["Notes", "Sample from a fictional follow-up visit."], ["File type", "PDF"], ["File size", "2.1 kB"],
  ]) {
    const detail = main.locator("dl > div").filter({ has: page.getByText(label, { exact: true }) });
    assert.equal(await detail.locator("dd").innerText(), value);
  }
  await assertPreview(/Fictional prescription/, 896, 656);
  await shot("document-preview");
  assert.equal(await button("Edit metadata").count(), 0);
  assert.equal(await button("Remove record").count(), 0);
  await assertDownload("prescription.pdf");
  await back.click();
  await focused(row(defaults[0]));
  for (const [title, name, filename] of [
    [defaults[1], /Fictional scan/, "synthetic-scan.jpg"],
    [defaults[2], /Fictional lab report/, "lab-report.png"],
  ]) {
    await openRecord(title);
    await assertPreview(name, 880, 580);
    await assertDownload(filename);
    await back.click();
  }
  await openRecord(defaults[3]);
  await text("No file is attached to this record.");
  assert.equal(await link("Download sample file").count(), 0);
  await back.click();
  await openRecord(defaults[4]);
  await text("Preview unavailable. You can download the bundled sample file.");
  await visible(link("Download sample file"));
  await back.click();
  console.log("Navigation, five default records, date sorting, all category filters, search, details, preview and byte-for-byte downloads passed");

  const options = main.locator("summary").filter({ hasText: "Records demo options" });
  await options.click();
  await mode.selectOption("empty");
  await text("Loading records");
  await visible(heading("No medical records yet"));
  await shot("empty-records");
  await mode.selectOption("error");
  await visible(main.getByRole("alert"));
  await shot("service-failure");
  await button("Retry").click();
  await visible(heading("No medical records yet"));
  await mode.selectOption("records");
  await visible(row(defaults[0]));
  await button("Add Document").click();
  await focused(form("Add document").getByRole("textbox", { name: "Document title", exact: true }));
  assert.equal(await main.locator('input[type="file"]').count(), 0);
  await shot("add-document");
  await button("Add sample document").click();
  await text("Enter a document title.");
  await shot("validation-error");
  await fillNew("Fictional 07B Browser Cancelled", "scan");
  await button("Add sample document").click();
  await visible(main.getByRole("progressbar", { name: "Simulated upload progress" }));
  await button("Cancel").click();
  await focused(button("Add Document"));
  await text("Add document cancelled.");
  assert.deepEqual(await titles(), defaults);

  await options.click();
  await button("Fail next simulated upload").click();
  await button("Add Document").click();
  const added = "Fictional 07B Browser Added";
  await fillNew(added, "lab");
  // Record the brief progress step even if the renderer polls after the failure.
  const progressTrace = await page.evaluateHandle(() => {
    const values = [];
    const observer = new MutationObserver(() => {
      const progress = document.querySelector(".records progress");
      if (progress) values.push(progress.value);
    });
    observer.observe(document.querySelector(".records"), { subtree: true, childList: true, attributes: true });
    return { values, observer };
  });
  await button("Add sample document").click();
  await button("Retry upload").waitFor();
  const values = await progressTrace.evaluate(({ values, observer }) => { observer.disconnect(); return values; });
  await progressTrace.dispose();
  assert.ok(values.includes(30), `Expected simulated progress before failure, saw ${values.join(", ")}`);
  await text("The simulated upload was interrupted. Try again.");
  await shot("upload-failure");
  await button("Retry upload").click();
  await text("Document added.");
  await focused(row(added));
  assert.deepEqual(await titles(), [added, ...defaults]);
  await openRecord(added);
  await text("Patient-added");
  await button("Edit metadata").click();
  const editTitle = form("Edit metadata").getByRole("textbox", { name: "Document title", exact: true });
  await focused(editTitle);
  await editTitle.fill("Fictional 07B Browser Unsaved");
  await button("Cancel").click();
  await focused(heading(added));
  await button("Edit metadata").click();
  const edited = "Fictional 07B Browser Edited";
  await editTitle.fill(edited);
  await button("Save changes").click();
  await text("Document details saved.");
  await visible(heading(edited));
  await text("Patient-added");
  const remove = button("Remove record");
  await remove.click();
  const dialog = page.getByRole("dialog", { name: "Remove this record?" });
  const keep = button("Keep record", dialog);
  await focused(keep);
  await page.keyboard.press("Tab");
  await focused(button("Confirm removal", dialog));
  await page.keyboard.press("Escape");
  await dialog.waitFor({ state: "hidden" });
  await focused(remove);
  await remove.click();
  await keep.click();
  await focused(remove);
  await visible(heading(edited));
  await remove.click();
  await button("Confirm removal", dialog).click();
  await text("Record removed.");
  await focused(heading("Document list"));
  assert.deepEqual(await titles(), defaults);

  await page.evaluate(() => { document.documentElement.style.fontSize = "200%"; });
  await checkLayout("enlarged list", 390);
  await openRecord(defaults[0]);
  await checkLayout("enlarged detail", 390);
  await back.click();
  await button("Add Document").click();
  await checkLayout("enlarged add form", 390);
  await button("Cancel").click();
  await page.evaluate(() => { document.documentElement.style.fontSize = ""; });
  assert.equal(await page.evaluate(() => matchMedia("(prefers-reduced-motion: reduce)").matches), true);
  console.log("Loading, empty, retry, validation, progress, cancellation, edit/completion/deletion and 200% text passed");

  const publicTitle = "Fictional 07B Browser Public Session";
  await addNew(publicTitle);
  await checkStorage();
  await link("Back to Smart Wallet").click();
  await openRecordsFromWallet();
  await visible(row(publicTitle));
  await link("Profile", nav).click();
  await button("Sign in").click();
  await visible(heading("Patient Portal"));
  await button("Fill example").click();
  await button("Preview sign-in").click();
  await visible(heading("Home"));
  await link("Smart Wallet", nav).click();
  await openRecordsFromWallet();
  await visible(row(defaults[0]));
  assert.equal(await row(publicTitle).count(), 0);
  const accountTitle = "Fictional 07B Browser Signed In";
  await addNew(accountTitle);
  await link("Profile", nav).click();
  await button("Sign out").click();
  await visible(heading("Patient Portal"));
  await page.goBack();
  await link("Smart Wallet", nav).click();
  await visible(heading("Smart Wallet"));
  await openRecordsFromWallet();
  assert.deepEqual(await titles(), defaults);
  const resetTitle = "Fictional 07B Browser Reset";
  await addNew(resetTitle);
  await link("Profile", nav).click();
  await button("Reset preview").click();
  await visible(heading("Choose your portal"));
  await page.goBack();
  await visible(heading("Medical records"));
  assert.deepEqual(await titles(), defaults);

  await addNew("Fictional 07B Browser Reload");
  await page.setViewportSize({ width: 1366, height: 900 });
  const appearance = page.getByRole("group", { name: "Appearance", exact: true });
  await button("Dark", appearance).click();
  await button("System", appearance).click();
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  await page.reload();
  await visible(row(defaults[0]));
  assert.equal(await button("System", appearance).getAttribute("aria-pressed"), "true");
  assert.equal(await page.evaluate(() => localStorage.getItem("smartcast.theme")), "system");
  assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme), "dark");
  assert.deepEqual(await titles(), defaults);

  await checkStorage();
  assert.ok(requests.length);
  for (const request of requests) {
    const url = new URL(request.url);
    assert.equal(url.origin, origin.origin, `Unexpected network origin: ${url.origin}`);
    assert.equal(request.method, "GET");
    assert.equal(request.body, null);
    assert.doesNotMatch(decodeURIComponent(url.href), /Fictional[ +]07B|patient-document-/i);
  }
  assert.deepEqual(issues, []);
  console.log("Session isolation, client navigation, sign-out, reset, reload, System theme and network/storage privacy passed with no browser warnings or errors");
} finally {
  await browser.close();
}
