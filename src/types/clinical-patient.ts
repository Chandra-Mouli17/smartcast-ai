import type { AlertSeverity } from "./clinical-alert";
import type { DashboardData, FollowUp, PatientPreview } from "./clinical-dashboard";
import type { BloodGroup, OrthopaedicTreatment, PatientMedicalProfile } from "./medical-profile";
import type { SensorReading } from "./telemetry";

export type ClinicalTreatment = Partial<OrthopaedicTreatment>;
export type ClinicalMedical = Pick<PatientMedicalProfile, "history" | "emergency" | "vitals">;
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
  bloodGroup: BloodGroup | "";
  medical: ClinicalMedical | null;
  treatment: ClinicalTreatment | null;
  device: { id: string | null; latest: SensorReading | null; previous: boolean } | null;
  alerts: readonly ClinicalPatientAlert[];
  activity: DashboardData["activity"];
}
