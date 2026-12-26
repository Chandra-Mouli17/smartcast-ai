import assert from "node:assert/strict";
import test from "node:test";
import { createMockAuth } from "../src/services/mock-auth.ts";
import { samples } from "../src/data/mock/accounts.ts";
import { parseRole, phoneNumber, validateDoctor, validatePatient, validatePin } from "../src/lib/auth.ts";
import { languages, localeFrom } from "../src/lib/locales.ts";

const phone = "+91" + samples.patient;

test("role hints and language preferences accept only supported values", () => {
  assert.equal(parseRole("patient"),"patient");
  assert.equal(parseRole("doctor"),"doctor");
  for (const value of [undefined, "admin", ["patient","doctor"]]) assert.equal(parseRole(value),null);
  assert.deepEqual(languages.map(l => l.code), ["en","ml","ta","hi","te"]);
  assert.equal(localeFrom("ml"),"ml");
  assert.equal(localeFrom("other"),"en");
});

test("demo validation preserves leading zeros and rejects incomplete or inconsistent fields", () => {
  assert.equal(phoneNumber("+91","00000 00001"),phone);
  assert.equal(phoneNumber("+971","000 000 001"),"+971000000001");
  assert.throws(() => phoneNumber("+91","123456"));
  assert.throws(() => phoneNumber("+91","000000000x"));
  validatePin("0012");
  assert.throws(() => validatePin("123"));
  assert.throws(() => validatePin("0012","1200"));
  assert.throws(() => validateDoctor({...samples.professional,clinic:" "}));
  assert.throws(() => validatePatient({...samples.profile,age:0}));
  assert.throws(() => validatePatient({...samples.profile,emergency:"x"}));
});

test("cooldown, replaced and expired codes, retry and single-use verification", async () => {
  let now = 0;
  const service = createMockAuth(() => now);
  const first = await service.requestCode(phone,"recovery");
  await assert.rejects(service.resend(first.id), /countdown/);
  await assert.rejects(service.verify(first.id,"111111"), /Incorrect/);
  now = first.expiresAt;
  await assert.rejects(service.verify(first.id,"123456"), /expired/);
  const next = await service.resend(first.id);
  await assert.rejects(service.verify(first.id,"123456"), /expired/);
  await assert.rejects(service.verify(next.id,"123456"), /Incorrect/);
  await service.verify(next.id,"654321");
  await assert.rejects(service.verify(next.id,"654321"));
});

test("only a matching recovery flow updates this adapter's demo PIN", async () => {
  const service = createMockAuth();
  await assert.rejects(service.resetPin("", "1357"));
  const doctor = await service.requestCode("+91"+samples.doctor,"doctor-login");
  const doctorProof = await service.verify(doctor.id, "123456");
  await assert.rejects(service.resetPin(doctorProof,"1357"));
  const challenge = await service.requestCode(phone,"recovery");
  const proof = await service.verify(challenge.id, "123456");
  await service.resetPin(proof,"1357");
  await assert.rejects(service.resetPin(proof,"5678"));
  await assert.rejects(service.signIn(phone,samples.pin));
  assert.equal((await service.signIn(phone,"1357")).role,"patient");
  await createMockAuth().signIn(phone,samples.pin);
});

test("sign-out cancels outstanding requests without discarding a completed demo registration", async () => {
  const service = createMockAuth();
  const newPhone = "+91"+samples.newPatient;
  const request = await service.requestCode(newPhone, "patient");
  const proof = await service.verify(request.id,"123456");
  await assert.rejects(service.pair(proof,"unknown"));
  const id = await service.pair(proof,samples.device);
  const session = await service.registerPatient(proof,"0099",samples.profile,id);
  assert.deepEqual(session, { role:"patient", paired:true, identity:{
    name:samples.profile.name, phone:"+91"+samples.newPatient, emergencyPhone:"", reference:"DEMO-P002",
  } });
  await assert.rejects(service.requestCode(newPhone,"patient"));
  const pending = await service.requestCode(newPhone,"recovery");
  await service.signOut();
  await assert.rejects(service.verify(pending.id,"123456"));
  assert.deepEqual(await service.signIn(newPhone,"0099"),session);
});
