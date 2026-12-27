export const clinicalSections = [
  { key: "patients", title: "Patients", description: "Search assigned patients and open their read-only clinical profiles." },
  { key: "monitoring", title: "Monitoring", description: "Review simulated historical sensor analytics for authorized patients." },
  { key: "alerts", title: "Alerts", description: "Review simulated alerts and manage their clinical history." },
  { key: "appointments", title: "Appointments", description: "Review the fictional appointment calendar and manage follow-ups." },
  { key: "reports", title: "Reports", description: "Clinical report generation will arrive in a later phase." },
  { key: "settings", title: "Settings", description: "Clinical settings will arrive in a later phase. Use the appearance control in the header." },
  { key: "profile", title: "Profile", description: "Clinician profile management will arrive in a later phase. The header shows your demo identity." },
] as const;
export const clinicalRoutes = clinicalSections.map(section => ({
  href: `/doctor/${section.key}` as const, title: section.title, group: "doctor" as const, description: section.description,
}));

export function patientProfilePath(patientId: string) {
  return `/doctor/patients/${encodeURIComponent(patientId)}`;
}

export function patientViewPath(patientId: string) {
  return `/doctor/patient-view?patient=${encodeURIComponent(patientId)}`;
}

export function patientAnalyticsPath(patientId: string) {
  return `/doctor/monitoring?patient=${encodeURIComponent(patientId)}`;
}

export function isClinicalPatientPath(path: string) {
  return /^\/doctor\/patients\/[^/]+(?:\/(?:medical-records|symptoms|clinical-notes|treatment|timeline))?$/.test(path);
}

export function patientTimelinePath(patientId: string) {
  return `${patientProfilePath(patientId)}/timeline`;
}

export function alertPath(id: string) {
  return `/doctor/alerts/${encodeURIComponent(id)}`;
}

export function isClinicalAlertPath(path: string) {
  return /^\/doctor\/alerts\/[^/]+$/.test(path);
}

export function appointmentPath(id: string) {
  return `/doctor/appointments/${encodeURIComponent(id)}`;
}

export function isAppointmentPath(path: string) {
  return /^\/doctor\/appointments\/[^/]+$/.test(path);
}

export type ReviewSection = "medical-records" | "symptoms";

export function patientReviewPath(patientId: string, section: ReviewSection) {
  return `${patientProfilePath(patientId)}/${section}`;
}

export type CareSection = "clinical-notes" | "treatment";

export function patientCarePath(patientId: string, section: CareSection) {
  return `${patientProfilePath(patientId)}/${section}`;
}
