import type { ClinicalAlert } from "./clinical-alert";
import type { PatientPermission } from "./portal-access";

export type Connectivity = "Connected" | "Offline" | "Unknown" | "No device assigned";
export interface PatientPreview {
  patientId: string;
  name: string;
  cast: string | null;
  device: Connectivity;
  observedAt: string | null;
  review: "Review pending" | "Reviewed";
}
export interface DashboardAlert extends ClinicalAlert { description: string }
export type AlertRow = DashboardAlert & { read: boolean; resolved: boolean };
export interface FollowUp {
  id: string;
  patientId: string;
  startsAt: string;
  type: string;
  status: "Scheduled" | "Confirmed" | "Cancelled" | "Completed" | "Missed";
}
export interface ClinicalActivity {
  id: string;
  patientId: string;
  at: string;
  description: string;
  source: string;
  permission: PatientPermission;
}
export interface DashboardData {
  patients: readonly PatientPreview[];
  alerts: readonly AlertRow[];
  alertHistory: readonly AlertRow[];
  followUps: readonly FollowUp[];
  activity: readonly ClinicalActivity[];
  connectivity: Record<Connectivity, number>;
  metrics: { patients: number; connected: number; critical: number; today: number };
  unread: number;
  asOf: string;
}
export type DashboardMode = "sample" | "empty" | "error";
export type DashboardSnapshot = { status: "loading" | "error" | "denied"; mode: DashboardMode } |
  { status: "ready"; mode: DashboardMode; data: DashboardData };
