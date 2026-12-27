import assert from "node:assert/strict";
import test from "node:test";
import { createClinicalDashboard } from "../src/services/clinical-dashboard.ts";
import { alertFilters, filterAlerts, phase } from "../src/services/clinical-alerts.ts";
import { patientNotices } from "../src/services/patient-notifications.ts";
import { careRelationships, escalationClinician } from "../src/data/mock/portal-accounts.ts";
import type { AlertCommand } from "../src/types/clinical-alert.ts";
import type { PortalSession } from "../src/types/portal-access.ts";

const now = new Date("2026-12-26T06:30:00Z");
const doctor: PortalSession = { actor: { id: "DEMO-D001", role: "doctor", status: "active", verification: "verified" },
  expiresAt: now.getTime() + 60_000 };
const patientId = "DEMO-P001";
const command: AlertCommand = { alertId: "DEMO-A01", patientId, step: "review", note: "Fictional documentation",
  version: 2, token: "review", confirmed: true };
const setup = () => createClinicalDashboard(doctor, { now: () => now, delay: 0 });

test("alert detail requires the intended recipient and matching active patient relationship", () => {
  const service = setup();
  for (const id of ["DEMO-A04", "DEMO-A05", "unknown"]) assert.equal(service.alertDetail(id), null);
  assert.equal(service.alertDetail(command.alertId, "DEMO-P104"), null);
  assert.throws(() => service.submitAlert({ ...command, patientId: "DEMO-P104" }), /unavailable/);
  assert.throws(() => service.submitAlert({ ...command, alertId: "DEMO-A05" }), /unavailable/);
  assert.equal(service.alertDetail("DEMO-A02")?.device?.latest, null);
  const pending = createClinicalDashboard({ ...doctor, actor: { ...doctor.actor, role: "doctor", verification: "pending" } }, { now: () => now });
  assert.equal(pending.alertDetail(command.alertId), null);
  assert.throws(() => pending.submitAlert(command), /unavailable/);
});

test("acknowledgment, review and resolution are separately confirmed and versioned", () => {
  const service = setup();
  const ack: AlertCommand = { alertId: "DEMO-A02", patientId: "DEMO-P104", step: "acknowledge", version: 0,
    token: "ack", confirmed: true, note: "" };
  assert.throws(() => service.submitAlert({ ...ack, confirmed: false }), /Confirm/);
  assert.throws(() => service.submitAlert({ ...ack, step: "review" }), /unavailable/);
  service.submitAlert(ack);
  assert.throws(() => service.submitAlert(ack), /Duplicate/);
  assert.throws(() => service.submitAlert({ ...ack, token: "stale" }), /changed/);
  const alert = service.alertDetail(ack.alertId)!.alert;
  assert.equal(phase(alert), "Acknowledged");
  assert.equal(alert.resolved, false);
  assert.equal(alert.read, false);
  assert.equal(alert.history?.[0]?.actorId, doctor.actor.id);
  assert.equal(alert.history?.[0]?.previous, "New");
  assert.throws(() => service.submitAlert({ ...command, step: "resolve" }), /unavailable/);
  assert.throws(() => service.submitAlert({ ...command, note: " " }), /note/);
  service.submitAlert(command);
  const resolve = { ...command, step: "resolve", version: 3, token: "resolve" } as const;
  assert.throws(() => service.submitAlert({ ...resolve, note: "" }), /reason/);
  service.submitAlert(resolve);
  assert.equal(service.alertDetail(command.alertId)?.alert.resolved, true);
  assert.throws(() => service.submitAlert({ ...command, token: "again", version: 4 }), /unavailable/);
  assert.deepEqual(service.patientProfile(patientId)?.patient.unresolved, []);
});

