import assert from "node:assert/strict";
import { chromium } from "playwright-core";

const origin = new URL(process.env.SMOKE_BASE_URL ?? "http://127.0.0.1:3000");
assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(origin.hostname));
const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage({ baseURL: origin.href, reducedMotion: "reduce", timezoneId: "Asia/Kolkata" });
page.setDefaultTimeout(12000);
await page.clock.setFixedTime(new Date("2026-12-26T06:30:00Z"));
const wallet = "/patient/wallet";
const screens = ["", "/patient-details", "/medical-history", "/vital-signs", "/treatment"];
const widths = [360, 390, 430, 768, 1280, 1366, 1920];
const main = page.getByRole("main");
const issues = [];
const requests = [];
page.on("pageerror", error => issues.push(error.message));
page.on("console", message => {
  if (["error", "warning"].includes(message.type())) issues.push(message.text());
});
page.on("request", request => requests.push({ url: decodeURIComponent(request.url()), method: request.method(), body: request.postData() }));
const button = name => page.getByRole("button", { name, exact: true });
const link = (name, root = page) => root.getByRole("link", { name, exact: true });
const visible = locator => locator.waitFor({ state: "visible" });
const heading = name => page.getByRole("heading", { name, exact: true });
const hasText = text => visible(main.getByText(text, { exact: true }));
const shot = async name => {
  if (process.env.WALLET_SCREENSHOTS === "1") {
    await page.screenshot({ path: "artifacts/phase-07a/" + name + ".png", fullPage: true, caret: "initial" });
  }
};
const summary = name => main.locator("summary").filter({ hasText: name });
const go = path => page.goto(wallet + path);
const theme = async mode => {
  await page.emulateMedia({ colorScheme: mode, reducedMotion: "reduce" });
  await page.waitForFunction(expected => window.matchMedia(`(prefers-color-scheme: ${expected})`).matches, mode);
};

async function checkLayout() {
  await page.evaluate(() => document.fonts.ready);
  const result = await page.evaluate(() => {
    const items = [...document.querySelectorAll(".wallet :is(a,button,select,input,textarea,summary)")];
    const minimum = Math.min(...items.filter(item => item.getClientRects().length).map(item => item.getBoundingClientRect().height));
    return { overflow: document.documentElement.scrollWidth - innerWidth, minimum };
  });
  assert.ok(result.overflow <= 1, `Overflow ${result.overflow}px at ${page.url()} width ${page.viewportSize().width}`);
  assert.ok(result.minimum >= 43.5, `Touch target ${result.minimum}px at ${page.url()}`);
  if (page.viewportSize().width < 768) {
    const clearance = await page.evaluate(() => {
      window.scrollTo(0, document.documentElement.scrollHeight);
      const walletBottom = document.querySelector(".wallet").getBoundingClientRect().bottom;
      return document.querySelector("#primary-nav").getBoundingClientRect().top - walletBottom;
    });
    assert.ok(clearance >= 0, "Bottom bar must clear Wallet content");
    await page.evaluate(() => window.scrollTo(0, 0));
  }
}

async function contrastCheck() {
  const ratio = await page.evaluate(() => {
    const canvas = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
    const rgb = color => {
      canvas.clearRect(0, 0, 1, 1);
      canvas.fillStyle = color;
      canvas.fillRect(0, 0, 1, 1);
      return [...canvas.getImageData(0, 0, 1, 1).data];
    };
    const luminance = color => color.slice(0, 3).map(channel => {
      const n = channel / 255;
      return n <= .04045 ? n / 12.92 : ((n + .055) / 1.055) ** 2.4;
    }).reduce((sum, channel, i) => sum + channel * [.2126, .7152, .0722][i], 0);
    return Math.min(...[...document.querySelectorAll(".wallet .muted, .wallet-row strong, .wallet .btn")].filter(
      item => item.getClientRects().length,
    ).map(item => {
      const foreground = luminance(rgb(getComputedStyle(item).color));
      let background;
      for (let parent = item; parent; parent = parent.parentElement) {
        const color = rgb(getComputedStyle(parent).backgroundColor);
        if (color[3] === 255) { background = luminance(color); break; }
      }
      assertBackground(background);
      return (Math.max(background, foreground) + .05) / (Math.min(background, foreground) + .05);
    }));
    function assertBackground(value) {
      if (value === undefined) throw new Error("Opaque background missing");
    }
  });
  assert.ok(ratio >= 4.5, `Wallet text contrast ${ratio}`);
}

