import assert from "node:assert/strict";
import test from "node:test";
import { createClinicalCare } from "../src/services/clinical-care.ts";
import { createClinicalDashboard } from "../src/services/clinical-dashboard.ts";
import { authorize } from "../src/services/portal-access.ts";
import type { NoteContent, TreatmentPlan } from "../src/types/clinical-care.ts";
import type { PortalActor, PortalSession } from "../src/types/portal-access.ts";

const first = "DEMO-P001";
const second = "DEMO-P104";
const start = new Date("2026-12-26T06:30:00Z");
const actor = { id: "DEMO-D001", status: "active", role: "doctor", verification: "verified" } as const;
const session = { actor, expiresAt: start.getTime() + 600_000 };
const note: NoteContent = { title: "Fictional encounter", category: "Clinical observation", encounterAt: start.toISOString(),
  subjective: "Example observation", objective: "", assessment: "", plan: "", additional: "" };
const plan: TreatmentPlan = { bodyPart: "Wrist", side: "Left", castType: "Fictional cast", doctor: "",
  castDate: "2026-12-19", followUp: "", estimatedRemoval: "", status: "Active", plan: "Fictional plan", instructions: "" };
const create = { type: "create", content: note } as const;

test("note creation validates dates and lengths and deduplicates submission tokens", () => {
  const { care } = createClinicalDashboard(session, { now: () => start });
  for (const content of [{ ...note, title: "" }, { ...note, subjective: "x".repeat(2001) },
    { ...note, encounterAt: "2026-02-30T06:30:00.000Z" }, { ...note, encounterAt: "2026-12-27T06:30:00.000Z" }]) {
    assert.throws(() => care.submitNote(first, "create", { ...create, content }));
  }
  care.submitNote(first, "create", create);
  care.submitNote(first, "create", create);
  const snapshot = care.notes(first)!;
  assert.equal(snapshot.rows.length, 1);
  assert.equal(snapshot.rows[0]?.authorId, actor.id);
  assert.equal(snapshot.rows[0]?.createdAt, start.toISOString());
  assert.deepEqual(snapshot.audit.map(event => event.action), ["Clinical note created"]);
  assert.doesNotMatch(JSON.stringify(snapshot.audit), /Fictional encounter|Example observation/);
});

test("authorship and patient association prevent other clinicians from changing drafts", () => {
  let author = "author-a";
  const care = createClinicalCare(() => author, () => true, () => start);
  care.submitNote(first, "create", create);
  const draft = care.notes(first)!.rows[0]!;
  author = "author-b";
  assert.deepEqual(care.notes(first)?.rows, []);
  assert.throws(() => care.submitNote(first, "edit", { type: "edit", id: draft.id, version: 1, content: note }), /unavailable/);
  author = "author-a";
  assert.throws(() => care.submitNote(second, "discard", { type: "discard", id: draft.id, version: 1, confirmed: true }), /unavailable/);
  assert.throws(() => care.submitNote(first, "discard", { type: "discard", id: draft.id, version: 1, confirmed: false }), /Confirm/);
  care.submitNote(first, "discard", { type: "discard", id: draft.id, version: 1, confirmed: true });
  assert.deepEqual(care.notes(first)?.rows, []);
  assert.equal(care.notes(first)?.audit[0]?.action, "Draft discarded");
});

test("draft edits are versioned, finalization freezes content, and amendments retain the original", () => {
  let clock = start;
  const { care } = createClinicalDashboard(session, { now: () => clock });
  care.submitNote(first, "create", create);
  const { id } = care.notes(first)!.rows[0]!;
  clock = new Date(start.getTime() + 1000);
  care.submitNote(first, "edit", { type: "edit", id, version: 1, content: { ...note, title: "Updated draft" } });
  assert.throws(() => care.submitNote(first, "stale", { type: "edit", id, version: 1, content: note }), /changed/);
  assert.throws(() => care.submitNote(first, "final", { type: "finalize", id, version: 2, confirmed: false }), /Confirm/);
  clock = new Date(start.getTime() + 2000);
  care.submitNote(first, "final", { type: "finalize", id, version: 2, confirmed: true });
  assert.throws(() => care.submitNote(first, "edit-final", { type: "edit", id, version: 3, content: note }), /changed/);
  assert.throws(() => care.submitNote(first, "delete-final", { type: "discard", id, version: 3, confirmed: true }), /changed/);
  assert.throws(() => care.submitNote(first, "amend", { type: "amend", id, reason: "", content: "Extra" }), /reason/);
  care.submitNote(first, "amend", { type: "amend", id, reason: "Clarify record", content: "Supplemental fictional detail" });
  const snapshot = care.notes(first)!;
  assert.equal(snapshot.rows[0]?.content.title, "Updated draft");
  assert.equal(snapshot.rows[0]?.updatedAt, new Date(start.getTime() + 1000).toISOString());
  assert.equal(snapshot.rows[0]?.finalizedAt, clock.toISOString());
  assert.deepEqual(snapshot.rows[0]?.draftHistory, [{ version: 1, savedAt: start.toISOString(), content: note }]);
  assert.equal(snapshot.rows[0]?.amendments[0]?.authorId, actor.id);
  assert.equal(snapshot.rows[0]?.amendments[0]?.reason, "Clarify record");
  assert.deepEqual(snapshot.audit.map(event => event.action), ["Amendment added", "Note finalized", "Draft updated", "Clinical note created"]);
});

