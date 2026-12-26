import { clinicalFixtures } from "../data/mock/clinical-dashboard.ts";
import { careRelationships } from "../data/mock/portal-accounts.ts";
import { authorize, authorizeAlert } from "./portal-access.ts";
import { createClinicalSampleReader, projectDirectory, projectPatient, projectPatientView } from "./clinical-patients.ts";
import type { DashboardData, DashboardMode, DashboardSnapshot } from "../types/clinical-dashboard.ts";
import type { CareRelationship, PatientPermission, PortalSession } from "../types/portal-access.ts";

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
  const readLatest = createClinicalSampleReader();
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

  return {
    snapshot: () => canEnter() ? snapshot : denied,
    directory: () => canEnter() && snapshot.status === "ready" ? projectDirectory(project(), allows) : [],
    patientProfile: (patientId: string) => canEnter() && allows("patients.read", patientId)
      ? projectPatient(patientId, project("sample", patientId), allows, readLatest) : null,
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
    dispose: () => clearTimeout(timer),
    markRead(id: string) {
      if (!canEnter() || snapshot.status !== "ready" || !snapshot.data.alerts.some(alert => alert.id === id)) return false;
      read.add(id);
      publish({ status: "ready", mode: active, data: project() });
      return true;
    },
  };
}
