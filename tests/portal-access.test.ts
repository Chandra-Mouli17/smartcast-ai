import assert from "node:assert/strict";
import test from "node:test";
import { samples, samplePatientReference } from "../src/data/mock/accounts.ts";
import { careRelationships, sampleDoctors } from "../src/data/mock/portal-accounts.ts";
import { createMockAuth, demoSessionDuration } from "../src/services/mock-auth.ts";
import { authorize, authorizeAlert, hasPermission } from "../src/services/portal-access.ts";
import type { AuthService, Session } from "../src/types/auth.ts";
import type { ClinicalAlert } from "../src/types/clinical-alert.ts";
import type { AccessRequest, PortalActor, PortalSession } from "../src/types/portal-access.ts";

const time = 100_000;
const patientId = samplePatientReference;
const doctorId = sampleDoctors[0].id;
const patient: PortalActor = { id: patientId, patientId, role: "patient", status: "active" };
const doctor: PortalActor = { id: doctorId, role: "doctor", verification: "verified", status: "active" };
const admin: PortalActor = { id: "DEMO-ADMIN", role: "admin", status: "active" };
const session = (actor: PortalActor): PortalSession => ({ actor, expiresAt: time + 1000 });
const can = (actor: PortalActor, access: AccessRequest) => authorize(session(actor), access, careRelationships, time);

test("permission mapping is explicit for each portal and denies unknown permissions", () => {
  assert.equal(hasPermission("patient", "records.manage"), true);
  assert.equal(hasPermission("doctor", "observations.create"), true);
  assert.equal(hasPermission("admin", "audit.review"), true);
  assert.equal(hasPermission("patient", "doctors.verify"), false);
  assert.equal(hasPermission("doctor", "accounts.govern"), false);
  assert.equal(hasPermission("admin", "medical.read"), false);
  assert.equal(can(patient, { permission: "invented" } as unknown as AccessRequest), "denied");
  assert.equal(can(doctor, { permission: "medical.read" } as AccessRequest), "denied");
});

test("patient permissions require ownership and cannot perform clinical actions", () => {
  for (const permission of ["medical.read", "telemetry.read", "records.manage", "diary.manage", "treatment.read", "followup.read"] as const) {
    assert.equal(can(patient, { permission, patientId }), "allowed");
    assert.equal(can(patient, { permission, patientId: "DEMO-P101" }), "denied");
  }
  assert.equal(can(patient, { permission: "doctor.enter" }), "denied");
  assert.equal(can(patient, { permission: "medical.read", patientId, surface: "clinical" }), "denied");
  assert.equal(can(patient, { permission: "observations.create", patientId }), "denied");
  assert.equal(can(patient, { permission: "alerts.read", patientId }), "denied");
  assert.equal(can({ ...patient, status: "suspended" }, { permission: "medical.read", patientId }), "denied");
});

test("verified doctors require an active relationship for reads and writes", () => {
  assert.equal(can(doctor, { permission: "doctor.enter" }), "allowed");
  for (const permission of ["patients.read", "records.read", "diary.read", "telemetry.read", "observations.create",
    "treatment.manage", "followup.manage", "alerts.read"] as const) {
    assert.equal(can(doctor, { permission, patientId }), "allowed");
    for (const other of ["DEMO-P101", "DEMO-P102", "DEMO-P103"]) {
      assert.equal(can(doctor, { permission, patientId: other }), "denied");
    }
  }
  assert.equal(authorize(session(doctor), { permission: "patients.read", patientId },
    [...careRelationships, { doctorId, patientId, status: "revoked" }], time), "denied");
});

test("pending, suspended and unrelated doctors receive no clinical access", () => {
  for (const actor of [
    { ...doctor, verification: "pending" }, { ...doctor, verification: "suspended" }, { ...doctor, status: "suspended" },
  ] as const) {
    assert.equal(can(actor, { permission: "doctor.enter" }), "denied");
    assert.equal(can(actor, { permission: "patient-view.read", patientId }), "denied");
  }
  assert.equal(can({ ...doctor, id: "someone-else" }, { permission: "patients.read", patientId }), "denied");
});

test("Patient View is scoped and read-only while retaining the clinician identity", () => {
  const clinician = session(doctor);
  assert.equal(authorize(clinician, { permission: "patient-view.read", patientId, surface: "patient-view" }, careRelationships, time), "allowed");
  for (const permission of ["treatment.manage", "followup.manage", "records.manage", "diary.manage", "alerts.acknowledge"] as const) {
    assert.equal(can(doctor, { permission, patientId, surface: "patient-view" }), "denied");
  }
  assert.equal(can(patient, { permission: "medical.read", patientId, surface: "patient-view" }), "denied");
  assert.equal(clinician.actor.id, doctorId);
  assert.equal(clinician.actor.role, "doctor");
});

