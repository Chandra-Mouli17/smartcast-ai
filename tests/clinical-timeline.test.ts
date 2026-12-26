import assert from "node:assert/strict";
import test from "node:test";
import { createClinicalDashboard } from "../src/services/clinical-dashboard.ts";
import { aggregateTimeline, filterTimeline, timelineDefaults } from "../src/services/clinical-timeline.ts";
import { authorize } from "../src/services/portal-access.ts";
import type { NoteContent, TreatmentPlan } from "../src/types/clinical-care.ts";
import type { PortalSession } from "../src/types/portal-access.ts";

const patient = "DEMO-P001";
const now = new Date("2026-12-26T06:30:00Z");
const at = now.toISOString();
const doctor: PortalSession = {
  actor: { id: "DEMO-D001", role: "doctor", status: "active", verification: "verified" },
  expiresAt: now.getTime() + 120_000,
};
const note: NoteContent = { title: "Fictional timeline example", category: "Clinical observation", encounterAt: at,
  subjective: "Internal fictional narrative", objective: "", assessment: "", plan: "", additional: "" };
const plan: TreatmentPlan = { castType: "Fictional revision cast", bodyPart: "", side: "", doctor: "Editable demo label",
  castDate: "", followUp: "", estimatedRemoval: "", status: "Not recorded", plan: "", instructions: "" };

test("timeline reads authorized baseline sources, and preserves date precision and ownership", () => {
  const workspace = createClinicalDashboard(doctor, { now: () => now });
  const { events } = workspace.timeline(patient)!;
  assert.deepEqual(new Set(events.map(event => event.source)), new Set(["symptom", "medical-record", "treatment-baseline", "alert", "follow-up"]));
  assert.ok(events.every(event => event.patientId === patient && event.scope === "Shared fictional baseline"));
  assert.ok(events.some(event => event.source === "symptom" && event.origin === "Patient-reported" && event.recordedAt === null));
  assert.ok(events.some(event => event.reference === "cast-application" && event.occurrence?.precision === "date" && !event.actorId));
  assert.ok(events.some(event => event.reference === "DEMO-A01" && !event.actorId));
  assert.ok(events.some(event => event.reference === "DEMO-F01" && event.recordedAt === null));
  assert.ok(events.every(event => !["DEMO-A04", "DEMO-A05", "DEMO-F03", "DEMO-F04"].includes(event.reference)));
  assert.ok(workspace.timeline("DEMO-P104")?.events.some(event => event.origin === "Device-generated"));
  assert.ok(workspace.timeline("DEMO-P104")?.events.some(event => event.reference === "cast-application" && !event.occurrence));
  assert.deepEqual(workspace.timeline("DEMO-P106")?.events, []);
  for (const id of ["DEMO-P101", "DEMO-P102", "DEMO-P103", "unknown"]) {
    assert.equal(workspace.timeline(id), null);
    assert.equal(workspace.patientView(id), null);
  }
});

test("timeline deduplicates source IDs, orders ties consistently, and filters inclusively", () => {
  const observation = { id: "same", observedAt: at, pain: 0, symptoms: { status: "none" }, other: "", notes: "" } as const;
  const events = aggregateTimeline(patient, {
    symptoms: [{ ...observation, id: "z" }, observation, observation],
    baseline: { castType: "Fictional", castDate: "2026-12-26" },
    followUps: [{ id: "different", patientId: "DEMO-P104", startsAt: at, type: "Review", status: "Confirmed" }],
  });
  assert.equal(events.length, 3);
  for (const order of ["newest", "oldest"]) {
    const rows = filterTimeline(events, { ...timelineDefaults, order, start: "2026-12-26", end: "2026-12-26" }, false);
    assert.deepEqual(rows.map(({ event }) => event.reference), ["same", "z", "cast-application"]);
    assert.ok(rows.every(({ day }) => day === "2026-12-26"));
  }
  assert.deepEqual(filterTimeline(events, { ...timelineDefaults, category: "symptoms", query: "  PATIENT DIARY " }, false)
    .map(({ event }) => event.id), [`${patient}:symptom:same`, `${patient}:symptom:z`]);
  assert.deepEqual(filterTimeline(events, { ...timelineDefaults, end: "2026-12-25" }, false), []);
  const undated = aggregateTimeline(patient, { baseline: { castType: "Fictional" }, symptoms: [observation] });
  assert.equal(filterTimeline(undated, timelineDefaults, false).at(-1)?.day, "");
  assert.equal(filterTimeline(undated, { ...timelineDefaults, start: "2026-12-01" }, false).length, 1);
  const dated = aggregateTimeline(patient, { symptoms: [observation, { ...observation, id: "previous", observedAt: "2026-12-25T18:00:00Z" }] });
  assert.equal(filterTimeline(dated, timelineDefaults, false)[0]?.event.reference, "same");
  assert.equal(filterTimeline(dated, { ...timelineDefaults, order: "oldest" }, false)[0]?.event.reference, "previous");
});

