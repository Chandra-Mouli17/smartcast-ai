import { samplePatientReference } from "../data/mock/accounts.ts";
import { clinicalTreatment } from "../data/mock/clinical-dashboard.ts";
import { sampleMedicalIdentity } from "../data/mock/medical-profile.ts";
import { demoPatient } from "../data/mock/portal-accounts.ts";
import { DEMO_DEVICE_ID } from "../data/mock/telemetry.ts";
import type { DashboardData, FollowUp, PatientPreview } from "../types/clinical-dashboard.ts";
import type { AuthorizedPatientView, ClinicalPatientProfile, ClinicalTreatment, DirectoryPatient } from "../types/clinical-patient.ts";
import type { PatientPermission } from "../types/portal-access.ts";
import type { SensorReading } from "../types/telemetry.ts";
import { calculateAge, medicalProfileFixture } from "./medical-profile.ts";
import { createTelemetryProvider } from "./telemetry-stream.ts";
import { telemetryFreshness } from "./device.ts";

type PatientAccess = (permission: PatientPermission, patientId: string) => boolean;

function permittedTreatment(patientId: string, allowed: PatientAccess): ClinicalTreatment | null {
  return allowed("treatment.read", patientId) ? clinicalTreatment(patientId) : null;
}

function directoryPatient(patient: PatientPreview, data: DashboardData, allowed: PatientAccess): DirectoryPatient {
  const { patientId } = patient;
  const treatment = permittedTreatment(patientId, allowed);
  const birthDate = patientId === samplePatientReference && allowed("medical.read", patientId) ? sampleMedicalIdentity.birthDate : "";
  const lastActivity = data.activity.find(item => item.patientId === patientId)?.at ?? null;
  const observedAt = allowed("telemetry.read", patientId) ? patient.observedAt : null;
  return {
    ...patient, observedAt, cast: treatment?.castType ?? null,
    device: allowed("telemetry.read", patientId) ? patient.device : "Unknown",
    age: calculateAge(birthDate, new Date(data.asOf)),
    lastActivityAt: (lastActivity ?? "") > (observedAt ?? "") ? lastActivity : observedAt,
    nextFollowUp: data.followUps.find(item => item.patientId === patientId && item.status === "Confirmed" && item.startsAt >= data.asOf) ?? null,
    unresolved: data.alertHistory.filter(item => item.patientId === patientId && !item.resolved).map(item => item.severity),
  };
}

/** Input rows have already passed the clinical policy and source-specific ownership checks. */
export function projectDirectory(data: DashboardData, allowed: PatientAccess) {
  return data.patients.filter(patient => allowed("patients.read", patient.patientId))
    .map(patient => directoryPatient(patient, data, allowed));
}

export function projectClinicalDevice(row: PatientPreview, now: number, readLatest: (recordedAt: string) => SensorReading | null) {
  const id = clinicalTreatment(row.patientId)?.deviceId ?? null;
  const sample = row.patientId === samplePatientReference && id === DEMO_DEVICE_ID && row.observedAt
    ? readLatest(row.observedAt) : null;
  const latest = sample && sample.deviceId === id ? sample : null;
  const freshness = telemetryFreshness(latest, now);
  return { id, latest, freshness, previous: latest !== null && (row.device !== "Connected" || freshness === "stale") };
}

export function projectPatient(patientId: string, data: DashboardData, allowed: PatientAccess, readLatest: (recordedAt: string) => SensorReading | null):
  ClinicalPatientProfile | null {
  if (!allowed("patients.read", patientId)) return null;
  const row = data.patients.find(patient => patient.patientId === patientId);
  if (!row) return null;
  const demographics = patientId === samplePatientReference && allowed("medical.read", patientId) ? sampleMedicalIdentity : null;
  const treatment = permittedTreatment(patientId, allowed);
  const device = allowed("telemetry.read", patientId) ? projectClinicalDevice(row, Date.parse(data.asOf), readLatest) : null;
  return {
    patient: directoryPatient(row, data, allowed), relationship: "Active care relationship",
    gender: demographics?.gender ?? "",
    treatment: treatment ? {
      fractureType: treatment.fractureType ?? "", castDate: treatment.castDate ?? "",
      bodyPart: treatment.bodyPart ?? "", side: treatment.side ?? "",
    } : null,
    device, alerts: data.alertHistory.filter(item => item.patientId === patientId),
    activity: data.activity.filter(item => item.patientId === patientId),
  };
}