test("administration has governance permissions without clinical access", () => {
  for (const permission of ["doctors.verify", "accounts.govern", "relationships.manage", "devices.register", "audit.review"] as const) {
    assert.equal(can(admin, { permission }), "allowed");
  }
  assert.equal(can(admin, { permission: "doctor.enter" }), "denied");
  assert.equal(can(admin, { permission: "medical.read", patientId }), "denied");
  assert.equal(can(admin, { permission: "patient-view.read", patientId, surface: "patient-view" }), "denied");
});

test("clinical alerts require an explicit recipient and current resource authorization", () => {
  const alert: ClinicalAlert = {
    id: "DEMO-alert", patientId, deviceId: "DEMO-device", source: "device-service", severity: "technical",
    observations: [], createdAt: "2026-12-26T09:00:00Z", recipients: [
      { accountId: doctorId, audience: "doctor", delivery: [] },
      { accountId: patientId, audience: "patient", delivery: [] },
    ],
    acknowledgment: { status: "unacknowledged" }, review: { status: "pending" }, escalations: [], resolutions: [],
  };
  assert.equal(authorizeAlert(session(doctor), alert, "acknowledge", careRelationships, time), "allowed");
  assert.equal(authorizeAlert(session(doctor), { ...alert, recipients: [] }, "receive", careRelationships, time), "denied");
  assert.equal(authorizeAlert(session(doctor), alert, "receive",
    [{ doctorId, patientId, status: "revoked" }], time), "denied");
  assert.equal(authorizeAlert(session(patient), alert, "receive", careRelationships, time), "allowed");
  assert.equal(authorizeAlert(session(patient), alert, "acknowledge", careRelationships, time), "denied");
  assert.equal(authorizeAlert(session(admin), alert, "receive", careRelationships, time), "denied");
  assert.equal(alert.review.status, "pending");
});

async function clinicalLogin(service: AuthService, number: string) {
  const challenge = await service.requestCode("+91" + number, "doctor-login");
  return service.doctorSignIn(await service.verify(challenge.id, "123456"));
}

test("invalid, replaced and expired sessions fail closed across adapter instances", async () => {
  let now = time;
  const adapter = createMockAuth(() => now);
  const loggedIn = await adapter.signIn("+91" + samples.patient, samples.pin);
  assert.ok(adapter.resolveSession(loggedIn));
  assert.equal(adapter.resolveSession({ ...loggedIn }), null);
  assert.equal(adapter.resolveSession({ role: "doctor", review: "verified" }), null);
  assert.equal(createMockAuth().resolveSession(loggedIn), null);
  const switched = await clinicalLogin(adapter, samples.doctor);
  assert.equal(adapter.resolveSession(loggedIn), null);
  assert.equal(adapter.resolveSession(switched)?.actor.id, doctorId);
  now += demoSessionDuration;
  assert.equal(adapter.resolveSession(switched), null);
  assert.equal(authorize({ ...session(doctor), expiresAt: NaN }, { permission: "doctor.enter" }, [], time), "expired");
  assert.equal(authorize(null, { permission: "doctor.enter" }, [], time), "sign-in");
  const again = await clinicalLogin(adapter, samples.doctor);
  await adapter.signOut();
  assert.equal(adapter.resolveSession(again), null);
});

test("account requests remain pending and trusted fixtures control verification", async () => {
  const adapter = createMockAuth();
  for (const { number, verification } of sampleDoctors) {
    const loggedIn = await clinicalLogin(adapter, number);
    assert.equal(loggedIn.role === "doctor" && loggedIn.review, verification);
    const decision = authorize(adapter.resolveSession(loggedIn), { permission: "doctor.enter" });
    assert.equal(decision, verification === "verified" ? "allowed" : "denied");
  }
  await assert.rejects(clinicalLogin(adapter, samples.patient), /No account found/);
  const request = await adapter.requestCode("+91" + samples.newDoctor, "doctor");
  const proof = await adapter.verify(request.id, "123456");
  const applicant = await adapter.requestDoctorAccess(proof, samples.professional);
  assert.equal(authorize(adapter.resolveSession(applicant), { permission: "doctor.enter" }), "denied");
  assert.equal(authorize(adapter.resolveSession(await clinicalLogin(adapter, samples.newDoctor)), { permission: "doctor.enter" }), "denied");
});

test("patient registration ignores role fields and issues patient-only claims", async () => {
  const adapter = createMockAuth();
  const request = await adapter.requestCode("+91" + samples.newPatient, "patient");
  const proof = await adapter.verify(request.id, "123456");
  const submitted = { ...samples.profile, role: "admin" };
  const value: Session = await adapter.registerPatient(proof, "1357", submitted, null);
  assert.equal(adapter.resolveSession(value)?.actor.role, "patient");
  assert.equal(authorize(adapter.resolveSession(value), { permission: "doctors.verify" }), "denied");
});
