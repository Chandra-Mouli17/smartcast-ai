import type { ClinicalAlert } from "../types/clinical-alert.ts";
import type { AccessDecision, AccessRequest, CareRelationship, Permission, PortalRole, PortalSession } from "../types/portal-access.ts";

const permissions: Record<PortalRole, readonly Permission[]> = {
  patient: ["medical.read", "telemetry.read", "records.read", "records.manage", "diary.read", "diary.manage",
    "treatment.read", "followup.read", "followup.request", "alerts.receive"],
  doctor: ["doctor.enter", "patients.read", "reports.read", "reports.export", "medical.read", "records.read", "diary.read", "telemetry.read",
    "observations.create", "treatment.read", "treatment.manage", "followup.read", "followup.manage",
    "alerts.read", "alerts.receive", "alerts.acknowledge", "alerts.review", "alerts.escalate", "alerts.resolve",
    "patient-view.read", "notes.read", "notes.create",
    "notes.draft", "notes.finalize", "notes.amend", "cast-events.create", "timeline.read"],
  admin: ["doctors.verify", "accounts.govern", "relationships.manage", "devices.register", "audit.review"],
};

const patientView = new Set<Permission>(["patient-view.read", "medical.read", "records.read", "diary.read",
  "telemetry.read", "treatment.read", "followup.read"]);

export function hasPermission(role: PortalRole, permission: Permission) {
  return Object.hasOwn(permissions, role) && permissions[role].includes(permission);
}

/** The caller supplies a session resolved by the identity adapter and trusted resource ownership. */
export function authorize(session: PortalSession | null, request: AccessRequest,
  relationships: readonly CareRelationship[] = [], now = Date.now()): AccessDecision {
  if (!session) return "sign-in";
  if (!Number.isFinite(session.expiresAt) || session.expiresAt <= now) return "expired";
  const { actor } = session;
  if (!actor.id || actor.status !== "active" || !hasPermission(actor.role, request.permission)) return "denied";
  if (actor.role === "doctor" && actor.verification !== "verified") return "denied";
  if (!("patientId" in request)) {
    return request.permission === "doctor.enter" || actor.role === "admin" ? "allowed" : "denied";
  }
  if (!request.patientId || (request.surface !== undefined && request.surface !== "clinical" && request.surface !== "patient-view")) return "denied";
  if (request.surface === "clinical" && actor.role !== "doctor") return "denied";
  if (request.surface === "patient-view" && (actor.role !== "doctor" || !patientView.has(request.permission))) return "denied";
  if (actor.role === "patient") return actor.patientId === request.patientId ? "allowed" : "denied";
  if (actor.role !== "doctor") return "denied";
  const matches = relationships.filter(link => link.doctorId === actor.id && link.patientId === request.patientId);
  return matches.length === 1 && matches[0]?.status === "active" ? "allowed" : "denied";
}

export function authorizeAlert(session: PortalSession | null, alert: ClinicalAlert, action: "receive" | "acknowledge",
  relationships: readonly CareRelationship[] = [], now = Date.now()): AccessDecision {
  if (action !== "receive" && action !== "acknowledge") return "denied";
  const decision = authorize(session, {
    permission: action === "acknowledge" ? "alerts.acknowledge" : "alerts.receive", patientId: alert.patientId,
  }, relationships, now);
  if (decision !== "allowed") return decision;
  const actor = session?.actor;
  return actor && alert.recipients.some(recipient => recipient.accountId === actor.id && recipient.audience === actor.role)
    ? "allowed" : "denied";
}
