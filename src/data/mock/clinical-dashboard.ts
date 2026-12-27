import { demoPatient, sampleDoctors } from "./portal-accounts.ts";
import { samplePatientReference } from "./accounts.ts";
import { sampleTreatment } from "./medical-profile.ts";
import type { ClinicalActivity, DashboardAlert, FollowUp, PatientPreview } from "../../types/clinical-dashboard.ts";

const clinicalTreatments = {
  [samplePatientReference]: sampleTreatment,
  "DEMO-P104": { castType: "Below-knee cast", deviceId: "fixture-DEMO-P104" },
  "DEMO-P105": { castType: "Forearm splint", deviceId: "fixture-DEMO-P105" },
} as const;

export function clinicalTreatment(patientId: string) {
  return Object.hasOwn(clinicalTreatments, patientId) ? clinicalTreatments[patientId as keyof typeof clinicalTreatments] : null;
}

const patientRows = [
  { patientId: samplePatientReference, device: "Connected", minutes: -15, review: "Review pending" },
  { patientId: "DEMO-P104", device: "Offline", minutes: -90, review: "Review pending" },
  { patientId: "DEMO-P105", device: "Unknown", minutes: null, review: "Reviewed" },
  { patientId: "DEMO-P106", device: "No device assigned", minutes: null, review: "Reviewed" },
  { patientId: "DEMO-P101", device: "Connected", minutes: -5, review: "Review pending" },
  { patientId: "DEMO-P103", device: "Connected", minutes: -6, review: "Review pending" },
] as const;

export function clinicalFixtures(now: Date) {
  const at = (offset: number) => new Date(now.getTime() + offset * 60_000).toISOString();
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  tomorrow.setHours(10, 30, 0, 0);
  const patients: PatientPreview[] = patientRows.flatMap(({ patientId, device, minutes, review }) => {
    const identity = demoPatient(patientId);
    return identity ? [{ patientId, name: identity.name, device,
      cast: clinicalTreatment(patientId)?.castType ?? null,
      observedAt: minutes === null ? null : at(minutes), review }] : [];
  });
  const actorId = sampleDoctors[0].id;
  const alert = (id: string, patientId: string, description: string, severity: DashboardAlert["severity"], offset: number): DashboardAlert => ({
    id, patientId, description, severity, deviceId: clinicalTreatment(patientId)?.deviceId ?? "fixture-" + patientId,
    source: severity === "technical" ? "device-service" : "clinician",
    createdAt: at(offset), observations: [], recipients: [{ accountId: actorId, audience: "doctor",
      delivery: [{ channel: "in-app", status: "delivered", attempt: 1, updatedAt: at(offset) }] }],
    acknowledgment: { status: "unacknowledged" }, review: { status: "pending" }, escalations: [], resolutions: [],
  });
  const alerts: DashboardAlert[] = [
    { ...alert("DEMO-A01", "DEMO-P001", "Cast concern flagged for clinical review", "critical", -25),
      acknowledgment: { status: "acknowledged", actorId, at: at(-20) }, review: { status: "in-review", actorId, at: at(-19) },
      observations: [{ id: "DEMO-O01", kind: "clinician-observation", observedAt: at(-26) }] },
    alert("DEMO-A02", "DEMO-P104", "Device connection interrupted", "technical", -10),
    { ...alert("DEMO-A03", "DEMO-P105", "Earlier sample review completed", "critical", -180),
      resolutions: [{ actorId, at: at(-100), outcome: "resolved", reasonCode: "demo-review" }],
      review: { status: "reviewed", actorId, at: at(-100) } },
    alert("DEMO-A04", "DEMO-P103", "Revoked fixture alert", "critical", -1),
    { ...alert("DEMO-A05", "DEMO-P001", "Alert addressed to a different clinician", "critical", -1), recipients: [] },
  ];
  const archivedAlerts = (["warning", "informational"] as const).map((severity, index): DashboardAlert => ({
    ...alert("DEMO-A0" + (6 + index), "DEMO-P105", index ? "Care update recorded" : "Earlier review request", severity, -300 - index),
    acknowledgment: { status: "acknowledged", actorId, at: at(-290) },
    review: { status: "reviewed", actorId, at: at(-280) },
    resolutions: [{ actorId, at: at(-270), outcome: "resolved", reasonCode: "demo-review" }],
  }));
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
  return { patients, alerts, archivedAlerts, followUps, activity };
}
