import { sampleDoctors } from "./portal-accounts.ts";
import type { ClinicalActivity, DashboardAlert, FollowUp, PatientPreview } from "../../types/clinical-dashboard.ts";

export function clinicalFixtures(now: Date) {
  const at = (offset: number) => new Date(now.getTime() + offset * 60_000).toISOString();
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  tomorrow.setHours(10, 30, 0, 0);
  const patients: PatientPreview[] = [
    { patientId: "DEMO-P001", name: "Ari Sample", cast: "Short arm cast", device: "Connected", observedAt: at(-15), review: "Review pending" },
    { patientId: "DEMO-P104", name: "Dev Sample", cast: "Below-knee cast", device: "Offline", observedAt: at(-90), review: "Review pending" },
    { patientId: "DEMO-P105", name: "Uma Sample", cast: "Forearm splint", device: "Unknown", observedAt: null, review: "Reviewed" },
    { patientId: "DEMO-P106", name: "Noor Sample", cast: null, device: "No device assigned", observedAt: null, review: "Reviewed" },
    { patientId: "DEMO-P101", name: "Ren Sample", cast: null, device: "Connected", observedAt: at(-5), review: "Review pending" },
    { patientId: "DEMO-P103", name: "Lee Sample", cast: null, device: "Connected", observedAt: at(-6), review: "Review pending" },
  ];
  const actorId = sampleDoctors[0].id;
  const alert = (id: string, patientId: string, description: string, severity: DashboardAlert["severity"], offset: number): DashboardAlert => ({
    id, patientId, description, severity, deviceId: "fixture-" + patientId, source: "clinician",
    createdAt: at(offset), observations: [], recipients: [{ accountId: actorId, audience: "doctor", delivery: [] }],
    acknowledgment: { status: "unacknowledged" }, review: { status: "pending" }, escalations: [], resolutions: [],
  });
  const alerts: DashboardAlert[] = [
    { ...alert("DEMO-A01", "DEMO-P001", "Cast concern flagged for clinical review", "critical", -25),
      acknowledgment: { status: "acknowledged", actorId, at: at(-20) }, review: { status: "in-review", actorId, at: at(-19) } },
    alert("DEMO-A02", "DEMO-P104", "Device connection interrupted", "technical", -10),
    { ...alert("DEMO-A03", "DEMO-P105", "Earlier sample review completed", "critical", -180),
      resolutions: [{ actorId, at: at(-100), outcome: "resolved", reasonCode: "demo-review" }],
      review: { status: "reviewed", actorId, at: at(-100) } },
    alert("DEMO-A04", "DEMO-P103", "Revoked fixture alert", "critical", -1),
    { ...alert("DEMO-A05", "DEMO-P001", "Alert addressed to a different clinician", "critical", -1), recipients: [] },
  ];
  const followUps: FollowUp[] = [
    { id: "DEMO-F01", patientId: "DEMO-P001", startsAt: at(10), type: "Cast review", status: "Confirmed" },
    { id: "DEMO-F02", patientId: "DEMO-P104", startsAt: tomorrow.toISOString(), type: "Routine follow-up", status: "Scheduled" },
    { id: "DEMO-F03", patientId: "DEMO-P103", startsAt: at(0), type: "Revoked fixture appointment", status: "Confirmed" },
    { id: "DEMO-F04", patientId: "DEMO-P105", startsAt: at(0), type: "Cancelled sample appointment", status: "Cancelled" },
  ];
  const activity: ClinicalActivity[] = [
    { id: "DEMO-E01", patientId: "DEMO-P001", at: at(-12), description: "New symptom entry", source: "Patient diary", permission: "diary.read" },
    { id: "DEMO-E02", patientId: "DEMO-P104", at: at(-30), description: "Device went offline", source: "Device service", permission: "telemetry.read" },
    { id: "DEMO-E03", patientId: "DEMO-P105", at: at(-55), description: "Medical document added", source: "Medical Records", permission: "records.read" },
    { id: "DEMO-E04", patientId: "DEMO-P001", at: at(-120), description: "Clinical review recorded", source: "Clinical team", permission: "medical.read" },
    { id: "DEMO-E05", patientId: "DEMO-P104", at: at(-145), description: "Follow-up scheduled", source: "Clinic schedule", permission: "followup.read" },
    { id: "DEMO-E06", patientId: "DEMO-P103", at: at(-1), description: "Revoked fixture activity", source: "Clinical team", permission: "medical.read" },
  ];
  return { patients, alerts, followUps, activity };
}
