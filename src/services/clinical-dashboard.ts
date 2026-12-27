import { clinicalFixtures, clinicalTreatment } from "../data/mock/clinical-dashboard.ts";
import { samplePatientReference } from "../data/mock/accounts.ts";
import { DEMO_DEVICE_ID } from "../data/mock/telemetry.ts";
import { careRelationships } from "../data/mock/portal-accounts.ts";
import { authorize } from "./portal-access.ts";
import { createClinicalAlerts } from "./clinical-alerts.ts";
import { booked, createAppointments } from "./appointments.ts";
import type { AlertCommand } from "../types/clinical-alert.ts";
import { createClinicalSampleReader, projectClinicalDevice, projectDirectory, projectPatient, projectPatientView } from "./clinical-patients.ts";
import type { DashboardData, DashboardMode, DashboardSnapshot, FollowUp } from "../types/clinical-dashboard.ts";
import type { AuthorizedPatientView } from "../types/clinical-patient.ts";
import type { CareRelationship, PatientPermission, PortalSession } from "../types/portal-access.ts";
import type { AnalyticsRead, AnalyticsScenario, AnalyticsSelection } from "../types/doctor-analytics.ts";
import { analyticsCsv, analyticsDevice, analyzeTelemetry } from "./doctor-analytics.ts";
import { createClinicalReview } from "./clinical-review.ts";
import { createClinicalCare } from "./clinical-care.ts";
import { aggregateTimeline } from "./clinical-timeline.ts";
import { createClinicalReports } from "./clinical-reports.ts";

export const connectivityLabels = ["Connected", "Offline", "Unknown", "No device assigned"] as const;

function localDay(date: Date) {
  return [date.getFullYear(), date.getMonth(), date.getDate()].join("/");
}

