import type { AlertSeverity } from "./clinical-alert";
import type { Connectivity, DashboardData, FollowUp, PatientPreview } from "./clinical-dashboard";
import type { MedicalDocument } from "./medical-document";
import type { Appointment } from "./appointments";
import type { SymptomEntry } from "./symptom-diary";
import type { OrthopaedicTreatment, PatientMedicalProfile, PersonalDetails } from "./medical-profile";
import type { SensorReading, TelemetryFreshness } from "./telemetry";

export type ClinicalTreatment = Partial<OrthopaedicTreatment>;
export type ClinicalPatientAlert = DashboardData["alerts"][number];

export interface DirectoryPatient extends PatientPreview {
  age: number | null;
  lastActivityAt: string | null;
  nextFollowUp: FollowUp | null;
  unresolved: readonly AlertSeverity[];
}

export interface ClinicalPatientProfile {
  patient: DirectoryPatient;
  relationship: "Active care relationship";
  gender: string;
  treatment: Pick<ClinicalTreatment, "fractureType" | "castDate" | "bodyPart" | "side"> | null;
  device: { id: string | null; latest: SensorReading | null; freshness: TelemetryFreshness; previous: boolean } | null;
  alerts: readonly ClinicalPatientAlert[];
  activity: DashboardData["activity"];
}

export interface AuthorizedPatientView {
  patientId: string;
  reviewerId: string;
  appointments: readonly Appointment[];
  name: string;
  age: number | null;
  medical: (Pick<PatientMedicalProfile, "history" | "emergency" | "vitals"> & {
    personal: Pick<PersonalDetails, "birthDate" | "gender" | "bloodGroup">;
  }) | null;
  treatment: Omit<ClinicalTreatment, "deviceId"> | null;
  nextFollowUp: FollowUp | null;
  records: readonly Omit<MedicalDocument, "attachment">[] | null;
  symptoms: readonly SymptomEntry[] | null;
  device: (Pick<NonNullable<ClinicalPatientProfile["device"]>, "freshness" | "previous"> & {
    connectivity: Connectivity;
    observedAt: string | null;
    latest: Omit<SensorReading, "deviceId"> | null;
    history: readonly Pick<SensorReading, "recordedAt" | "battery">[];
  }) | null;
}