test("timeline projects finalized notes, amendments, treatment history and exact cast events without copying narratives", () => {
  const workspace = createClinicalDashboard(doctor, { now: () => now });
  const { care } = workspace;
  const baseline = workspace.timeline(patient)!.events;
  care.submitNote(patient, "note", { type: "create", content: note });
  const draft = care.notes(patient)!.rows[0]!;
  assert.deepEqual(workspace.timeline(patient)?.events, baseline);
  care.submitNote(patient, "finalize", { type: "finalize", id: draft.id, version: 1, confirmed: true });
  const finalized = workspace.timeline(patient)?.events.find(event => event.source === "note");
  assert.equal(finalized?.title, note.title);
  assert.equal(finalized?.recordedAt, at);
  care.submitNote(patient, "amendment", { type: "amend", id: draft.id, reason: "Private reason", content: "Private amendment text" });
  care.saveTreatment(patient, "v1", plan, "Private revision reason", null, true);
  const prior = care.treatment(patient)!.history[0]!.id;
  care.saveTreatment(patient, "v2", plan, "Fictional revision", prior, true);
  const beforeCast = care.treatment(patient)?.history;
  care.documentCast(patient, "cast", { type: "Cast reviewed", eventAt: at, details: "Private cast narrative", observations: "" });
  const events = workspace.timeline(patient)!.events;
  assert.deepEqual(events.find(event => event.source === "note"), finalized);
  assert.deepEqual(care.treatment(patient)?.history, beforeCast);
  assert.deepEqual(events.filter(event => event.scope === "Clinician session").map(event => event.source),
    ["note", "amendment", "treatment-revision", "treatment-revision", "cast-event"]);
  assert.equal(events.find(event => event.source === "cast-event")?.title, "Cast reviewed");
  assert.ok(events.filter(event => event.scope === "Clinician session").every(event => event.actorId === doctor.actor.id));
  assert.doesNotMatch(JSON.stringify(events), /Internal fictional narrative|Private |Editable demo label|Draft updated|Note finalized/);
  assert.deepEqual(workspace.timeline(patient)?.events.map(event => event.id), events.map(event => event.id));
  assert.equal(new Set(events.map(event => event.id)).size, events.length);
  const view = workspace.patientView(patient);
  assert.equal(view?.reviewerId, doctor.actor.id);
  assert.equal(view?.treatment?.castType, "Short arm cast");
  assert.doesNotMatch(JSON.stringify(view), /Fictional timeline example|Private |Editable demo label|DEMO-A01|demo-cast-001/);
  assert.ok(view?.records?.length && view.symptoms?.length);
  assert.equal(view?.device?.latest?.fsr.length, 1);
  assert.equal(view?.device?.history.length, 4);
  assert.ok(view?.device?.previous);
  assert.equal(workspace.patientView("DEMO-P104")?.device?.connectivity, "Offline");
  assert.equal(workspace.patientView("DEMO-P104")?.device?.latest, null);
  assert.deepEqual(workspace.patientView("DEMO-P104")?.records, []);
});

test("Patient View surface admits only explicit resource reads and timeline is clinician-only", () => {
  const links = [{ doctorId: doctor.actor.id, patientId: patient, status: "active" }] as const;
  const read = ["patient-view.read", "medical.read", "telemetry.read", "treatment.read", "records.read", "diary.read", "followup.read"] as const;
  const denied = ["timeline.read", "notes.read", "alerts.read", "notes.create", "notes.draft", "notes.finalize", "notes.amend",
    "treatment.manage", "records.manage", "diary.manage", "observations.create", "cast-events.create", "alerts.acknowledge", "followup.manage"] as const;
  for (const permission of read) {
    assert.equal(authorize(doctor, { permission, patientId: patient, surface: "patient-view" }, links, now.getTime()), "allowed");
  }
  for (const permission of denied) {
    assert.equal(authorize(doctor, { permission, patientId: patient, surface: "patient-view" }, links, now.getTime()), "denied");
  }
  assert.equal(authorize(doctor, { permission: "timeline.read", patientId: patient, surface: "clinical" }, links, now.getTime()), "allowed");
  for (const actor of [{ ...doctor.actor, verification: "pending", role: "doctor" },
    { id: patient, patientId: patient, role: "patient", status: "active" }, { id: "admin", role: "admin", status: "active" }] as const) {
    const workspace = createClinicalDashboard({ ...doctor, actor }, { now: () => now });
    assert.equal(workspace.timeline(patient), null);
    assert.equal(workspace.patientView(patient), null);
  }
});

test("expiry, replacement and disposal prevent session timeline data from leaking", () => {
  let current = true;
  let clock = now;
  const workspace = createClinicalDashboard(doctor, { now: () => clock, isCurrent: () => current });
  workspace.care.saveTreatment(patient, "revision", plan, "Fictional reason", null, true);
  assert.ok(workspace.timeline(patient)?.events.some(event => event.source === "treatment-revision"));
  const replacement = createClinicalDashboard({ ...doctor }, { now: () => now });
  assert.ok(replacement.timeline(patient)?.events.every(event => event.scope === "Shared fictional baseline"));
  current = false;
  assert.equal(workspace.timeline(patient), null);
  assert.equal(workspace.patientView(patient), null);
  workspace.dispose();
  current = true;
  assert.ok(workspace.timeline(patient)?.events.every(event => event.scope === "Shared fictional baseline"));
  clock = new Date(doctor.expiresAt);
  assert.equal(workspace.timeline(patient), null);
  assert.equal(workspace.patientView(patient), null);
});
