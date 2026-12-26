import { clinicalTreatment } from "../data/mock/clinical-dashboard.ts";
import { castTypes, noteCategories, treatmentStatuses } from "../types/clinical-care.ts";
import type { CastEvent, CastEventContent, ClinicalAuditAction, ClinicalAuditEvent, ClinicalNote, NoteContent,
  TreatmentPlan, TreatmentRevision } from "../types/clinical-care.ts";
import type { PatientPermission } from "../types/portal-access.ts";

type AuthorizeCare = (patient: string, action: PatientPermission) => string | null;
type NoteAction =
  | { type: "create"; content: NoteContent }
  | { type: "edit"; id: string; version: number; content: NoteContent }
  | { type: "finalize" | "discard"; id: string; version: number; confirmed: boolean }
  | { type: "amend"; id: string; reason: string; content: string };
const notePermissions = {
  create: "notes.create", edit: "notes.draft", discard: "notes.draft", finalize: "notes.finalize", amend: "notes.amend",
} as const;

const missingAccess = "Clinical information unavailable.";

function text(input: string, label: string, max: number, required = false) {
  if (typeof input !== "string") throw new Error(`Enter ${label.toLowerCase()}.`);
  const value = input.trim();
  if (required && !value) throw new Error(`Enter ${label.toLowerCase()}.`);
  if (value.length > max) throw new Error(`${label} must be ${max} characters or fewer.`);
  return value;
}

function member<T extends string>(value: T, options: readonly T[], label: string) {
  if (!options.includes(value)) throw new Error(`Choose a valid ${label}.`);
  return value;
}

function recordedTime(value: string, now: Date) {
  const time = new Date(value);
  if (!Number.isFinite(time.getTime()) || time.toISOString() !== value || time > now || value.startsWith("0000")) {
    throw new Error("Enter a valid date and time at or before now.");
  }
  return value;
}

function calendarDate(value: string, label: string) {
  if (!value) return "";
  const time = new Date(value);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith("0000") || !Number.isFinite(time.getTime()) ||
    time.toISOString().slice(0, 10) !== value) throw new Error(`Enter a valid ${label}.`);
  return value;
}

function noteContent(input: NoteContent, now: Date): NoteContent {
  return {
    title: text(input.title, "Note title", 120, true), category: member(input.category, noteCategories, "note category"),
    encounterAt: recordedTime(input.encounterAt, now), subjective: text(input.subjective, "Subjective observations", 2000),
    objective: text(input.objective, "Objective observations", 2000), assessment: text(input.assessment, "Assessment", 2000),
    plan: text(input.plan, "Documented care plan", 2000), additional: text(input.additional, "Additional notes", 2000),
  };
}

function baseline(patientId: string): TreatmentPlan | null {
  const available = clinicalTreatment(patientId);
  if (!available) return null;
  // Project only treatment fields. Device ownership stays in the clinical telemetry service.
  const row: Partial<TreatmentPlan> = available;
  return { fractureType: row.fractureType ?? "", side: row.side ?? "", bodyPart: row.bodyPart ?? "",
    castType: row.castType ?? "", castDate: row.castDate ?? "", doctor: row.doctor ?? "",
    followUp: row.followUp ?? "", estimatedRemoval: "", status: "Not recorded", plan: "", instructions: "" };
}

function treatmentContent(input: TreatmentPlan): TreatmentPlan {
  const castDate = calendarDate(input.castDate, "cast application date");
  const estimatedRemoval = calendarDate(input.estimatedRemoval, "estimated removal date");
  if (castDate && estimatedRemoval && estimatedRemoval < castDate) throw new Error("Estimated removal must be on or after cast application.");
  return {
    fractureType: text(input.fractureType ?? "", "Fracture type", 120),
    side: text(input.side, "Laterality", 60), bodyPart: text(input.bodyPart, "Affected body location", 120),
    castType: text(input.castType, "Cast type", 120), castDate, doctor: text(input.doctor, "Treating clinician", 120),
    status: member(input.status, treatmentStatuses, "treatment status"),
    plan: text(input.plan, "Recorded treatment plan", 2000),
    instructions: text(input.instructions, "Documented care instructions", 2000),
    followUp: calendarDate(input.followUp, "planned review date"), estimatedRemoval,
  };
}

