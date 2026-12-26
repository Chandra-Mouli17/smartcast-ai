import assert from "node:assert/strict";
import test from "node:test";
import { telemetryFixtures } from "../src/data/mock/telemetry.ts";
import { careRelationships, sampleDoctors } from "../src/data/mock/portal-accounts.ts";
import { samples } from "../src/data/mock/accounts.ts";
import { createClinicalDashboard } from "../src/services/clinical-dashboard.ts";
import { directoryDefaults, filterDirectory } from "../src/services/clinical-patients.ts";
import { createMockAuth } from "../src/services/mock-auth.ts";
import type { PortalSession } from "../src/types/portal-access.ts";

const anchor = new Date(2026, 11, 26, 12);
const doctor: PortalSession = {
  actor: { id: sampleDoctors[0].id, role: "doctor", status: "active", verification: "verified" },
  expiresAt: anchor.getTime() + 30_000,
};
const options = { now: () => anchor, delay: 0 };
type Workspace = ReturnType<typeof createClinicalDashboard>;

async function load(service: Workspace, action = () => service.open("sample")) {
  await new Promise<void>(resolve => {
    const unsubscribe = service.subscribe(() => {
      if (service.snapshot().status !== "loading") {
        unsubscribe();
        resolve();
      }
    });
    action();
  });
}

test("directory shares authorized dashboard totals and excludes disallowed records before filtering", async () => {
  const service = createClinicalDashboard(doctor, options);
  await load(service);
  const snapshot = service.snapshot();
  assert.equal(snapshot.status, "ready");
  const rows = service.directory();
  assert.equal(rows.length, snapshot.data.metrics.patients);
  assert.deepEqual(rows.map(row => row.patientId), ["DEMO-P001", "DEMO-P104", "DEMO-P105", "DEMO-P106"]);
  assert.doesNotMatch(JSON.stringify(rows), /DEMO-P101|DEMO-P102|DEMO-P103|Adhesive tape|Sam Sample|1994-05-17/);
  assert.equal(rows[0]?.age, 32);
  assert.equal(rows[0]?.lastActivityAt, snapshot.data.activity[0]?.at);
  assert.equal(rows[0]?.nextFollowUp?.id, "DEMO-F01");
  assert.equal(rows[2]?.nextFollowUp, null);
});

test("directory matches names and references case-insensitively and composes filters", async () => {
  const service = createClinicalDashboard(doctor, options);
  await load(service);
  const rows = service.directory();
  const select = (filters: Partial<typeof directoryDefaults>) =>
    filterDirectory(rows, { ...directoryDefaults, ...filters }).map(row => row.name);
  assert.deepEqual(select({ search: "  dEmO-p104  " }), ["Dev Sample"]);
  assert.deepEqual(select({ search: "sAmPLe", connectivity: "Connected", alerts: "critical", treatment: "recorded" }), ["Ari Sample"]);
  assert.deepEqual(select({ connectivity: "Offline", alerts: "none" }), []);
  assert.deepEqual(select({ alerts: "technical" }), ["Dev Sample"]);
  assert.deepEqual(select({ alerts: "none", treatment: "missing" }), ["Noor Sample"]);
  assert.deepEqual(select({ search: "Lee" }), []);
  assert.deepEqual(select({ sort: "recent" }), ["Ari Sample", "Dev Sample", "Uma Sample", "Noor Sample"]);
  assert.deepEqual(select({ sort: "name" }), ["Ari Sample", "Dev Sample", "Noor Sample", "Uma Sample"]);
  assert.deepEqual(select({ sort: "follow-up" }), ["Ari Sample", "Dev Sample", "Noor Sample", "Uma Sample"]);
  assert.deepEqual(select({ sort: "follow-up", alerts: "any" }), ["Ari Sample", "Dev Sample"]);
});

test("profile policy denies unknown, unassigned, pending, revoked and duplicate relationships uniformly", async () => {
  const service = createClinicalDashboard(doctor, options);
  assert.ok(service.patientProfile("DEMO-P001"));
  for (const id of ["", "DEMO-P101", "DEMO-P102", "DEMO-P103", "unknown"]) {
    assert.equal(service.patientProfile(id), null);
    assert.equal(service.patientView(id), null);
  }
  const existing = careRelationships[0];
  assert.ok(existing);
  const links = [...careRelationships, existing];
  const duplicate = createClinicalDashboard(doctor, { ...options, relationships: links });
  assert.equal(duplicate.patientProfile("DEMO-P001"), null);
  assert.equal(duplicate.patientView("DEMO-P001"), null);
  await load(duplicate);
  assert.equal(duplicate.directory().some(row => row.patientId === "DEMO-P001"), false);
});