test("treatment versions require reason and confirmation, preserve baseline, and reject stale or invalid revisions", () => {
  const { care } = createClinicalDashboard(session, { now: () => start });
  assert.throws(() => care.saveTreatment(first, "one", plan, "Recorded revision", null, false), /Confirm/);
  assert.throws(() => care.saveTreatment(first, "one", plan, "", null, true), /reason/);
  assert.throws(() => care.saveTreatment(first, "one", { ...plan, estimatedRemoval: "2026-12-01" }, "Reason", null, true), /removal/);
  care.saveTreatment(first, "one", plan, "Recorded revision", null, true);
  const previous = care.treatment(first)!.history[0]!;
  assert.equal(previous.content.estimatedRemoval, "");
  assert.equal(previous.authorId, actor.id);
  assert.throws(() => care.saveTreatment(first, "two", plan, "Reason", null, true), /changed/);
  care.saveTreatment(first, "two", { ...plan, plan: "Second version" }, "Recorded change", previous.id, true);
  assert.deepEqual(care.treatment(first)?.history.map(revision => revision.content.plan), ["Second version", "Fictional plan"]);
  assert.equal(care.treatment(first)?.baseline?.castType, "Short arm cast");
  assert.deepEqual(care.treatment(second)?.history, []);
});

test("cast events validate documentation and do not infer a change to treatment", () => {
  const { care } = createClinicalDashboard(session, { now: () => start });
  const event = { type: "Cast removed", eventAt: start.toISOString(), details: "Fictional cast detail", observations: "" } as const;
  assert.throws(() => care.documentCast(first, "cast", { ...event, details: "" }), /details/);
  assert.throws(() => care.documentCast(first, "cast", { ...event, eventAt: "2028-01-01T00:00:00.000Z" }), /now/);
  care.documentCast(first, "cast", event);
  assert.equal(care.treatment(first)?.events[0]?.authorId, actor.id);
  assert.equal(care.treatment(first)?.events[0]?.eventAt, start.toISOString());
  assert.equal(care.treatment(first)?.audit[0]?.action, "Cast event documented");
  assert.deepEqual(care.treatment(first)?.history, []);
});

test("clinical mutations reject patients, admins, suspended and pending doctors, and invalid relationships", () => {
  const blocked = [
    { ...actor, verification: "pending" }, { ...actor, verification: "suspended", status: "suspended" },
    { id: first, status: "active", role: "patient", patientId: first }, { id: "admin", status: "active", role: "admin" },
  ] as const satisfies readonly PortalActor[];
  for (const identity of blocked) {
    const { care } = createClinicalDashboard({ ...session, actor: identity }, { now: () => start });
    assert.equal(care.treatment(first), null);
    assert.throws(() => care.submitNote(first, "note", create), /unavailable/);
    assert.throws(() => care.saveTreatment(first, "plan", plan, "Reason", null, true), /unavailable/);
    assert.throws(() => care.documentCast(first, "cast", { type: "Cast reviewed", eventAt: start.toISOString(),
      details: "Fictional detail", observations: "" }), /unavailable/);
  }
  const { care } = createClinicalDashboard(session, { now: () => start });
  for (const id of ["DEMO-P101", "DEMO-P102", "DEMO-P103", "unknown"]) {
    assert.equal(care.notes(id), null);
    assert.throws(() => care.submitNote(id, "note", create), /unavailable/);
  }
  const relationships = [{ doctorId: actor.id, patientId: first, status: "active" }] as const;
  for (const permission of ["notes.read", "notes.finalize", "treatment.manage", "cast-events.create"] as const) {
    assert.equal(authorize(session, { permission, patientId: first, surface: "patient-view" }, relationships, start.getTime()), "denied");
  }
});

test("expiry, disposal and a new clinician scope clear notes, revisions and audit events", () => {
  let clock = start;
  let active = true;
  const workspace = createClinicalDashboard(session, { now: () => clock, isCurrent: () => active });
  workspace.care.submitNote(first, "create", create);
  workspace.care.saveTreatment(first, "version", plan, "Reason", null, true);
  const newSession: PortalSession = { ...session };
  const separate = createClinicalDashboard(newSession, { now: () => start });
  assert.deepEqual(separate.care.notes(first)?.rows, []);
  assert.deepEqual(separate.care.treatment(first)?.history, []);
  assert.deepEqual(separate.care.treatment(first)?.audit, []);
  clock = new Date(session.expiresAt);
  assert.throws(() => workspace.care.submitNote(first, "expired", create), /unavailable/);
  clock = start;
  assert.deepEqual(workspace.care.notes(first)?.rows, []);
  assert.deepEqual(workspace.care.treatment(first)?.history, []);
  workspace.care.submitNote(first, "next", create);
  active = false;
  assert.equal(workspace.care.notes(first), null);
  active = true;
  assert.deepEqual(workspace.care.notes(first)?.audit, []);
  workspace.care.submitNote(first, "disposal", create);
  workspace.dispose();
  assert.deepEqual(workspace.care.notes(first)?.rows, []);
});