export function createClinicalCare(authorize: AuthorizeCare, active: () => boolean, now: () => Date) {
  const notes = new Map<string, ClinicalNote>();
  const revisions: TreatmentRevision[] = [];
  const castEvents: CastEvent[] = [];
  const audit: ClinicalAuditEvent[] = [];
  const submissions = new Set<string>();
  let serial = 0;
  function clear() {
    notes.clear(); revisions.length = 0; castEvents.length = 0; audit.length = 0; submissions.clear();
  }
  function actor(patientId: string, permission: PatientPermission) {
    if (!active()) { clear(); return null; }
    return authorize(patientId, permission);
  }
  function record(patientId: string, authorId: string, resourceId: string, action: ClinicalAuditAction, recordedAt: string) {
    audit.unshift({ id: `audit-${++serial}`, patientId, authorId, resourceId, action, recordedAt });
  }
  function submit(patientId: string, permission: PatientPermission, key: string, change: (authorId: string, clock: Date) => void) {
    const authorId = actor(patientId, permission);
    if (!authorId) throw new Error(missingAccess);
    const token = text(key, "Submission identifier", 100, true);
    const scope = JSON.stringify([authorId, patientId, permission, token]);
    if (submissions.has(scope)) return;
    change(authorId, now());
    submissions.add(scope);
  }
  const own = <T extends { patientId: string }>(rows: readonly T[], id: string) => rows.filter(row => row.patientId === id);

  return {
    clear,
    can: (id: string, permission: PatientPermission) => actor(id, permission) !== null,
    notes(id: string) {
      const authorId = actor(id, "notes.read");
      if (!authorId) return null;
      const rows = own([...notes.values()], id).filter(note => note.status === "Finalized" || note.authorId === authorId);
      const actions = own(audit, id).filter(event => !event.action.startsWith("Treatment") &&
        event.action !== "Cast event documented" && (event.authorId === authorId || rows.some(note => note.id === event.resourceId)));
      return structuredClone({ authorId, rows: rows.reverse().map(note => note.authorId === authorId ? note :
        { ...note, draftHistory: [] }), audit: actions });
    },
    treatment(id: string) {
      const authorId = actor(id, "treatment.read");
      if (!authorId) return null;
      const history = own(revisions, id);
      return structuredClone({ authorId, baseline: baseline(id), history, events: own(castEvents, id),
        audit: own(audit, id).filter(event => event.action.startsWith("Treatment") || event.action === "Cast event documented") });
    },
    submitNote(patientId: string, key: string, input: NoteAction) {
      submit(patientId, notePermissions[input.type], key, (authorId, clock) => {
        const at = clock.toISOString();
        if (input.type === "create") {
          const content = noteContent(input.content, clock);
          const id = `note-${++serial}`;
          notes.set(id, { id, patientId, authorId, content, version: 1, status: "Draft",
            createdAt: at, updatedAt: at, finalizedAt: null, draftHistory: [], amendments: [] });
          record(patientId, authorId, id, "Clinical note created", at);
          return;
        }
        const note = notes.get(input.id);
        if (!note || note.patientId !== patientId || note.authorId !== authorId) throw new Error(missingAccess);
        if (input.type === "amend") {
          if (note.status !== "Finalized") throw new Error("Finalize this note before adding an amendment.");
          const reason = text(input.reason, "Amendment reason", 240, true);
          const content = text(input.content, "Amendment text", 2000, true);
          notes.set(note.id, { ...note, amendments: [...note.amendments, { id: `amendment-${++serial}`,
            authorId, recordedAt: at, reason, content }] });
          record(patientId, authorId, note.id, "Amendment added", at);
          return;
        }
        if (note.status !== "Draft" || note.version !== input.version) throw new Error("This draft has changed. Reopen it and try again.");
        if (input.type === "edit") {
          notes.set(note.id, { ...note, content: noteContent(input.content, clock), version: note.version + 1, updatedAt: at,
            draftHistory: [...note.draftHistory, { version: note.version, savedAt: note.updatedAt, content: note.content }] });
          record(patientId, authorId, note.id, "Draft updated", at);
          return;
        }
        if (input.confirmed !== true) throw new Error("Confirm this change to continue.");
        const { subjective, objective, assessment, plan, additional } = note.content;
        if (input.type === "finalize" && ![subjective, objective, assessment, plan, additional].some(Boolean)) {
          throw new Error("Document at least one note field before finalizing.");
        }
        if (input.type === "discard") notes.delete(note.id);
        else notes.set(note.id, { ...note, status: "Finalized", version: note.version + 1, finalizedAt: at });
        record(patientId, authorId, note.id, input.type === "discard" ? "Draft discarded" : "Note finalized", at);
      });
    },
    saveTreatment(patientId: string, key: string, input: TreatmentPlan, reason: string, prior: string | null, confirmed: boolean) {
      submit(patientId, "treatment.manage", key, (authorId, clock) => {
        if (confirmed !== true) throw new Error("Confirm the treatment revision to continue.");
        const previous = revisions.find(row => row.patientId === patientId);
        if ((previous?.id ?? null) !== prior) throw new Error("The treatment plan has changed. Reopen it and try again.");
        const content = treatmentContent(input);
        const revision = { id: `revision-${++serial}`, patientId, authorId, recordedAt: clock.toISOString(),
          reason: text(reason, "Revision reason", 240, true), content };
        if (!content.castType && !content.bodyPart && !content.plan && !content.instructions && content.status === "Not recorded") {
          throw new Error("Record a body location, cast type, treatment status, plan or instructions.");
        }
        revisions.unshift(revision);
        record(patientId, authorId, revision.id,
          previous || baseline(patientId) ? "Treatment plan revised" : "Treatment plan created", revision.recordedAt);
      });
    },
    documentCast(patientId: string, key: string, input: CastEventContent) {
      submit(patientId, "cast-events.create", key, (authorId, clock) => {
        const event = { id: `cast-${++serial}`, patientId, authorId, recordedAt: clock.toISOString(),
          type: member(input.type, castTypes, "cast event type"), eventAt: recordedTime(input.eventAt, clock),
          details: text(input.details, "Cast details", 500, true), observations: text(input.observations, "Observations", 1000) };
        castEvents.unshift(event);
        record(patientId, authorId, event.id, "Cast event documented", event.recordedAt);
      });
    },
  };
}