try {
  for (const mode of ["light", "dark"]) {
    await theme(mode);
    for (const screen of screens) {
      await go(screen);
      await visible(main.locator(".wallet"));
      for (const width of widths) {
        await page.setViewportSize({ width, height: width < 768 ? 844 : 900 });
        await checkLayout();
        if (screen === "" && [390, 1366].includes(width)) await shot(`wallet-${width}-${mode}`);
      }
      await contrastCheck();
    }
  }
  console.log("70/70 Wallet layouts across seven widths and two themes; contrast and mobile clearance passed");

  await theme("light");
  await page.setViewportSize({ width: 390, height: 844 });
  await go("");
  await hasText("Ari Sample");
  await hasText("32 years · Blood group O+");
  assert.equal(await page.getByRole("navigation", { name: "Patient", exact: true }).getByRole("link").count(), 5);
  await link("View patient details").click();
  await visible(heading("Personal information"));
  assert.equal(await link("Smart Wallet", page.getByRole("navigation", { name: "Patient", exact: true })).getAttribute("aria-current"), "location");
  await page.goBack();
  await visible(heading("Smart Wallet"));
  await page.goForward();
  await visible(heading("Patient details"));
  await shot("patient-details");
  await button("Edit personal information").focus();
  await page.keyboard.press("Enter");
  const name = main.getByLabel("Full name", { exact: true });
  assert.equal(await name.evaluate(input => input === document.activeElement), true);
  assert.equal(await name.evaluate(input => getComputedStyle(input).outlineStyle), "solid");
  await shot("patient-details-editing");
  await name.fill("");
  await button("Save").click();
  await visible(main.getByRole("alert"));
  await shot("validation-error");
  await name.fill("Wallet Privacy Sample 07A");
  await button("Cancel").click();
  await hasText("Edit cancelled.");
  await hasText("Ari Sample");
  await button("Edit personal information").click();
  await name.fill("Wallet Privacy Sample 07A");
  await main.getByLabel("Date of birth").fill("1990-12-27");
  await button("Save").click();
  await hasText("Personal information saved.");
  await hasText("Wallet Privacy Sample 07A");
  await button("Edit emergency contact").click();
  await main.getByLabel("Contact name").fill("Emergency Privacy Sample");
  await main.getByLabel("Contact phone number").fill("+910000000009");
  await button("Save").click();
  await hasText("Emergency contact saved.");
  await link("Back to Smart Wallet").click();
  await hasText("Wallet Privacy Sample 07A");

  await main.getByRole("link", { name: /^Medical history/ }).click();
  await visible(summary("Existing conditions").getByText("None reported", { exact: true }));
  await visible(summary("Previous surgeries").getByText("Not known", { exact: true }));
  await summary("Allergies").click();
  await hasText("Adhesive tape");
  await shot("medical-history");
  await button("Add record to Allergies").click();
  await main.getByLabel("Allergen").fill("Allergen Privacy Sample");
  await main.getByLabel("Reported reaction").fill("Demo rash");
  await button("Save").click();
  await hasText("Record saved.");
  await button("Edit Allergen Privacy Sample").click();
  await main.getByLabel("Reported reaction").fill("Edited demo reaction");
  await button("Save").click();
  await hasText("Reported reaction · Edited demo reaction");
  await button("Delete Allergen Privacy Sample").click();
  await button("Keep record").press("Enter");
  await hasText("Deletion cancelled.");
  await button("Delete Allergen Privacy Sample").click();
  await button("Delete record").click();
  await hasText("Record deleted.");
  assert.equal(await main.getByText("Allergen Privacy Sample", { exact: true }).count(), 0);
  await summary("Previous surgeries").click();
  await summary("Previous surgeries").locator("..").getByRole("combobox", { name: "Report status" }).selectOption("none-reported");
  await hasText("Report status saved.");
  await link("Back to Smart Wallet").click();
  console.log("Patient edits, cancellation and history record operations passed");

  await main.getByRole("link", { name: /^Vital signs/ }).click();
  await hasText("118/76 mmHg");
  const temperature = main.locator("dl > div").filter({ has: page.getByText("Body temperature", { exact: true }) });
  assert.match(await temperature.innerText(), /Not recorded/);
  await summary("Height, weight and BMI").click();
  await hasText("23.0 kg/m²");
  await shot("vital-signs");
  await button("Add a vital sign").click();
  await main.getByRole("combobox", { name: "Measurement", exact: true }).selectOption("temperature");
  await main.getByLabel("Body temperature (°C)").fill("36.7");
  await main.getByLabel("Measurement date and time (local)").fill("2026-12-25T10:23");
  await main.getByLabel("Notes (optional)").fill("Vital Privacy Sample 07A");
  await shot("vital-sign-entry");
  await button("Save").click();
  await hasText("Measurement saved.");
  await hasText("36.7 °C");
  assert.equal(await temperature.locator("time").getAttribute("datetime"), "2026-12-25T04:53:00.000Z");
  await link("Monitoring").click();
  await visible(heading("Monitoring"));
  assert.doesNotMatch(await main.innerText(), /Vital Privacy Sample|36\.7 °C/);
  await link("Smart Wallet", page.getByRole("navigation", { name: "Patient", exact: true })).click();
  await main.getByRole("link", { name: /^Vital signs/ }).click();
  await hasText("Vital Privacy Sample 07A");
  await checkStorage();
  await link("Back to Smart Wallet").click();
  await main.getByRole("link", { name: /^Cast & Treatment/ }).click();
  await hasText("Distal radius fracture");
  await hasText("Expected cast removal");
  await hasText("Not recorded");
  assert.equal(await main.getByRole("button").count(), 0);
  await shot("cast-and-treatment");
  await link("Back to Smart Wallet").click();
  await summary("Wallet test options").click();
  await main.getByLabel("Simulated medical profile").selectOption("error");
  await hasText("Loading medical profile");
  await visible(main.getByRole("alert"));
  await button("Retry").click();
  await hasText("Wallet Privacy Sample 07A");
  await main.getByLabel("Simulated medical profile").selectOption("missing");
  await hasText("Age unavailable");
  await link("View patient details").click();
  await visible(heading("Personal information"));
  const blankFields = main.locator("dd").filter({ hasText: /^Not recorded$/ });
  assert.ok(await blankFields.count() >= 5);
  await link("Back to Smart Wallet").click();
  await main.getByRole("link", { name: /^Medical history/ }).click();
  await hasText("There are no recorded history entries.");
  await shot("empty-medical-history");
  await link("Back to Smart Wallet").click();
  await main.getByRole("link", { name: /^Vital signs/ }).click();
  await hasText("No vital signs have been recorded.");
  await shot("missing-measurements");
  await link("Back to Smart Wallet").click();
  await main.getByRole("link", { name: /^Cast & Treatment/ }).click();
  await visible(heading("Treatment unavailable"));

  console.log("Independent vital-sign entry, treatment, loading, retry and missing states passed");
  for (const screen of screens) {
    await go(screen);
    await visible(main.locator(".wallet"));
    await page.evaluate(() => { document.documentElement.style.fontSize = "200%"; });
    await checkLayout();
  }
  await go("");
  assert.equal(await page.evaluate(() => matchMedia("(prefers-reduced-motion: reduce)").matches), true);
  await page.evaluate(() => localStorage.setItem("smartcast.theme", "dark"));
  await page.reload();
  assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme), "dark");
  await hasText("Ari Sample");
  await link("View patient details").click();
  await button("Edit personal information").click();
  await name.fill("Reset Privacy Sample 07A");
  await button("Save").click();
  await hasText("Reset Privacy Sample 07A");
  await link("Profile", page.getByRole("navigation", { name: "Patient", exact: true })).click();
  await button("Reset preview").click();
  await visible(heading("Choose your portal"));
  await link("Patient Portal").click();
  await button("Fill example").click();
  await button("Preview sign-in").click();
  await visible(heading("Home"));
  await link("Smart Wallet", page.getByRole("navigation", { name: "Patient", exact: true })).click();
  await hasText("Ari Sample");
  await link("View patient details").click();
  await button("Edit personal information").click();
  await name.fill("Signout Privacy Sample 07A");
  await button("Save").click();
  await hasText("Signout Privacy Sample 07A");
  await link("Profile", page.getByRole("navigation", { name: "Patient", exact: true })).click();
  await button("Sign out").click();
  await visible(heading("Patient Portal"));
  await page.goBack();
  await link("Smart Wallet", page.getByRole("navigation", { name: "Patient", exact: true })).click();
  await hasText("Ari Sample");

  await checkStorage();
  assert.ok(requests.length);
  assert.ok(requests.every(request => request.method === "GET" && request.body === null));
  assert.doesNotMatch(JSON.stringify(requests), /Privacy[ +]Sample|0000000009|36\.7/);
  assert.deepEqual(issues, []);
  console.log("Editing, history, vital signs, BMI, treatment, retry, reset, sign-out, 200% text, keyboard, theme, network and browser storage privacy passed");
} finally {
  await browser.close();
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
