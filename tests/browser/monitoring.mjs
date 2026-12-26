import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { symptomDiaryPath } from "../../src/constants/routes.ts";

const origin = new URL(process.env.SMOKE_BASE_URL ?? "http://127.0.0.1:3000");
assert.ok(["localhost","127.0.0.1","[::1]"].includes(origin.hostname));
const browser = await chromium.launch({channel:"chrome"});
const page = await browser.newPage({
  baseURL:origin.href, reducedMotion:"reduce", colorScheme:"light", timezoneId:"Asia/Kolkata",
});
page.setDefaultTimeout(12000);
const errors = [];
page.on("pageerror",e=>errors.push(e.message.slice(0,300)));
page.on("console",m=>{
  if (["error","warning"].includes(m.type())) errors.push(m.location().url+" "+m.text().slice(0,250));
});
const main = page.getByRole("main");
const button = name => page.getByRole("button",{name,exact:typeof name === "string"});
const time = main.locator(".device-update time");
const updated = () => time.getAttribute("datetime");
const nav = page.getByRole("navigation",{name:"Patient"});
const clickNav = async name => {
  await nav.getByRole("link",{name,exact:true}).click();
  await page.getByRole("heading",{name,level:1,exact:true}).waitFor();
};
const shot = async name=>{
  await page.mouse.move(0,0);
  const refinement = process.env.PORTAL_REFINEMENT_SCREENSHOTS === "1";
  if (refinement) await page.evaluate(()=>window.scrollTo(0,0));
  await page.screenshot({path:`artifacts/${refinement ? "phase-08b1" : "phase-06"}/${name}.png`,
    caret:"initial",fullPage:refinement && page.viewportSize().width > 430});
};
const select = async mode=>{
  await page.locator(".preview-links summary").click();
  await page.getByLabel("Simulated device state").selectOption(mode);
  await page.locator(".preview-links summary").click();
  await page.evaluate(()=>window.scrollTo(0,0));
};
const widthPairs = [[360,800],[390,844],[430,932],[768,1024],[1280,800],[1366,900],[1920,1080]];
async function layout(width,height) {
  await page.setViewportSize({width,height});
  await page.evaluate(()=>document.fonts.ready);
  await page.waitForFunction(()=>{
    const chart = document.querySelector(".chart");
    const svg = chart?.querySelector("svg");
    return svg && Math.abs(svg.getBoundingClientRect().width-chart.clientWidth)<2;
  });
  const issues = await page.evaluate(()=>{
    const problems = [];
    if (document.documentElement.scrollWidth>innerWidth) problems.push("page overflow");
    for (const el of document.querySelectorAll("main button,main .card,main summary,main h2,nav a,main .stream-bar")) {
      const rect = el.getBoundingClientRect();
      if (!rect.width) continue;
      if (rect.left<0 || rect.right>innerWidth+1 || el.scrollWidth>el.clientWidth+1)
        problems.push("clipped "+el.outerHTML.slice(0,70));
      if (el.matches("button,summary,a") && Math.min(rect.width,rect.height)<44) problems.push("small target");
    }
    if (innerWidth<768) {
      window.scrollTo(0,document.body.scrollHeight);
      const top = document.querySelector("nav").getBoundingClientRect().top;
      if (document.querySelector(".technical").getBoundingClientRect().bottom>top ||
          document.querySelector("footer summary").getBoundingClientRect().bottom>top) problems.push("bottom clearance");
      window.scrollTo(0,0);
    }
    return problems;
  });
  assert.deepEqual(issues,[],width+" "+issues.join(", "));
}
try {
  // Recreate the extra stylesheet observed before React hydration in the development log.
  await page.addInitScript(()=>{
    const observer = new MutationObserver(()=>{
      if (!document.head) return;
      observer.disconnect();
      const style = document.createElement("style");
      style.dataset.mobileFirstCssRewritten="1";
      style.textContent="/* mobile CSS rewrite */";
      document.head.prepend(style);
    });
    observer.observe(document,{subtree:true,childList:true});
  });
  await page.goto("/patient/monitoring");
  await main.getByText("Live simulation",{exact:true}).waitFor();
  await main.locator(".recharts-line-curve").waitFor();
  for (const name of ["Movement classification unavailable","Pressure classification unavailable","Orientation estimation unavailable"]) {
    await main.getByText(name,{exact:true}).waitFor();
  }
  assert.equal(await page.locator("style[data-mobile-first-css-rewritten]").count(),1);
  const first = await updated();
  assert.ok(Math.abs(Date.parse(first)-Date.now())<15000);
  await page.waitForFunction(old=>document.querySelector(".device-update time").dateTime!==old, first);
  assert.ok(Date.parse(await updated())>Date.parse(first));
  await button("Pause simulation").focus();
  await page.keyboard.press("Enter");
  await button("Resume simulation").waitFor();
  const frozen = await updated();
  const charge = await main.locator(".battery").innerText();
  const temperature = await main.locator(".sensor-choice strong").first().innerText();
  await clickNav("Home");
  assert.equal(await updated(),frozen);
  assert.match(await main.innerText(),/1 FSR sensor/);
  assert.ok((await main.innerText()).includes(temperature));
  assert.equal(await main.locator(".battery").innerText(),charge);
  await clickNav("Battery");
  assert.equal(await updated(),frozen);
  assert.equal(await main.getByRole("meter").getAttribute("aria-valuenow"),charge.split("%")[0]);
  await clickNav("Monitoring");
  assert.equal(await updated(),frozen);
  await button("Resume simulation").click();
  await main.getByText("Live simulation",{exact:true}).waitFor();
  assert.ok(Date.parse(await updated())>Date.parse(frozen));
  console.log("Live update, keyboard pause, shared readings, single FSR, resume and injected stylesheet passed");

  for (const theme of ["light","dark"]) {
    await page.setViewportSize({width:1366,height:900});
    await button(theme==="light" ? "Light":"Dark").click();
    await page.emulateMedia({colorScheme:theme==="light"?"dark":"light"});
    await page.reload();
    await main.getByText("Live simulation",{exact:true}).waitFor();
    assert.equal(await page.evaluate(()=>getComputedStyle(document.documentElement).colorScheme),theme);
    for (const [width,height] of widthPairs) {
      await layout(width,height);
      if ([360,390,1366].includes(width)) await shot("monitoring-"+width+"-"+theme);
    }
    console.log(theme,"7 monitoring widths, theme persistence and navigation clearance passed");
  }
  await button("System").click();
  for (const colorScheme of ["dark","light"]) {
    await page.emulateMedia({colorScheme});
    await page.waitForFunction(mode=>getComputedStyle(document.documentElement).colorScheme.includes(mode),colorScheme);
  }
  await page.setViewportSize({width:360,height:880});
  await page.evaluate(()=>{document.documentElement.style.fontSize="200%";});
  await layout(360,880);
  await page.evaluate(()=>{document.documentElement.style.fontSize="";});
  await page.setViewportSize({width:1366,height:960});
  await button("Light").click();
  await main.locator(".trend summary").focus();
  await page.keyboard.press("Enter");
  await main.getByRole("table").waitFor();
  for (const [label,heading,filename] of [
    ["Temperature","Temperature","temperature-history"],["Relative humidity","Relative humidity","humidity-history"],
    ["Contact force","Contact force","fsr-history"],["Movement","Acceleration","motion-history"],
  ]) {
    const choice = button(new RegExp("^"+label));
    await choice.focus();
    await page.keyboard.press("Space");
    assert.equal(await choice.getAttribute("aria-pressed"),"true");
    for (const [period,hours] of [["1 hour",1],["6 hours",6],["24 hours",24],["7 days",168]]) {
      await button(period).click();
      assert.equal(await button(period).getAttribute("aria-pressed"),"true");
      assert.ok((await main.locator(".trend h2").innerText()).startsWith(heading));
      assert.equal(await main.locator(".chart").count(),1);
      // Read the chart and live timestamp together so a timer tick cannot separate the samples.
      const {stamps, latest} = await main.evaluate(root => ({
        stamps: [...root.querySelectorAll("tbody time")].map(element => Date.parse(element.dateTime)),
        latest: Date.parse(root.querySelector(".device-update time").dateTime),
      }));
      const span = (stamps.at(-1)-stamps[0])/3600000;
      assert.ok(span>=hours*0.97 && span<=hours,period+" spans "+span);
      assert.equal(stamps.at(-1),latest);
      if (hours===6) await shot(filename);
    }
  }
  await button("Angular speed").click();
  assert.match(await main.locator(".trend h2").innerText(),/rad\/s/);
  const orientation = button(/^Orientation/);
  assert.equal(await orientation.getAttribute("aria-pressed"),"true");
  assert.match(await orientation.innerText(),/Angular velocity \(rad\/s\).*X .*Y .*Z /);
  await main.locator(".trend summary").click();
  await main.locator(".technical summary").focus();
  await page.keyboard.press("Enter");
  const details = main.locator(".technical");
  for (const label of ["ESP32-C3 Mini","MPU6050","BME280","fsr-1","ADC counts","Acceleration (m/s²)","Angular velocity (rad/s)"])
    assert.ok((await details.innerText()).includes(label),label);
  assert.doesNotMatch(await details.innerText(),/fsr-[234]|mmHg|Newtons/);
  await details.evaluate(el=>el.scrollIntoView({block:"end"}));
  await shot("motion-details");
  await main.locator(".technical summary").click();
  await button(/^Contact force/).click();
  for (const mode of ["disconnected","stale","partial","missing-sensors"]) {
    await select(mode);
    if (["stale","disconnected"].includes(mode)) {
      assert.match(await main.innerText(),/previous readings/i);
      assert.equal(await main.getByText("Live simulation",{exact:true}).count(),0);
      if (mode === "disconnected") assert.match(await main.locator(".device-update").innerText(), /Last received reading/);
    } else {
      assert.equal(await main.locator(".missing-value").count(),mode==="partial"?2:4);
      assert.match(await main.innerText(),/Last valid/);
      assert.doesNotMatch(await main.innerText(),/null|NaN|undefined/);
      if (mode === "missing-sensors") assert.match(await main.innerText(), /The device is connected\. Sensor readings are unavailable\./);
    }
    await shot(mode);
  }
  await page.goto("/patient/monitoring?simulation=fixed");
  await main.getByText(/Synthetic history · Local time/).waitFor();
  assert.equal(await updated(),"2026-12-26T06:15:00.000Z");
  assert.match(await time.innerText(),/11:45/);
  await main.locator(".technical summary").click();
  assert.match(await main.locator(".technical").innerText(),/Last received 26 Dec 2026, 11:45:00/);
  assert.equal(await button("Pause simulation").count(),0);
  const report = main.getByRole("link",{name:"Report symptoms",exact:true});
  assert.equal(await report.getAttribute("href"),symptomDiaryPath);
  if (process.env.PORTAL_REFINEMENT_SCREENSHOTS === "1") await shot("symptom-reporting-and-classifications");
  await report.focus();
  await page.keyboard.press("Enter");
  await page.waitForURL("**"+symptomDiaryPath);
  await main.getByRole("button",{name:"Add symptom entry",exact:true}).waitFor();
  assert.deepEqual(errors,[]);
  console.log("16 chart selections, local time conversion, motion details, missing and retained data passed. No browser warnings or errors.");
} finally {
  await browser.close();
}
