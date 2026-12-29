import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { samples } from "../../src/data/mock/accounts.ts";
import { messages, keyFor } from "../../src/lib/messages.ts";

const origin = new URL(process.env.SMOKE_BASE_URL ?? "http://127.0.0.1:3000");
assert.ok(["localhost","127.0.0.1","[::1]"].includes(origin.hostname));
const browser = await chromium.launch({ channel:"chrome" });
const page = await browser.newPage({ baseURL:origin.href, reducedMotion:"reduce", colorScheme:"light" });
page.setDefaultTimeout(7000);
const errors = [];
page.on("pageerror", error => errors.push(error.message));
page.on("console", message => { if (message.type() === "error") errors.push(message.text().slice(0,200)); });
let locale = "en";
function translated(source) {
  const key = keyFor(source);
  if (!key) return source;
  const [group, name] = key.split(".");
  return messages[locale][group][name];
}
const button = name => page.getByRole("button",{name:translated(name),exact:true});
const click = name => button(name).click();
const link = name => page.getByRole("link",{name:translated(name),exact:true}).click();
const field = name => page.getByLabel(translated(name),{exact:true});
const heading = name => page.getByRole("heading",{name:translated(name),exact:true}).waitFor();
const expectError = text => page.getByRole("alert").filter({hasText:translated(text)}).waitFor();
const otp = value => field("Six-digit code").fill(value);
const phone = number => field("Mobile number").fill(number);
const setPin = async (value,confirm=value) => {
  await field("New PIN").fill(value);
  await field("Confirm PIN").fill(confirm);
};
const sizes = [[360,800],[390,844],[768,1024],[1366,900],[1920,1080]];
async function layouts(screen, mode) {
  await page.evaluate(() => document.fonts.ready);
  for (const [width,height] of sizes) {
    await page.setViewportSize({width,height});
    const issues = await page.evaluate(() => {
      const problems = [];
      if (document.documentElement.scrollWidth > innerWidth) problems.push("page overflow");
      for (const el of document.querySelectorAll("main h1,main button,main a,input:not([type=radio]),select,.language-list label,header button")) {
        const box = el.getBoundingClientRect();
        if (!box.width) continue;
        if (box.x < -1 || box.right > innerWidth+1 || el.clientWidth+1 < el.scrollWidth && !el.matches("input"))
          problems.push("clipped " + el.outerHTML.slice(0,95));
        if (!el.matches("h1") && (box.height < 44 || box.width < 44)) problems.push("small " + el.outerHTML.slice(0,95));
      }
      return problems;
    });
    assert.deepEqual(issues, [], screen + " " + width + " " + issues.join(", "));
    assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme),mode);
    if (width === 390 || width === 1366) {
      await page.mouse.move(0,0);
      await page.screenshot({path:`artifacts/phase-04/${screen}-${width}-${mode}.png`, fullPage:true, caret:"initial"});
    }
  }
}
async function privacy() {
  const state = await page.evaluate(async () => ({
    local: {...localStorage}, session: {...sessionStorage}, cookie:document.cookie,
    databases:(await indexedDB.databases()).map(db => db.name),
  }));
  assert.deepEqual(Object.keys(state.local).sort(),["smartcast.language","smartcast.theme"]);
  assert.ok(["light","dark","system"].includes(state.local["smartcast.theme"]));
  assert.equal(state.local["smartcast.language"],"ml");
  assert.deepEqual(state.session,{});
  assert.doesNotMatch(state.cookie,/000000000[1-4]|123456|654321|0824|Sample/);
  assert.deepEqual(state.databases,[]);
}

