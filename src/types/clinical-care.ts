import type { OrthopaedicTreatment } from "./medical-profile";

export const noteCategories = ["Initial assessment", "Follow-up consultation", "Clinical observation",
  "Cast assessment", "Treatment review", "General clinical note"] as const;
export const castTypes = ["Cast applied", "Cast reviewed", "Cast adjusted", "Cast replaced", "Cast removed"] as const;
export const treatmentStatuses = ["Not recorded", "Planned", "Active", "Paused", "Completed"] as const;

export interface NoteContent {
  title: string;
  category: typeof noteCategories[number];
  encounterAt: string;
  subjective: string;
  objective: string;
  assessment: string;
  plan: string;
  additional: string;
}

export interface ClinicalAmendment {
  id: string;
  authorId: string;
  recordedAt: string;
  reason: string;
  content: string;
}

export interface ClinicalNote {
  id: string;
  patientId: string;
  authorId: string;
  status: "Draft" | "Finalized";
  version: number;
  content: NoteContent;
  createdAt: string;
  updatedAt: string;
  finalizedAt: string | null;
  draftHistory: readonly { version: number; savedAt: string; content: NoteContent }[];
  amendments: readonly ClinicalAmendment[];
}

export type TreatmentPlan = Pick<OrthopaedicTreatment, "fractureType" | "side" | "bodyPart" | "castType" | "castDate" |
  "doctor" | "followUp"> & {
  status: typeof treatmentStatuses[number];
  estimatedRemoval: string;
  plan: string;
  instructions: string;
};

export interface TreatmentRevision {
  id: string;
  patientId: string;
  authorId: string;
  recordedAt: string;
  reason: string;
  content: TreatmentPlan;
}

export interface CastEventContent {
  type: typeof castTypes[number];
  eventAt: string;
  details: string;
  observations: string;
}

export interface CastEvent extends CastEventContent {
  id: string;
  patientId: string;
  authorId: string;
  recordedAt: string;
}

export type ClinicalAuditAction = "Clinical note created" | "Draft updated" | "Draft discarded" | "Note finalized" |
  "Amendment added" | "Treatment plan created" | "Treatment plan revised" | "Cast event documented";

export interface ClinicalAuditEvent {
  id: string;
  patientId: string;
  authorId: string;
  resourceId: string;
  recordedAt: string;
  action: ClinicalAuditAction;
}
