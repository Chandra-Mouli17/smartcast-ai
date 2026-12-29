import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { telemetryFixtures } from "../../src/data/mock/telemetry.ts";

const origin = new URL(process.env.SMOKE_BASE_URL ?? "http://127.0.0.1:3000");
assert.ok(["localhost","127.0.0.1","[::1]"].includes(origin.hostname));
const browser = await chromium.launch({channel:"chrome"});
const page = await browser.newPage({baseURL:origin.href,reducedMotion:"reduce"});
page.setDefaultTimeout(8000);
const errors = [];
page.on("pageerror", e => errors.push(e.message));
page.on("console", m => { if (m.type() === "error") errors.push(m.location().url+" "+m.text().slice(0,200)); });
const nav = page.getByRole("navigation",{name:"Patient"});
const main = page.getByRole("main");
const meter = main.getByRole("meter",{name:"Battery charge"});
const time = main.locator(".device-update time");
const last = telemetryFixtures.at(-1);
const states = {
  connected:"Connected", disconnected:"Device disconnected.", stale:"Stale telemetry.",
  connecting:"Connecting to sample device", loading:"Loading device data", unavailable:"Data unavailable",
  error:"Could not load", unpaired:"Device not paired", "missing-charge":"Charge unavailable",
  charging:"charging",
};
async function visit(label) {
  await nav.getByRole("link",{name:label,exact:true}).click();
  await page.getByRole("heading",{level:1,name:label,exact:true}).waitFor();
}
async function checkLayout(width,height) {
  await page.setViewportSize({width,height});
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  const issues = await page.evaluate(() => {
    const failures = [];
    if (document.documentElement.scrollWidth > innerWidth) failures.push("overflow");
    const nav = document.querySelector("nav").getBoundingClientRect();
    const chart = document.querySelector(".chart");
    if (chart && chart.querySelector("svg").getBoundingClientRect().width > chart.clientWidth + 1) failures.push("chart");
    for (const el of document.querySelectorAll("main a, main button, main summary, .device-update, main dt, main dd, main .card, nav a")) {
      const box = el.getBoundingClientRect();
      if (!box.width) continue;
      if (box.x < -1 || box.right > innerWidth + 1 || el.scrollWidth > el.clientWidth + 1) failures.push(el.outerHTML.slice(0,90));
      if (el.matches("a,button,summary") && Math.min(box.width,box.height)<44) failures.push("small target");
    }
    if (innerWidth < 768) {
      if (Math.abs(nav.bottom-innerHeight)>1) failures.push("bottom nav position");
      window.scrollTo(0,document.documentElement.scrollHeight);
      if (document.querySelector("footer summary").getBoundingClientRect().bottom > document.querySelector("nav").getBoundingClientRect().top)
        failures.push("footer covered");
      window.scrollTo(0,0);
    }
    return failures;
  });
  assert.deepEqual(issues,[],page.url()+" at "+width+" "+issues.join(", "));
}
async function select(mode) {
  const menu = page.locator(".preview-links");
  if (!(await menu.evaluate(el=>el.open))) await menu.locator("summary").click();
  await menu.getByLabel("Simulated device state").selectOption(mode);
  await menu.locator("summary").click();
  await page.evaluate(()=>window.scrollTo(0,0));
}
async function verifyState(route,mode) {
  const content = await main.innerText();
  assert.ok(content.toLowerCase().includes(states[mode].toLowerCase()),route+" "+mode+" "+content.slice(0,180));
  if (["error","unpaired","connecting","loading","unavailable"].includes(mode)) {
    assert.equal(await main.locator(".battery,time:not(.appointment-preview time),.chart,.sensor-strip,[role=meter]").count(),0);
    if (route === "Home") await main.locator(".appointment-preview time").waitFor();
    return;
  }
  assert.equal(await time.getAttribute("datetime"),last.recordedAt);
  if (["stale","disconnected"].includes(mode)) {
    assert.match(content,/previous readings/i);
    assert.doesNotMatch(content,/Latest simulated/);
  }
  if (mode === "missing-charge") {
    assert.doesNotMatch(content,/\b0%|not charging|\bcharging\b/i);
    assert.equal(await meter.count(),0);
    if (route === "Battery") {
      await main.locator("summary").click();
      assert.equal(await main.locator("tbody tr:last-child td").textContent(),"Unavailable");
      await main.locator("summary").click();
    }
  } else if (route === "Battery") {
    assert.equal(await meter.getAttribute("aria-valuenow"),String(last.battery.chargePercent));
    if (mode === "charging") await main.getByText("Charging",{exact:true}).waitFor();
    else await main.getByText("Not charging",{exact:true}).waitFor();
  } else {
    assert.match(await main.locator(".battery").innerText(),/^79%/);
    assert.match(content,/29\.3 °C/);
    assert.match(content,/58\s?% RH/);
  }
}

