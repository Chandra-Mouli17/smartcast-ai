import assert from "node:assert/strict";
import test from "node:test";
import { calculateAge, calculateBmi, createMedicalProfileService, latestVital } from "../src/services/medical-profile.ts";
import type { MedicalProfileService } from "../src/services/medical-profile.ts";

const now = () => new Date(2026, 11, 26, 12);
const draft = { name: "Sample item", notes: "Demo note", when: "", reaction: "" };

function profile(service: MedicalProfileService) {
  const result = service.getSnapshot();
  assert.equal(result.status, "ready");
  return result.profile;
}

test("age handles birthdays, leap birthdays, invalid dates and future dates", () => {
  assert.equal(calculateAge("1994-12-26", now()), 32);
  assert.equal(calculateAge("1994-12-27", now()), 31);
  assert.equal(calculateAge("2000-02-29", new Date(2026, 1, 28)), 25);
  assert.equal(calculateAge("2000-02-29", new Date(2026, 2, 1)), 26);
  for (const date of ["", "2026-02-29", "2026-12-27", "invalid"]) assert.equal(calculateAge(date, now()), null);
});

test("personal and emergency edits are validated without changing registered identity", () => {
  const service = createMedicalProfileService(undefined, now);
  const original = profile(service);
  assert.throws(() => service.savePersonal({ ...original.personal, name: "  " }), /full name/);
  assert.throws(() => service.savePersonal({ ...original.personal, birthDate: "2026-02-31" }), /date of birth/);
  assert.throws(() => service.saveEmergency({ name: "Sample", relationship: "", phone: "abc" }), /phone digits/);
  service.savePersonal({ ...original.personal, name: " Changed Sample ", birthDate: "" });
  service.saveEmergency({ name: "Contact Sample", relationship: "Sibling", phone: "+910000000007" });
  const saved = profile(service);
  assert.equal(saved.personal.name, "Changed Sample");
  assert.equal(saved.personal.birthDate, "");
  assert.equal(saved.registeredPhone, original.registeredPhone);
  assert.equal(saved.reference, original.reference);
  assert.equal(saved.emergency.phone, "+910000000007");
});

test("history supports distinct statuses, editable entries and deletion to unknown history", () => {
  const service = createMedicalProfileService(undefined, now);
  assert.equal(profile(service).history.surgeries.status, "not-known");
  assert.equal(profile(service).history.conditions.status, "none-reported");
  assert.equal(profile(service).history.medications.status, "not-recorded");
  service.setHistoryStatus("surgeries", "none-reported");
  assert.throws(() => service.saveHistory("surgeries", { ...draft, when: "2025-02-29" }), /date/);
  service.saveHistory("surgeries", { ...draft, when: "2019" });
  assert.equal(profile(service).history.surgeries.records[0]?.source, "Patient-reported");
  const id = profile(service).history.surgeries.records[0]?.id;
  assert.ok(id);
  service.saveHistory("surgeries", { ...draft, name: "Updated item", when: "2019-03-22" }, id);
  assert.equal(profile(service).history.surgeries.records[0]?.name, "Updated item");
  assert.throws(() => service.setHistoryStatus("surgeries", "none-reported"), /recorded information/);
  service.deleteHistory("surgeries", id);
  assert.deepEqual(profile(service).history.surgeries, { status: "not-recorded", records: [] });
  service.saveHistory("allergies", { ...draft, reaction: "Itch" });
  assert.equal(profile(service).history.allergies.records.length, 2);
  assert.throws(() => service.deleteHistory("injuries", "fixture-h3"), /Only patient-reported/);
  assert.throws(() => service.saveHistory("injuries", draft, "fixture-h3"), /Only patient-reported/);
});

test("vital entries validate numeric values and dates, preserve UTC and prefer latest measurement time", () => {
  const service = createMedicalProfileService(undefined, now);
  assert.throws(() => service.addVital("oxygen", "101", "", "2026-12-25T16:00", ""), /100%/);
  assert.throws(() => service.addVital("temperature", "", "", "2026-12-25T16:00", ""), /positive number/);
  assert.throws(() => service.addVital("bloodPressure", "120", "0", "2026-12-25T16:00", ""), /diastolic/);
  assert.throws(() => service.addVital("heartRate", "80", "", "2027-01-01T00:00", ""), /now or earlier/);
  const time = "2026-12-25T16:00";
  service.addVital("bloodPressure", "120", "79", time, "Fictional check");
  service.addVital("bloodPressure", "100", "70", "2025-12-25T16:00", "");
  const bp = latestVital(profile(service).vitals, "bloodPressure");
  assert.ok(bp?.kind === "bloodPressure");
  assert.equal(bp.diastolic, 79);
  assert.equal(bp.takenAt, new Date(time).toISOString());
  assert.equal(bp.source, "Patient-reported");
  assert.equal(latestVital(profile(service).vitals, "temperature"), undefined);
});

test("BMI requires an adult birth date and recorded height and weight", () => {
  const service = createMedicalProfileService(undefined, now);
  assert.equal(calculateBmi(profile(service), now())?.value.toFixed(1), "23.0");
  service.savePersonal({ ...profile(service).personal, birthDate: "2009-12-26" });
  assert.equal(calculateBmi(profile(service), now()), null);
  assert.equal(calculateBmi({ ...profile(service), vitals: [] }, now()), null);
});

test("new session and missing-info scenario are isolated, and retry restores default profile", async () => {
  const service = createMedicalProfileService(undefined, now);
  service.savePersonal({ ...profile(service).personal, name: "Changed Sample" });
  assert.notEqual(profile(createMedicalProfileService()).personal.name, "Changed Sample");
  function ready() {
    return new Promise<void>(resolve => {
      const off = service.subscribe(() => {
        if (service.getSnapshot().status !== "loading") { off(); resolve(); }
      });
    });
  }
  service.open("missing");
  assert.equal(service.getSnapshot().status, "loading");
  await ready();
  const empty = profile(service);
  assert.equal(empty.personal.birthDate, "");
  assert.equal(empty.treatment, null);
  assert.equal(empty.vitals.length, 0);
  assert.ok(Object.values(empty.history).every(section => section.status === "not-recorded" && !section.records.length));
  service.open("error");
  await ready();
  assert.equal(service.getSnapshot().status, "error");
  service.open("sample");
  await ready();
  assert.equal(profile(service).personal.name, "Changed Sample");
});
