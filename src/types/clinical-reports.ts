import type { PatientPermission } from "./portal-access";

export const reportSections = {
  patient: { label: "Patient information", permission: "medical.read" },
  treatment: { label: "Fracture, cast and treatment", permission: "treatment.read" },
  sensors: { label: "Sensor monitoring", permission: "telemetry.read" },
  symptoms: { label: "Symptom diary", permission: "diary.read" },
  notes: { label: "Finalized clinical notes", permission: "notes.read" },
  alerts: { label: "Clinical alerts", permission: "alerts.read" },
  appointments: { label: "Appointments and follow-ups", permission: "followup.read" },
} as const satisfies Record<string, { label: string; permission: PatientPermission }>;

export type Section = keyof typeof reportSections;
export const reportTypes = {
  recovery: "Comprehensive Patient Recovery Report",
  sensors: "Sensor Monitoring Report",
  symptoms: "Symptom and Pain History Report",
  treatment: "Cast and Treatment Report",
  alerts: "Clinical Alert History Report",
  appointments: "Appointment and Follow-up Report",
} as const;
export type ReportType = keyof typeof reportTypes;
export const sectionKeys = Object.keys(reportSections) as Section[];
export function applicable(type: ReportType): Section[] {
  return type === "recovery" ? sectionKeys : [type];
}

export type ReportRequest = {
  patientId: string;
  type: ReportType;
  from: string;
  through: string;
  sections: Section[];
};
export type Cell = string | number | null;
export type ReportTable = {
  title: string;
  columns: string[];
  rows: Cell[][];
  csv?: boolean;
  // Keep original entries and system labels distinguishable even when their text matches.
  historyStatusRows?: number[];
  symptomNames?: (readonly (string | { original: string })[] | null)[];
  treatmentBaseline?: boolean;
};
export type ReportSeries = { label: string; points: { at: string; value: number | null }[] };
export type ReportBlock = { section: Section; tables: ReportTable[]; series?: ReportSeries[]; description?: string };
export type Report = ReportRequest & {
  id: string;
  generatedAt: string;
  clinician: string;
  blocks: ReportBlock[];
};
export const disclaimer = "Confidential fictional demonstration. Simulated data only. No validated medical assessment.";