export function projectPatientView(patientId: string, allowed: PatientAccess, followUps: readonly FollowUp[], now: Date):
  Omit<AuthorizedPatientView, "records" | "symptoms" | "device" | "reviewerId" | "appointments"> | null {
  if (!allowed("patient-view.read", patientId)) return null;
  const identity = demoPatient(patientId);
  if (!identity) return null;
  const profile = allowed("medical.read", patientId)
    ? medicalProfileFixture({ reference: patientId, name: identity.name, phone: "", emergencyPhone: "" }) : null;
  const medical = profile ? {
    personal: { birthDate: profile.personal.birthDate, gender: profile.personal.gender, bloodGroup: profile.personal.bloodGroup },
    history: profile.history, emergency: profile.emergency, vitals: profile.vitals,
  } : null;
  const nextFollowUp = allowed("followup.read", patientId) ? followUps
    .filter(item => item.patientId === patientId && item.status !== "Cancelled" && Date.parse(item.startsAt) >= now.getTime())
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt))[0] ?? null : null;
  const treatment = permittedTreatment(patientId, allowed);
  const details = treatment && { ...treatment };
  if (details) delete details.deviceId;
  return {
    patientId, name: identity.name, age: calculateAge(medical?.personal.birthDate ?? "", now),
    medical, treatment: details, nextFollowUp,
  };
}

export function createClinicalSampleReader() {
  const provider = createTelemetryProvider({ fixed: true });
  function packets() {
    if (provider.getSnapshot() === undefined) provider.subscribe(() => {})();
    return provider.getSnapshot() ?? [];
  }
  function shift(sample: SensorReading, offset: number): SensorReading {
    const recordedAt = new Date(Date.parse(sample.recordedAt) + offset).toISOString();
    const lastSeenAt = new Date(Date.parse(sample.connectivity.lastSeenAt) + offset).toISOString();
    return { ...sample, recordedAt, connectivity: { ...sample.connectivity, lastSeenAt } };
  }
  return {
    latest(recordedAt: string) {
      const sample = packets().at(-1);
      return sample ? shift(sample, Date.parse(recordedAt) - Date.parse(sample.recordedAt)) : null;
    },
    history(recordedAt: string, limit?: number) {
      const rows = packets();
      const last = rows.at(-1);
      if (!last) return [];
      const offset = Date.parse(recordedAt) - Date.parse(last.recordedAt);
      return (limit === undefined ? rows : rows.slice(-limit)).map(sample => shift(sample, offset));
    },
  };
}

export const directoryDefaults = { search: "", connectivity: "", alerts: "", treatment: "", sort: "recent" };
export type DirectoryFilters = typeof directoryDefaults;
export const alertCategories = ["critical", "warning", "informational", "technical"] as const;

export function filterDirectory(patients: readonly DirectoryPatient[], filters: DirectoryFilters) {
  const term = filters.search.trim().toLowerCase();
  return patients.filter(patient =>
    (patient.name.toLowerCase().includes(term) || patient.patientId.toLowerCase().includes(term))
    && (!filters.connectivity || patient.device === filters.connectivity)
    && (!filters.treatment || (patient.cast ? "recorded" : "missing") === filters.treatment)
    && (!filters.alerts || (filters.alerts === "none" ? patient.unresolved.length === 0
      : filters.alerts === "any" ? patient.unresolved.length > 0
        : patient.unresolved.some(category => category === filters.alerts))),
  ).sort((a, b) => {
    const byName = a.name.localeCompare(b.name) || a.patientId.localeCompare(b.patientId);
    if (filters.sort === "name") return byName;
    if (filters.sort === "follow-up") {
      if (!a.nextFollowUp || !b.nextFollowUp) return Number(!a.nextFollowUp) - Number(!b.nextFollowUp) || byName;
      return a.nextFollowUp.startsAt.localeCompare(b.nextFollowUp.startsAt) || byName;
    }
    return (b.lastActivityAt ?? "").localeCompare(a.lastActivityAt ?? "") || byName;
  });
}
