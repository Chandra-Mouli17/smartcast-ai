import type { CastEvent, ClinicalNote, TreatmentRevision } from "../types/clinical-care.ts";
import type { DashboardAlert, FollowUp } from "../types/clinical-dashboard.ts";
import type { Appointment } from "../types/appointments.ts";
import type { ClinicalTreatment } from "../types/clinical-patient.ts";
import type { TimelineCategory, TimelineDate, TimelineEvent } from "../types/clinical-timeline.ts";
import type { MedicalDocument } from "../types/medical-document.ts";
import type { SymptomEntry } from "../types/symptom-diary.ts";
import { documentCategories } from "./medical-records.ts";
import { localInputTime } from "./symptom-diary.ts";
import { actionLabels } from "./clinical-alerts.ts";

interface TimelineSources {
  notes?: readonly ClinicalNote[];
  revisions?: readonly TreatmentRevision[];
  cast?: readonly CastEvent[];
  symptoms?: readonly SymptomEntry[];
  records?: readonly MedicalDocument[];
  baseline?: ClinicalTreatment | null;
  alerts?: readonly DashboardAlert[];
  followUps?: readonly FollowUp[];
  appointments?: readonly Appointment[];
}

const instant = (value: string): TimelineDate => ({ value, precision: "instant" });
const date = (value: string): TimelineDate | null => value ? { value, precision: "date" } : null;

/** The caller supplies only sources authorized for this patient. */
export function aggregateTimeline(patientId: string, sources: TimelineSources) {
  const events = new Map<string, TimelineEvent>();
  function add(event: Omit<TimelineEvent, "id" | "patientId" | "scope"> & { session?: boolean }) {
    const { session, ...detail } = event;
    const id = [patientId, detail.source, detail.reference].join(":");
    if (!events.has(id)) events.set(id, { ...detail, id, patientId,
      scope: session ? "Clinician session" : "Shared fictional baseline" });
  }
  for (const note of sources.notes ?? []) {
    if (note.patientId !== patientId || note.status !== "Finalized" || !note.finalizedAt) continue;
    add({ category: "notes", source: "note", reference: note.id, title: note.content.title,
      summary: `Finalized note · ${note.content.category}`, occurrence: instant(note.content.encounterAt),
      recordedAt: note.finalizedAt, origin: "Clinician-authored", actorId: note.authorId, session: true });
    for (const amendment of note.amendments) add({ category: "notes", source: "amendment", reference: amendment.id,
      title: "Clinical note amendment", summary: `Amendment to ${note.content.title}`, occurrence: instant(amendment.recordedAt),
      recordedAt: amendment.recordedAt, origin: "Clinician-authored", actorId: amendment.authorId, session: true });
  }
  for (const revision of sources.revisions ?? []) if (revision.patientId === patientId) {
    add({ category: "treatment", source: "treatment-revision", reference: revision.id, title: "Treatment plan version saved",
      summary: "A version was recorded in Treatment Management.", occurrence: instant(revision.recordedAt),
      recordedAt: revision.recordedAt, origin: "Clinician-authored", actorId: revision.authorId, session: true });
  }
  for (const event of sources.cast ?? []) if (event.patientId === patientId) {
    add({ category: "cast", source: "cast-event", reference: event.id, title: event.type,
      summary: "Documented cast event.", occurrence: instant(event.eventAt),
      recordedAt: event.recordedAt, origin: "Clinician-authored", actorId: event.authorId, session: true });
  }
  for (const symptom of sources.symptoms ?? []) add({ category: "symptoms", source: "symptom", reference: symptom.id,
    title: "Symptom observation", summary: "A patient diary observation is available.",
    occurrence: instant(symptom.observedAt), recordedAt: null, origin: "Patient-reported" });
  for (const record of sources.records ?? []) add({ category: "records", source: "medical-record", reference: record.id,
    title: record.title, summary: documentCategories[record.category],
    occurrence: date(record.documentDate), recordedAt: record.addedAt || null,
    origin: record.source === "Patient-added" ? "Patient-reported" : "Clinician-issued" });

  const baseline = sources.baseline;
  if (baseline) {
    if (baseline.injuryDate) add({ category: "treatment", source: "treatment-baseline", reference: "injury",
      title: "Injury date recorded", summary: "Date from the shared treatment record.",
      occurrence: date(baseline.injuryDate), recordedAt: null, origin: "Shared fictional baseline" });
    if (baseline.castType || baseline.castDate) add({ category: "cast", source: "treatment-baseline", reference: "cast-application",
      title: baseline.castDate ? "Cast application recorded" : "Cast documented", summary: baseline.castType ?? "Date from the shared treatment record.",
      occurrence: date(baseline.castDate ?? ""), recordedAt: null, origin: "Shared fictional baseline" });
    if (baseline.removal) add({ category: "cast", source: "treatment-baseline", reference: "cast-removal",
      title: "Cast removal recorded", summary: "Date from the shared treatment record.",
      occurrence: date(baseline.removal), recordedAt: null, origin: "Shared fictional baseline" });
  }
  for (const alert of sources.alerts ?? []) if (alert.patientId === patientId) {
    add({ category: "alerts", source: "alert", reference: alert.id, alertId: alert.id, title: alert.description,
      summary: "Existing simulated alert.", occurrence: instant(alert.observations[0]?.observedAt ?? alert.createdAt),
      recordedAt: alert.createdAt, origin: alert.source === "device-service" ? "Device-generated" :
        alert.source === "clinician" ? "Clinician-authored" : "Shared fictional baseline" });
    for (const action of alert.history ?? []) {
      if (action.patientId !== patientId || action.alertId !== alert.id) continue;
      add({ category: "alerts", source: "alert", reference: action.id, alertId: alert.id, title: actionLabels[action.step],
        summary: alert.description, occurrence: instant(action.at), recordedAt: action.at, origin: "Clinician-authored",
        actorId: action.actorId, session: action.id.startsWith(alert.id + "-action-") });
    }
  }
  for (const row of sources.appointments ?? []) {
    if (row.patientId !== patientId) continue;
    for (const change of row.history) {
      const title = change.status === "Confirmed" ? change.action === "reschedule" ||
        (change.action === "accept" && change.previous === "Rescheduling requested") ? "Appointment rescheduled" :
        change.action === "decline" ? "" : "Appointment confirmed" :
        ["Cancelled", "Completed", "Missed"].includes(change.status) ? "Appointment " + change.status.toLowerCase() : "";
      if (title) add({ category: "followups", source: "follow-up", reference: change.id, appointmentId: row.id,
        title, summary: row.type, occurrence: instant(change.at), recordedAt: change.at, origin: "Clinician-authored",
        actorId: change.actorId, session: true });
    }
  }
  for (const followUp of sources.followUps ?? []) {
    if (followUp.patientId !== patientId || !followUp.startsAt || followUp.status === "Cancelled") continue;
    add({ category: "followups", source: "follow-up", reference: followUp.id, appointmentId: followUp.id, title: followUp.type,
      summary: `Scheduled follow-up · ${followUp.status}`, occurrence: instant(followUp.startsAt),
      recordedAt: null, origin: "Shared fictional baseline" });
  }
  if (baseline?.followUp) add({ category: "followups", source: "treatment-baseline", reference: "planned-review",
    title: "Review date in treatment record", summary: "Planned review date recorded with the fictional baseline.",
    occurrence: date(baseline.followUp), recordedAt: null, origin: "Shared fictional baseline" });
  return [...events.values()];
}

