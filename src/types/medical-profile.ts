export type Source = "Patient-reported" | "Clinician-recorded";
export type BloodGroup = "A+" | "A-" | "B+" | "B-" | "AB+" | "AB-" | "O+" | "O-";
export interface EmergencyContact {
  name: string;
  relationship: string;
  phone: string;
}
export interface PersonalDetails {
  name: string;
  birthDate: string;
  gender: string;
  bloodGroup: BloodGroup | "";
}
type Entry = { id: string; source: Source; notes: string };
export type MedicalHistoryRecord = Entry & { kind: "history" | "injuries" | "hospitalisations"; name: string };
export type ExistingMedicalCondition = Entry & { kind: "conditions"; name: string };
export type SurgeryRecord = Entry & { kind: "surgeries"; name: string; when: string };
export type AllergyRecord = Entry & { kind: "allergies"; name: string; reaction: string };
export type PatientReportedMedication = Entry & { kind: "medications"; name: string };
export type HistoryEntry = MedicalHistoryRecord | ExistingMedicalCondition | SurgeryRecord | AllergyRecord | PatientReportedMedication;
export type HistoryKind = HistoryEntry["kind"];
export type HistoryDraft = { name: string; notes: string; when: string; reaction: string };
export type HistoryStatus = "not-recorded" | "not-known" | "none-reported";
export type HistorySection = { status: HistoryStatus; records: HistoryEntry[] };
export type VitalKind = "heartRate" | "bloodPressure" | "temperature" | "oxygen" | "respiratoryRate" | "height" | "weight";
type Reading = { id: string; takenAt: string; source: Source; notes: string };
export type VitalMeasurement = Reading & (
  | { kind: "bloodPressure"; value: number; diastolic: number }
  | { kind: Exclude<VitalKind, "bloodPressure">; value: number }
);
export interface OrthopaedicTreatment {
  injury: string;
  fractureType?: string;
  bodyPart: string;
  side: string;
  injuryDate: string;
  castDate: string;
  castType: string;
  doctor: string;
  clinic: string;
  followUp: string;
  removal: string;
  notes: string;
  deviceId: string;
}
export interface PatientMedicalProfile {
  reference: string;
  registeredPhone: string;
  personal: PersonalDetails;
  emergency: EmergencyContact;
  history: Record<HistoryKind, HistorySection>;
  vitals: VitalMeasurement[];
  treatment: OrthopaedicTreatment | null;
}
export interface WalletIdentity {
  reference: string;
  phone: string;
  name: string;
  emergencyPhone: string;
}
