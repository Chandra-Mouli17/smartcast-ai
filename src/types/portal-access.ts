export type PortalRole = "patient" | "doctor" | "admin";
export type AccountStatus = "active" | "suspended";
export type DoctorVerification = "pending" | "verified" | "suspended";

type Account = { readonly id: string; readonly status: AccountStatus };
export type PortalActor = Account & (
  | { readonly role: "patient"; readonly patientId: string }
  | { readonly role: "doctor"; readonly verification: DoctorVerification }
  | { readonly role: "admin" }
);

export interface PortalSession {
  readonly actor: PortalActor;
  readonly expiresAt: number;
}

export interface CareRelationship {
  readonly doctorId: string;
  readonly patientId: string;
  readonly status: "pending" | "active" | "revoked";
}

export type PatientPermission = "reports.read" | "reports.export" | "medical.read" | "telemetry.read" | "records.read" | "records.manage" |
  "diary.read" | "diary.manage" | "treatment.read" | "treatment.manage" | "followup.read" | "followup.manage" | "followup.request" |
  "patients.read" | "observations.create" | "alerts.read" | "alerts.receive" | "alerts.acknowledge" | "alerts.review" |
  "alerts.escalate" | "alerts.resolve" | "patient-view.read" |
  "notes.read" | "notes.create" | "notes.draft" | "notes.finalize" | "notes.amend" | "cast-events.create" | "timeline.read";
export type GovernancePermission = "doctors.verify" | "accounts.govern" | "relationships.manage" | "devices.register" | "audit.review";
export type Permission = PatientPermission | GovernancePermission | "doctor.enter";
export type AccessRequest =
  | { readonly permission: GovernancePermission | "doctor.enter" }
  | { readonly permission: PatientPermission; readonly patientId: string; readonly surface?: "clinical" | "patient-view" };

export type AccessDecision = "allowed" | "sign-in" | "expired" | "denied";
