import { clinicalFixtures, clinicalTreatment } from "../data/mock/clinical-dashboard.ts";
import { samplePatientReference } from "../data/mock/accounts.ts";
import { DEMO_DEVICE_ID } from "../data/mock/telemetry.ts";
import { careRelationships } from "../data/mock/portal-accounts.ts";
import { authorize, authorizeAlert } from "./portal-access.ts";
import { createClinicalSampleReader, projectDirectory, projectPatient, projectPatientView } from "./clinical-patients.ts";
import type { DashboardData, DashboardMode, DashboardSnapshot } from "../types/clinical-dashboard.ts";
import type { CareRelationship, PatientPermission, PortalSession } from "../types/portal-access.ts";
import type { AnalyticsRead, AnalyticsScenario, AnalyticsSelection } from "../types/doctor-analytics.ts";
import { analyticsCsv, analyticsDevice, analyzeTelemetry } from "./doctor-analytics.ts";
import { createClinicalReview } from "./clinical-review.ts";
import { createClinicalCare } from "./clinical-care.ts";

export const connectivityLabels = ["Connected", "Offline", "Unknown", "No device assigned"] as const;

function localDay(date: Date) {
  return [date.getFullYear(), date.getMonth(), date.getDate()].join("/");
}

export function createClinicalDashboard(session: PortalSession | null, {
  now = () => new Date(), delay = 350, relationships = careRelationships, isCurrent = () => true,
}: { now?: () => Date; delay?: number; relationships?: readonly CareRelationship[]; isCurrent?: () => boolean } = {}) {
  const anchor = now();
  const fixtures = clinicalFixtures(anchor);
  const read = new Set<string>();
  const listeners = new Set<() => void>();
  let active: "sample" | "empty" = "sample";
  let snapshot: DashboardSnapshot = { status: "loading", mode: active };
  let timer: ReturnType<typeof setTimeout> | undefined;
  const denied: DashboardSnapshot = { status: "denied", mode: "sample" };
  const canEnter = () => isCurrent() && authorize(session, { permission: "doctor.enter" }, relationships, now().getTime()) === "allowed";
  const telemetry = createClinicalSampleReader();
  const allows = (permission: PatientPermission, patientId: string, clock = now()) =>
    authorize(session, { permission, patientId, surface: "clinical" }, relationships, clock.getTime()) === "allowed";

  function project(mode = active, target?: string): DashboardData {
    const clock = now();
    const allowed = (permission: PatientPermission, patientId: string) =>
      mode === "sample" && (target === undefined || target === patientId) && allows(permission, patientId, clock);
    const patients = fixtures.patients.filter(row => allowed("patients.read", row.patientId))
      .sort((a, b) => (b.observedAt ?? "").localeCompare(a.observedAt ?? ""));
    const alerts = fixtures.alerts.filter(row => allowed("alerts.read", row.patientId)
      && authorizeAlert(session, row, "receive", relationships, clock.getTime()) === "allowed")
      .map(row => ({ ...row, read: read.has(row.id), resolved: row.resolutions.at(-1)?.outcome === "resolved" }))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const followUps = fixtures.followUps.filter(row => allowed("followup.read", row.patientId) && row.status !== "Cancelled")
      .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
    const activity = fixtures.activity.filter(row => allowed(row.permission, row.patientId))
      .sort((a, b) => b.at.localeCompare(a.at));
    const connectivity = { Connected: 0, Offline: 0, Unknown: 0, "No device assigned": 0 };
    for (const patient of patients) connectivity[patient.device]++;
    return { patients, alerts, followUps, activity, connectivity, asOf: clock.toISOString(),
      metrics: { patients: patients.length, connected: connectivity.Connected,
        critical: alerts.filter(row => row.severity === "critical" && !row.resolved).length,
        today: followUps.filter(row => localDay(new Date(row.startsAt)) === localDay(clock)).length },
      unread: alerts.filter(row => !row.read).length };
  }

  function publish(next: DashboardSnapshot) {
    snapshot = next;
    listeners.forEach(listener => listener());
  }
  function open(mode: DashboardMode) {
    clearTimeout(timer);
    if (!canEnter()) return publish(denied);
    publish({ mode, status: "loading" });
    timer = setTimeout(() => {
      if (!canEnter()) return publish(denied);
      if (mode === "error") return publish({ mode, status: "error" });
      active = mode;
      publish({ mode, status: "ready", data: project() });
    }, delay);
  }

  const canReadAnalytics = (patientId: string) => canEnter() && allows("patients.read", patientId) && allows("telemetry.read", patientId);
  const review = createClinicalReview((patientId, permission) => {
    if (!canEnter() || !allows("patients.read", patientId) || !allows(permission, patientId)) return undefined;
    const row = fixtures.patients.find(patient => patient.patientId === patientId);
    return row && { patientId, name: row.name };
  }, anchor);
  const care = createClinicalCare((patientId, permission) =>
    allows("patients.read", patientId) && allows(permission, patientId) &&
    fixtures.patients.some(row => row.patientId === patientId) ? session?.actor.id ?? null : null, canEnter, now);

  function readAnalytics(patientId: string, scenario: AnalyticsScenario): AnalyticsRead {
    if (!canReadAnalytics(patientId)) return { status: "denied" };
    const row = fixtures.patients.find(patient => patient.patientId === patientId);
    if (!row) return { status: "denied" };
    if (scenario === "error") return { status: "error" };
    const deviceId = clinicalTreatment(patientId)?.deviceId ?? null;
    const packets = scenario !== "empty" && row.device === "Connected" && row.observedAt &&
      row.patientId === samplePatientReference && deviceId === DEMO_DEVICE_ID ? telemetry.history(row.observedAt) : [];
    return { status: "ready", device: analyticsDevice({ patientId, name: row.name }, row.device, deviceId, packets, now().getTime(), scenario) };
  }

  return {
    snapshot: () => canEnter() ? snapshot : denied,
    directory: () => canEnter() && snapshot.status === "ready" ? projectDirectory(project(), allows) : [],
    patientProfile: (patientId: string) => canEnter() && allows("patients.read", patientId)
      ? projectPatient(patientId, project("sample", patientId), allows, telemetry.latest) : null,
    analyticsPatients: () => fixtures.patients.filter(row => canReadAnalytics(row.patientId))
      .map(({ patientId, name }) => ({ patientId, name })),
    canReadAnalytics,
    readAnalytics,
    review,
    care,
    reviewTelemetry(patientId: string): AnalyticsRead {
      return review.canReviewSymptoms(patientId) ? readAnalytics(patientId, "sample") : { status: "denied" };
    },
    exportAnalytics(patientId: string, scenario: AnalyticsScenario, selection: AnalyticsSelection) {
      const read = readAnalytics(patientId, scenario);
      if (read.status !== "ready") return null;
      const result = analyzeTelemetry(read.device, selection);
      return "rows" in result && result.rows.length ? analyticsCsv(result) : null;
    },
    patientView: (patientId: string) => {
      if (!canEnter()) return null;
      const clock = now();
      return projectPatientView(patientId, (permission, resourceId) => authorize(session, {
        permission, patientId: resourceId, surface: "patient-view",
      }, relationships, clock.getTime()) === "allowed", fixtures.followUps, clock);
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    open,
    retry: () => open(active),
    dispose: () => { clearTimeout(timer); care.clear(); },
    markRead(id: string) {
      if (!canEnter() || snapshot.status !== "ready" || !snapshot.data.alerts.some(alert => alert.id === id)) return false;
      read.add(id);
      publish({ status: "ready", mode: active, data: project() });
      return true;
    },
  };
}