try {
  const sizes = [[360,800],[390,844],[430,932],[768,1024],[1280,800],[1366,900],[1920,1080]];
  for (const theme of ["light","dark"]) {
    await page.emulateMedia({colorScheme:theme});
    for (const route of ["dashboard","battery"]) {
      await page.goto("/patient/"+route+"?simulation=fixed");
      await nav.waitFor();
      if (route === "battery") await page.locator(".recharts-area-curve").waitFor();
      assert.equal(await page.evaluate(()=>getComputedStyle(document.documentElement).colorScheme),theme);
      assert.equal(await time.getAttribute("datetime"),last.recordedAt);
      for (const [width,height] of sizes) {
        await checkLayout(width,height);
        if ([360,390,768,1366].includes(width)) {
          await page.mouse.move(0,0);
          await page.screenshot({path:`artifacts/phase-05/${route}-${width}-${theme}.png`,caret:"initial"});
        }
      }
    }
    await page.setViewportSize({width:360,height:800});
    await main.locator("summary").focus();
    await page.keyboard.press("Enter");
    await main.getByRole("table").waitFor();
    assert.deepEqual(await main.locator("tbody td").allTextContents(),telemetryFixtures.map(sample=>String(sample.battery.chargePercent)));
    assert.deepEqual(await main.locator("tbody time").evaluateAll(rows=>rows.map(el=>el.dateTime)),telemetryFixtures.map(sample=>sample.recordedAt));
    await main.locator("tbody tr").last().evaluate(el=>el.scrollIntoView({block:"center"}));
    const bottom = await main.locator("tbody tr").last().boundingBox();
    assert.ok(bottom.y + bottom.height <= (await nav.boundingBox()).y);
    await page.keyboard.press("Enter");
    console.log(theme,"14 responsive checks, keyboard table, timestamps and mobile clearance passed");
  }

  await visit("Home");
  await main.getByRole("link",{name:"View monitoring"}).click();
  await page.waitForURL("**/patient/monitoring");
  await visit("Home");
  await main.locator(".event-link").click();
  await page.waitForURL("**/notifications");
  await main.getByText("Battery charge updated to 79%").waitFor();
  await visit("Home");
  await main.getByRole("link",{name:/Battery Check device/}).click();
  await page.waitForURL("**/patient/battery");
  for (const mode of Object.keys(states)) {
    await select(mode);
    for (const route of ["Home","Monitoring","Battery"]) {
      await visit(route);
      await verifyState(route,mode);
    }
    if (mode === "error") {
      await main.getByRole("button",{name:"Retry readings"}).click();
      await meter.waitFor();
    }
  }
  await page.reload();
  await main.getByText("Not charging",{exact:true}).waitFor();
  assert.deepEqual(errors,[]);
  console.log("10 shared states across 3 pages, charge consistency, retry, notifications, shortcuts and reset passed");
} finally {
  await browser.close();
}