try {
  await page.clock.install();
  for (const mode of ["light","dark"]) {
    await page.goto("/login?role=patient");
    await click("Choose theme");
    await click(mode === "light" ? "Light" : "Dark");
    await page.emulateMedia({colorScheme:mode === "light" ? "dark" : "light"});
    await page.reload();
    await heading("Patient Portal");
    await layouts("login",mode);
    await click("Forgot PIN?");
    await heading("Forgot PIN?");
    await layouts("recovery",mode);
    await click("Back");
    await link("Register as a patient");
    await heading("Choose your language");
    assert.deepEqual(await page.getByRole("radio").evaluateAll(items=>items.map(el=>el.value)),["en","ml","ta","hi","te"]);
    await page.getByRole("radio",{name:/Malayalam/}).check();
    await page.waitForFunction(() => document.documentElement.lang === "ml");
    locale = "ml";
    await layouts("language",mode);
    await click("Continue");
    await heading("Your mobile number");
    await layouts("phone",mode);
    await click("Fill example");
    await click("Get sample code");
    await heading("Verify your number");
    await otp("123456");
    await layouts("otp",mode);
    await otp("");
    if (mode === "light") {
      await click("Change mobile number");
      await heading("Your mobile number");
      await phone("000");
      await click("Get sample code");
      await expectError(translated("Enter a {digits}-digit sample mobile number without the country code.").replace("{digits}", "10"));
      await click("Fill example");
      await click("Get sample code");
      await heading("Verify your number");
      await otp("222222");
      await click("Verify code");
      await expectError("Incorrect code. Check all six digits and try again.");
      const resend = translated("Resend in {seconds}s").split("{seconds}").map(RegExp.escape).join("\\d+");
      assert.ok(await page.getByRole("button",{name:new RegExp("^" + resend + "$")}).isDisabled());
      await page.clock.fastForward(121000);
      await page.getByText(translated("This code has expired. Request a new code.")).first().waitFor();
      await otp("123456");
      await click("Verify code");
      await expectError("This code has expired. Request a new code.");
      await click("Resend code");
      await page.getByText("654321").waitFor();
    }
    await page.setViewportSize({width:360,height:800});
    await field("Six-digit code").focus();
    await page.keyboard.insertText(mode === "light" ? "654 321" : "123456");
    assert.equal(await field("Six-digit code").evaluate(input => input.scrollLeft),0);
    await privacy();
    await page.keyboard.press("Enter");
    await heading("Create your PIN");
    await layouts("pin",mode);
    await setPin("0824","1111");
    await click("Show New PIN");
    assert.equal(await field("New PIN").getAttribute("type"),"text");
    await click("Hide New PIN");
    await click("Continue");
    await expectError("The PINs do not match. Enter the same four digits in both fields.");
    await setPin("0824");
    await privacy();
    await click("Continue");
    await heading("Sample patient profile");
    await layouts("profile",mode);
    await click("Fill sample profile");
    await click("Continue");
    await heading("Pair your SmartCast AI device");
    await layouts("pairing",mode);
    if (mode === "light") {
      await field("Device identification code").fill("wrong");
      await click("Pair device");
      await page.getByLabel(translated("Pairing progress")).waitFor();
      await expectError("Device not found. Check the sample code and retry.");
      await click("Fill example");
      await click("Retry pairing");
      await heading("Device paired");
      await click("Open patient dashboard");
    } else await click("Skip for now");
    await heading("Home");
    if (mode === "dark") {
      await heading("Device not paired");
      for (const route of ["Battery","Monitoring","Home"]) {
        await page.getByRole("navigation",{name:translated("Patient")}).getByText(translated(route),{exact:true}).click();
        await heading(route);
        await heading("Device not paired");
        assert.equal(await page.locator("main .battery,main .chart,main time").count(),0);
      }
      await click("Explore paired device");
      await heading("My SmartCast AI");
      await click("Exit preview");
      await heading("Device not paired");
      await page.setViewportSize({width:1366,height:900});
      await link("SmartCast AI");
      await link("Explore SmartCast AI");
      await heading("My SmartCast AI");
      await click("Exit preview");
      await heading("Device not paired");
    } else await heading("My SmartCast AI");
    await link("Profile");
    await page.getByText(translated(mode === "light" ? "Patient account · Sample device paired." : "Patient account · No device paired.")).waitFor();
    await privacy();
    await click("Sign out");
    await heading("Patient Portal");
    await phone(samples.newPatient);
    await field("PIN").fill("0824");
    await click("Preview sign-in");
    await heading("Home");
    await heading(mode === "light" ? "My SmartCast AI" : "Device not paired");
    console.log(mode, "patient setup, session, pairing, sign-out, returning login and 40 layout checks passed");
    await page.goto("/login?role=patient");
    await link("Switch to doctor");
    await heading("Doctor Portal");
    await layouts("doctor-login",mode);
    await link("Request doctor access");
    await heading("Doctor access request");
    await layouts("doctor",mode);
  }

  await page.goto("/login?role=patient");
  await click("Fill example");
  await field("PIN").fill("1234");
  await click("Preview sign-in");
  await expectError("Incorrect mobile number or PIN. Check your details or reset your PIN.");
  await click("Fill example");
  await click("Preview sign-in");
  await heading("Home");
  await link("Profile");
  await click("Sign out");
  await click("Forgot PIN?");
  await click("Fill example");
  await click("Get sample code");
  await heading("Verify your number");
  await otp("123456");
  await click("Verify code");
  await heading("Reset your PIN");
  await setPin("9753");
  await click("Reset PIN");
  await heading("PIN updated");
  await click("Return to sign in");
  await click("Fill example");
  await click("Preview sign-in");
  await expectError("Incorrect mobile number or PIN. Check your details or reset your PIN.");
  await field("PIN").fill("9753");
  await click("Preview sign-in");
  await heading("Home");
  await link("Profile");
  await click("Reset preview");
  await heading("Choose your portal");
  await link("Patient Portal");
  await click("Fill example");
  await click("Preview sign-in");
  await heading("Home");
  console.log("Incorrect PIN, sample login, verified recovery and session reset passed");

  await page.goto("/login?role=patient");
  await link("Switch to doctor");
  await link("Request doctor access");
  await heading("Doctor access request");
  await click("Continue");
  await expectError("Complete all four fields with fictional professional details.");
  await click("Fill sample profile");
  await click("Continue");
  await click("Fill example");
  await click("Get sample code");
  await heading("Verify your number");
  await otp("123456");
  await click("Verify and request review");
  await heading("Review requested");
  await click("Open doctor preview");
  await heading("Doctor dashboard");
  await heading("Access denied");
  await page.getByText(translated("Review pending. Access requires an approved doctor account.")).waitFor();
  await privacy();
  await click("Sign out");
  await heading("Doctor Portal");
  await phone(samples.newDoctor);
  await click("Get sample code");
  await otp("123456");
  await click("Verify code");
  await heading("Doctor dashboard");
  await heading("Access denied");
  await page.getByText(translated("Review pending. Access requires an approved doctor account.")).waitFor();

  await page.goto("/register");
  await page.getByRole("radio",{name:/Malayalam/,checked:true}).waitFor();
  await click("Continue");
  await click("Back");
  await heading("Choose your language");
  await click("Continue");
  await click("Fill example");
  await click("Get sample code");
  await heading("Verify your number");
  await page.reload();
  await heading("Start a new session");
  for (const path of ["/setup-pin","/onboarding"]) {
    await page.goto(path);
    await heading("Start a new session");
  }
  await page.goto("/login?role=patient&role=doctor");
  await heading("Choose your portal");
  await privacy();
  assert.deepEqual(errors,[]);
  console.log("Doctor request, returning doctor login, 20 doctor layouts, language persistence, back, restart and browser storage passed");
} finally {
  await browser.close();
}
