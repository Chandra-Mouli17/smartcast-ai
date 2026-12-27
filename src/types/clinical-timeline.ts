export const timelineCategories = {
  notes: "Clinical notes",
  treatment: "Treatment",
  cast: "Cast events",
  symptoms: "Symptoms",
  records: "Medical records",
  alerts: "Alerts",
  followups: "Follow-ups",
} as const;

export type TimelineCategory = keyof typeof timelineCategories;
export type TimelineDate = { value: string; precision: "instant" | "date" };
export type TimelineSource = "note" | "amendment" | "treatment-revision" | "cast-event" | "symptom" |
  "medical-record" | "treatment-baseline" | "alert" | "follow-up";
export type TimelineOrigin = "Clinician-authored" | "Patient-reported" | "Clinician-issued" |
  "Device-generated" | "Shared fictional baseline";

export interface TimelineEvent {
  id: string;
  patientId: string;
  category: TimelineCategory;
  title: string;
  summary: string;
  occurrence: TimelineDate | null;
  recordedAt: string | null;
  source: TimelineSource;
  reference: string;
  origin: TimelineOrigin;
  scope: "Clinician session" | "Shared fictional baseline";
  actorId?: string;
  alertId?: string;
  appointmentId?: string;
}