export function createClinicalDashboard(session: PortalSession | null, {
  now = () => new Date(), delay = 350, relationships = careRelationships, isCurrent = () => true,
}: { now?: () => Date; delay?: number; relationships?: readonly CareRelationship[]; isCurrent?: () => boolean } = {}) {
  const anchor = now();
  const fixtures = clinicalFixtures(anchor);
  const listeners = new Set<() => void>();
  let active: "sample" | "empty" = "sample";
  let snapshot: DashboardSnapshot = { status: "loading", mode: active };
  let timer: ReturnType<typeof setTimeout> | undefined;
  const denied: DashboardSnapshot = { status: "denied", mode: "sample" };
  const canEnter = () => isCurrent() && authorize(session, { permission: "doctor.enter" }, relationships, now().getTime()) === "allowed";
  const telemetry = createClinicalSampleReader();
  const alertService = createClinicalAlerts(session, relationships, canEnter, now, fixtures.alerts, fixtures.archivedAlerts);
  const appointments = createAppointments(session, { now, active: canEnter, relationships, followUps: fixtures.followUps });
  const allows = (permission: PatientPermission, patientId: string, clock = now()) =>
    authorize(session, { permission, patientId, surface: "clinical" }, relationships, clock.getTime()) === "allowed";

  function project(mode = active, target?: string): DashboardData {
    const clock = now();
    const allowed = (permission: PatientPermission, patientId: string) =>
      mode === "sample" && (target === undefined || target === patientId) && allows(permission, patientId, clock);
    const patients = fixtures.patients.filter(row => allowed("patients.read", row.patientId))
      .sort((a, b) => (b.observedAt ?? "").localeCompare(a.observedAt ?? ""));
    const alertHistory = mode === "sample" ? alertService.rows(target) : [];
    const alerts = alertHistory.filter(row => fixtures.alerts.some(item => item.id === row.id));
    const followUps = appointments.rows(target).filter(row => allowed("followup.read", row.patientId) &&
      (booked(row) || row.status === "Completed" || row.status === "Missed")).map((row): FollowUp => ({
      id: row.id, patientId: row.patientId, startsAt: row.startsAt, type: row.type,
      status: row.status === "Completed" || row.status === "Missed" ? row.status : "Confirmed",
    }));
    const activity = fixtures.activity.filter(row => allowed(row.permission, row.patientId))
      .sort((a, b) => b.at.localeCompare(a.at));
    const connectivity = { Connected: 0, Offline: 0, Unknown: 0, "No device assigned": 0 };
    for (const patient of patients) connectivity[patient.device]++;
    return { patients, alerts, alertHistory, followUps, activity, connectivity, asOf: clock.toISOString(),
      metrics: { patients: patients.length, connected: connectivity.Connected,
        critical: alertHistory.filter(row => row.severity === "critical" && !row.resolved).length,
        today: followUps.filter(row => row.status === "Confirmed" && localDay(new Date(row.startsAt)) === localDay(clock)).length },
      unread: alertHistory.filter(row => !row.read).length };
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
  const subject = (id: string) => fixtures.patients.find(patient => patient.patientId === id);
  const allowsPatientView = (permission: PatientPermission, patientId: string) => authorize(session, {
    permission, patientId, surface: "patient-view",
  }, relationships, now().getTime()) === "allowed";
  const review = createClinicalReview((patientId, permission) => {
    if (!canEnter() || !allows("patients.read", patientId) || !allows(permission, patientId)) return undefined;
    const row = subject(patientId);
    return row && { patientId, name: row.name };
  }, anchor);
  const patientReview = createClinicalReview((patientId, permission) => {
    if (!canEnter() || !allowsPatientView("patient-view.read", patientId) || !allowsPatientView(permission, patientId)) return undefined;
    const row = subject(patientId);
    return row && { patientId, name: row.name };
  }, anchor);
  const care = createClinicalCare((patientId, permission) =>
    allows("patients.read", patientId) && allows(permission, patientId) &&
    subject(patientId) ? session?.actor.id ?? null : null, canEnter, now);
  const canReadTimeline = (id: string) =>
    canEnter() && allows("patients.read", id) && allows("timeline.read", id) && !!subject(id);
  appointments.subscribe(() => {
    if (snapshot.status === "ready" && canEnter()) publish({ status: "ready", mode: active, data: project() });
  });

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

  const reports = createClinicalReports({
    now, clinicianId: session?.actor.id ?? "",
    allowed: (permission, id) => canEnter() && !!subject(id) && allows(permission, id),
    patient: id => projectPatientView(id, permission => allowsPatientView(permission, id), fixtures.followUps, now()),
    readAnalytics, care, review, alerts: alertService.rows, appointments,
  });
  return {
    reports,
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
    appointments,
    canReadTimeline,
    timeline(patientId: string) {
      if (!canReadTimeline(patientId)) return null;
      const patient = subject(patientId)!;
      const { alertHistory: alerts, followUps } = project("sample", patientId);
      const notes = care.notes(patientId);
      const treatment = care.treatment(patientId);
      const records = review.records(patientId);
      const symptoms = review.symptoms(patientId);
      return { patientId, name: patient.name, authorId: session!.actor.id, events: aggregateTimeline(patientId, {
        notes: notes?.rows ?? [], revisions: treatment?.history ?? [], cast: treatment?.events ?? [],
        baseline: treatment ? clinicalTreatment(patientId) : null, alerts, followUps,
        appointments: appointments.rows(patientId),
        records: records.status === "ready" ? records.rows : [],
        symptoms: symptoms.status === "ready" ? symptoms.rows : [],
      }) };
    },
    reviewTelemetry(patientId: string): AnalyticsRead {
      return review.canReviewSymptoms(patientId) ? readAnalytics(patientId, "sample") : { status: "denied" };
    },
    exportAnalytics(patientId: string, scenario: AnalyticsScenario, selection: AnalyticsSelection) {
      const read = readAnalytics(patientId, scenario);
      if (read.status !== "ready") return null;
      const result = analyzeTelemetry(read.device, selection);
      return "rows" in result && result.rows.length ? analyticsCsv(result) : null;
    },
    patientView: (patientId: string): AuthorizedPatientView | null => {
      if (!canEnter() || !allowsPatientView("patient-view.read", patientId)) return null;
      const row = subject(patientId);
      if (!row) return null;
      const clock = now();
      const view = projectPatientView(patientId, allowsPatientView, fixtures.followUps, clock);
      if (!view) return null;
      const records = patientReview.records(patientId);
      const symptoms = patientReview.symptoms(patientId);
      const reading = allowsPatientView("telemetry.read", patientId) ? projectClinicalDevice(row, clock.getTime(), telemetry.latest) : null;
      const sample = reading?.latest ?? null;
      const device = reading && { freshness: reading.freshness, previous: reading.previous, connectivity: row.device,
        observedAt: row.observedAt, latest: sample && { source: sample.source, recordedAt: sample.recordedAt,
          fsr: sample.fsr, environment: sample.environment, motion: sample.motion,
          battery: sample.battery, connectivity: sample.connectivity },
        history: sample ? telemetry.history(sample.recordedAt, 4).filter(packet => packet.deviceId === reading.id)
          .map(({ recordedAt, battery }) => ({ recordedAt, battery })) : [] };
      return { ...view, appointments: appointments.patientBaseline(patientId), reviewerId: session!.actor.id, device, symptoms: symptoms.status === "ready" ? symptoms.rows : null,
        records: records.status === "ready" ? records.rows.map(({ id, title, category, documentDate, provider, source, addedAt, notes }) =>
          ({ id, title, category, documentDate, provider, source, addedAt, notes })) : null };
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    open,
    retry: () => open(active),
    dispose: () => { clearTimeout(timer); reports.clear(); care.clear(); alertService.clear(); appointments.clear(); snapshot = denied; },
    alertDetail(id: string, patientId?: string) {
      const detail = alertService.detail(id, patientId);
      if (!detail) return null;
      const patient = subject(detail.alert.patientId);
      if (!patient) return null;
      const device = canReadAnalytics(patient.patientId) && clinicalTreatment(patient.patientId)?.deviceId === detail.alert.deviceId
        ? projectClinicalDevice(patient, now().getTime(), telemetry.latest) : null;
      return { ...detail, patientName: patient.name, device };
    },
    submitAlert(command: AlertCommand) {
      alertService.submit(command);
      if (snapshot.status === "ready") publish({ status: "ready", mode: active, data: project() });
    },
    markRead(id?: string) {
      if (!canEnter() || snapshot.status !== "ready" || active !== "sample" || !alertService.markRead(id)) return false;
      publish({ status: "ready", mode: active, data: project() });
      return true;
    },
  };
}