export const timelineDefaults = { query: "", category: "all" as TimelineCategory | "all", start: "", end: "", order: "newest" };

export function timelineDay(event: TimelineEvent, local = true) {
  const { occurrence } = event;
  if (!occurrence) return "";
  return occurrence.precision === "instant" && local ? localInputTime(new Date(occurrence.value)).slice(0, 10) :
    occurrence.value.slice(0, 10);
}

export function filterTimeline(events: readonly TimelineEvent[], filters: typeof timelineDefaults, local = true) {
  const term = filters.query.trim().toLowerCase();
  const direction = filters.order === "oldest" ? 1 : -1;
  return events.map(event => ({ event, day: timelineDay(event, local) })).filter(({ event, day }) =>
    (filters.category === "all" || event.category === filters.category) &&
    (!filters.start || (!!day && day >= filters.start)) && (!filters.end || (!!day && day <= filters.end)) &&
    [event.title, event.summary, event.origin, event.actorId ?? ""].some(value => value.toLowerCase().includes(term)))
    .sort((a, b) => (Number(!a.day) - Number(!b.day)) || direction * a.day.localeCompare(b.day) ||
      // A date without a time follows known times on that date in either order.
      Number(a.event.occurrence?.precision === "date") - Number(b.event.occurrence?.precision === "date") ||
      direction * (a.event.occurrence?.value ?? "").localeCompare(b.event.occurrence?.value ?? "") ||
      a.event.id.localeCompare(b.event.id));
}