test("profiles isolate owned readings, activity, appointments, and alert state", async () => {
  const service = createClinicalDashboard(doctor, options);
  await load(service);
  const ari = service.patientProfile("DEMO-P001");
  assert.ok(ari);
  assert.deepEqual(ari.device?.latest?.environment, telemetryFixtures.at(-1)?.environment);
  assert.equal(ari.device?.latest?.recordedAt, ari.patient.observedAt);
  assert.equal(ari.device?.latest?.connectivity.lastSeenAt, ari.patient.observedAt);
  assert.equal(ari.device?.freshness, "stale");
  assert.equal(ari.device?.previous, true);
  assert.doesNotMatch(JSON.stringify(ari), /Adhesive tape|Sam Sample|1994-05-17/);
  assert.ok(ari.activity.every(item => item.patientId === "DEMO-P001"));
  assert.deepEqual(ari.alerts.map(alert => alert.id), ["DEMO-A01"]);
  assert.equal(ari.alerts[0]?.acknowledgment.status, "acknowledged");
  assert.equal(ari.alerts[0]?.resolved, false);
  assert.equal(service.markRead("DEMO-A01"), true);
  assert.deepEqual(service.patientProfile("DEMO-P001")?.alerts[0], { ...ari.alerts[0], read: true });
  assert.deepEqual(service.patientProfile("DEMO-P104")?.alerts.map(alert => alert.id), ["DEMO-A02"]);
  assert.deepEqual(service.patientProfile("DEMO-P105")?.patient.unresolved, []);
  for (const [id, connectivity] of [
    ["DEMO-P104", "Offline"], ["DEMO-P105", "Unknown"], ["DEMO-P106", "No device assigned"],
  ] as const) {
    const other = service.patientProfile(id);
    assert.ok(other);
    assert.equal(other.patient.device, connectivity);
    assert.equal(other.device?.latest, null);
    assert.equal(other.patient.age, null);
    assert.equal(other.gender, "");
    assert.equal(other.treatment?.fractureType || null, null);
    assert.equal(other.treatment?.side || null, null);
    assert.equal(other.device?.freshness, "unavailable");
    assert.doesNotMatch(JSON.stringify(other), /Ari Sample|DEMO-A01|Adhesive tape|demo-cast-001|Sam Sample/);
  }
});

test("overview uses recorded cast fields and the independently authorized Patient View isolates details", () => {
  const service = createClinicalDashboard(doctor, options);
  const profile = service.patientProfile("DEMO-P001");
  assert.ok(profile);
  assert.equal(profile.patient.age, 32);
  assert.equal(profile.gender, "");
  assert.equal(profile.treatment?.fractureType, "Distal radius fracture");
  assert.equal(profile.treatment?.castDate, "2026-12-19");
  assert.deepEqual([profile.treatment?.side, profile.treatment?.bodyPart], ["Left", "Wrist"]);
  const view = service.patientView("DEMO-P001");
  assert.equal(view?.medical?.personal.bloodGroup, "O+");
  assert.equal(view?.medical?.history.conditions.status, "none-reported");
  assert.equal(view?.medical?.history.surgeries.status, "not-known");
  assert.equal(view?.medical?.history.medications.status, "not-recorded");
  assert.equal(view?.medical?.vitals.find(vital => vital.kind === "bloodPressure")?.source, "Clinician-recorded");
  assert.doesNotMatch(JSON.stringify(view), /demo-cast-001|DEMO-A01|registeredPhone/);
  const other = service.patientView("DEMO-P104");
  assert.ok(other);
  assert.equal(other.age, null);
  assert.equal(other.treatment?.castType, "Below-knee cast");
  assert.equal(other.treatment?.castDate, undefined);
  assert.deepEqual(other.medical?.vitals, []);
  assert.doesNotMatch(JSON.stringify(other), /Ari Sample|Adhesive tape|Sam Sample|1994-05-17/);
});

test("directory exposes no stale results during loading, empty, or error and can retry", async () => {
  const service = createClinicalDashboard(doctor, options);
  await load(service);
  const failing = load(service, () => service.open("error"));
  assert.equal(service.snapshot().status, "loading");
  assert.deepEqual(service.directory(), []);
  await failing;
  assert.equal(service.snapshot().status, "error");
  assert.deepEqual(service.directory(), []);
  await load(service, service.retry);
  assert.equal(service.directory().length, 4);
  await load(service, () => service.open("empty"));
  assert.equal(service.snapshot().status, "ready");
  assert.deepEqual(service.directory(), []);
});

test("only current verified active doctor sessions can read directory or profiles", async () => {
  for (const invalid of [null, { ...doctor, expiresAt: anchor.getTime() }, ...[
    { ...doctor.actor, verification: "pending" },
    { ...doctor.actor, verification: "suspended" },
    { ...doctor.actor, status: "suspended" },
    { id: "p", role: "patient", status: "active", patientId: "DEMO-P001" },
  ].map(actor => ({ ...doctor, actor } as PortalSession))]) {
    const service = createClinicalDashboard(invalid, options);
    await load(service);
    assert.equal(service.snapshot().status, "denied");
    assert.deepEqual(service.directory(), []);
    assert.equal(service.patientProfile("DEMO-P001"), null);
    assert.equal(service.patientView("DEMO-P001"), null);
  }

  const auth = createMockAuth(() => anchor.getTime());
  const signIn = async () => {
    const challenge = await auth.requestCode("+91" + samples.doctor, "doctor-login");
    const proof = await auth.verify(challenge.id, "123456");
    const session = await auth.doctorSignIn(proof);
    const access = auth.resolveSession(session);
    return createClinicalDashboard(access, { ...options, isCurrent: () => auth.resolveSession(session) === access });
  };
  const first = await signIn();
  await load(first);
  assert.ok(first.markRead("DEMO-A01"));
  await auth.signIn("+91" + samples.patient, samples.pin);
  assert.deepEqual(first.directory(), []);
  assert.equal(first.patientProfile("DEMO-P001"), null);
  assert.equal(first.patientView("DEMO-P001"), null);
  const second = await signIn();
  await load(second);
  assert.equal(second.patientProfile("DEMO-P001")?.alerts[0]?.read, false);
  auth.revokeSession();
  assert.equal(second.patientProfile("DEMO-P001"), null);
  assert.equal(second.patientView("DEMO-P001"), null);
});
