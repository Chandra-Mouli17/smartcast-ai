import { samplePatientReference, samples } from "./accounts.ts";
import type { CareRelationship, DoctorVerification } from "../../types/portal-access.ts";

export const sampleDoctors = [
  { id: "DEMO-D001", number: samples.doctor, verification: "verified" },
  { id: "DEMO-D002", number: "0000000005", verification: "pending" },
  { id: "DEMO-D003", number: "0000000006", verification: "suspended" },
] as const satisfies readonly { id: string; number: string; verification: DoctorVerification }[];

const doctorId = sampleDoctors[0].id;
export const escalationClinician = {
  id: "DEMO-D004", name: "Dr Jules Sample", role: "doctor", verification: "verified", status: "active",
} as const;
const patients = [
  { id: samplePatientReference, name: samples.profile.name },
  { id: "DEMO-P101", name: "Ren Sample" },
  { id: "DEMO-P102", name: "Kai Sample" },
  { id: "DEMO-P103", name: "Lee Sample" },
  { id: "DEMO-P104", name: "Dev Sample" },
  { id: "DEMO-P105", name: "Uma Sample" },
  { id: "DEMO-P106", name: "Noor Sample" },
] as const;

export const careRelationships: readonly CareRelationship[] = [
  { doctorId, patientId: samplePatientReference, status: "active" },
  { doctorId, patientId: "DEMO-P102", status: "pending" },
  { doctorId, patientId: "DEMO-P103", status: "revoked" },
  { doctorId, patientId: "DEMO-P104", status: "active" },
  { doctorId, patientId: "DEMO-P105", status: "active" },
  { doctorId, patientId: "DEMO-P106", status: "active" },
  { doctorId: escalationClinician.id, patientId: samplePatientReference, status: "active" },
];

export function demoPatient(patientId: string) {
  return patients.find(patient => patient.id === patientId);
}
