import type { HistoryEntry, OrthopaedicTreatment, PersonalDetails, VitalMeasurement } from "../../types/medical-profile.ts";

export const sampleMedicalIdentity = {
  birthDate: "1994-05-17", gender: "", bloodGroup: "O+",
} satisfies Pick<PersonalDetails, "birthDate" | "gender" | "bloodGroup">;

export const sampleHistory: HistoryEntry[] = [
  { id: "fixture-h1", kind: "history", name: "Childhood asthma", notes: "Reported during a previous visit.", source: "Patient-reported" },
  { id: "fixture-h2", kind: "allergies", name: "Adhesive tape", reaction: "Itchy rash", notes: "", source: "Patient-reported" },
  { id: "fixture-h3", kind: "injuries", name: "Left ankle sprain", notes: "Documented at Example Clinic in 2021.", source: "Clinician-recorded" },
];

export const sampleVitals: VitalMeasurement[] = [
  { id: "fixture-v1", kind: "heartRate", value: 74, takenAt: "2026-12-21T04:30:00Z", source: "Clinician-recorded", notes: "" },
  { id: "fixture-v2", kind: "bloodPressure", value: 118, diastolic: 76, takenAt: "2026-12-21T04:30:00Z", source: "Clinician-recorded", notes: "" },
  { id: "fixture-v3", kind: "height", value: 168, takenAt: "2026-12-20T04:30:00Z", source: "Patient-reported", notes: "" },
  { id: "fixture-v4", kind: "weight", value: 65, takenAt: "2026-12-20T04:30:00Z", source: "Patient-reported", notes: "" },
];

const fractureType = "Distal radius fracture";

export const sampleTreatment: OrthopaedicTreatment = {
  injury: fractureType, fractureType, bodyPart: "Wrist", side: "Left",
  injuryDate: "2026-12-18", castDate: "2026-12-19", castType: "Short arm cast",
  doctor: "Dr Mira Sample", clinic: "Example Clinic", followUp: "2027-01-08",
  removal: "", notes: "A follow-up visit was recorded by the clinic.",
  deviceId: "demo-cast-001",
};
