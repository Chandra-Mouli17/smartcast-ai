import { samplePatientReference } from "../data/mock/accounts.ts";
import { medicalDocuments } from "../data/mock/medical-documents.ts";
import { sampleDiary } from "../data/mock/symptom-diary.ts";
import type { AnalyticsDevice, AnalyticsSensor } from "../types/doctor-analytics.ts";
import type { DocumentCategory } from "../types/medical-document.ts";
import type { PatientPermission } from "../types/portal-access.ts";
import type { DiaryPeriod, SymptomEntry, Symptom } from "../types/symptom-diary.ts";
import { analyzeTelemetryWindow } from "./doctor-analytics.ts";
import { searchDocuments } from "./medical-records.ts";
import { diaryEntries } from "./symptom-diary.ts";

type ReviewPatient = { patientId: string; name: string };
type ReviewResult<T> = { status: "denied" } | { status: "ready"; patient: ReviewPatient; rows: readonly T[] };
export type ReviewSensor = Extract<AnalyticsSensor, "temperature" | "humidity" | "fsr" | "acceleration">;
export const reviewSensors = ["temperature", "humidity", "fsr", "acceleration"] as const satisfies readonly ReviewSensor[];

export function createClinicalReview(patient: (id: string, permission: PatientPermission) => ReviewPatient | undefined, anchor: Date) {
  function read<T>(id: string, permission: PatientPermission, fixture: () => readonly T[]): ReviewResult<T> {
    const subject = patient(id, permission);
    return subject ? { status: "ready", patient: subject, rows: id === samplePatientReference ? fixture() : [] }
      : { status: "denied" };
  }
  const records = (id: string) => read(id, "records.read", () => structuredClone(medicalDocuments));
  return {
    canReviewRecords: (id: string) => !!patient(id, "records.read"),
    canReviewSymptoms: (id: string) => !!patient(id, "diary.read"),
    records,
    symptoms: (id: string) => read(id, "diary.read", () => sampleDiary(anchor)),
    document(id: string, documentId: string) {
      const result = records(id);
      return result.status === "ready" ? result.rows.find(record => record.id === documentId) ?? null : null;
    },
  };
}

export function reviewRecords(records: Parameters<typeof searchDocuments>[0], query: string, category: DocumentCategory | "all",
  start: string, end: string) {
  return searchDocuments(records, query, category).filter(record =>
    (!start || (!!record.documentDate && record.documentDate >= start))
    && (!end || (!!record.documentDate && record.documentDate <= end)));
}

export type SymptomFilter = "all" | "none" | "unrecorded" | Symptom;
export function reviewSymptoms(entries: readonly SymptomEntry[], period: DiaryPeriod, now: Date, filter: SymptomFilter) {
  return diaryEntries(entries, period, now).filter(({ symptoms }) => filter === "all" || symptoms.status === filter
    || (symptoms.status === "reported" && symptoms.selected.includes(filter as Symptom)));
}

export function comparisonWindow(entries: readonly SymptomEntry[], period: DiaryPeriod, now: Date) {
  const end = now.getTime();
  const start = period === "all" ? Math.min(end - 60_000, ...entries.map(entry => Date.parse(entry.observedAt)))
    : end - Number(period) * 86_400_000;
  return { start, end };
}

export function compareSymptoms(device: AnalyticsDevice, entries: readonly SymptomEntry[], sensor: ReviewSensor,
  window: { start: number; end: number }) {
  const observations = entries.filter(entry => {
    const at = Date.parse(entry.observedAt);
    return at >= window.start && at <= window.end;
  });
  const result = analyzeTelemetryWindow(device, { sensor, series: sensor === "acceleration" ? "magnitude" : "value" }, window.start, window.end);
  const valid = result.rows.filter(row => row.cells[0]?.state === "valid");
  const first = valid[0]?.time ?? Infinity;
  const last = valid.at(-1)?.time ?? -Infinity;
  const overlaps = observations.some(entry => Date.parse(entry.observedAt) >= first && Date.parse(entry.observedAt) <= last);
  return { result, observations, overlaps };
}