test("escalation checks the backup assignment and preserves the current clinical phase", () => {
  const service = setup();
  const escalation = { ...command, step: "escalate", recipientId: escalationClinician.id } as const;
  assert.throws(() => service.submitAlert({ ...escalation, recipientId: "DEMO-D002" }), /recipient/);
  assert.equal(service.alertDetail("DEMO-A02")?.recipient, null);
  service.submitAlert(escalation);
  const alert = service.alertDetail(command.alertId)!.alert;
  assert.equal(phase(alert), "Under review");
  assert.equal(alert.history?.at(-1)?.delivery?.status, "delivered");
  assert.equal(alert.escalations.length, 1);
  assert.throws(() => service.submitAlert({ ...escalation, token: "repeated", version: 3 }), /unavailable/);
  const revoked = createClinicalDashboard(doctor, { now: () => now, relationships: careRelationships.filter(row => row.doctorId !== escalationClinician.id) });
  assert.throws(() => revoked.submitAlert(escalation), /recipient/);
});

test("shared counts, notification read markers, filtering and timeline remain independent", async () => {
  const service = setup();
  await new Promise<void>(resolve => {
    const stop = service.subscribe(() => { if (service.snapshot().status === "ready") { stop(); resolve(); } });
    service.open("sample");
  });
  const data = () => {
    const snapshot = service.snapshot();
    assert.equal(snapshot.status, "ready");
    return snapshot.data;
  };
  const rows = data().alertHistory;
  assert.equal(rows.length, 5);
  assert.equal(data().unread, 3);
  assert.equal(filterAlerts(rows, alertFilters, () => "")[0]?.id, command.alertId);
  assert.equal(filterAlerts(rows, { ...alertFilters, severity: "warning", status: "Resolved" }, () => "").length, 1);
  const before = service.timeline(patientId)!.events;
  assert.equal(service.markRead(), true);
  assert.equal(data().unread, 0);
  assert.deepEqual(service.timeline(patientId)?.events, before);
  assert.equal(data().metrics.critical, 1);
  service.submitAlert(command);
  service.submitAlert({ ...command, step: "resolve", token: "resolve", version: 3 });
  assert.equal(data().metrics.critical, 0);
  const events = service.timeline(patientId)!.events;
  assert.equal(events.length, before.length + 2);
  assert.equal(new Set(events.map(item => item.id)).size, events.length);
  assert.deepEqual(service.timeline(patientId)?.events, events);
  assert.doesNotMatch(JSON.stringify(events), /Fictional documentation/);
  service.dispose();
  assert.equal(service.alertDetail(command.alertId)?.alert.read, false);
  assert.equal(service.alertDetail(command.alertId)?.alert.resolved, false);
});

test("only the intended patient or explicit preview receives the fictional care notices", () => {
  const patient: PortalSession = { ...doctor, actor: { role: "patient", status: "active", id: patientId, patientId } };
  const list = patientNotices(patient, false, now.getTime());
  assert.deepEqual(list.map(item => item.title), ["Follow-up reminder", "Care update"]);
  assert.deepEqual(patientNotices(null, true, now.getTime()), list);
  assert.deepEqual(patientNotices(doctor, true, now.getTime()), []);
  assert.deepEqual(patientNotices({ ...patient, actor: { ...patient.actor, role: "patient", patientId: "DEMO-P104" } }, false, now.getTime()), []);
  assert.deepEqual(patientNotices(patient, false, doctor.expiresAt), []);
  assert.doesNotMatch(JSON.stringify(list), /DEMO-A|escalation|clinician review/i);
});

test("expired or replaced sessions cannot access or retain alert changes", () => {
  let valid = true;
  const service = createClinicalDashboard(doctor, { now: () => now, isCurrent: () => valid });
  service.submitAlert(command);
  valid = false;
  assert.equal(service.alertDetail(command.alertId), null);
  assert.throws(() => service.submitAlert(command), /unavailable/);
  valid = true;
  assert.equal(service.alertDetail(command.alertId)?.alert.history?.length, 2);
  const expired = createClinicalDashboard(doctor, { now: () => new Date(doctor.expiresAt) });
  assert.equal(expired.alertDetail(command.alertId), null);
});
