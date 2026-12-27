import { escalationClinician } from "../data/mock/portal-accounts.ts";
import type { AlertAction, AlertCommand, AlertPhase, AlertStep } from "../types/clinical-alert.ts";
import type { AlertRow, DashboardAlert } from "../types/clinical-dashboard.ts";
import type { CareRelationship, PatientPermission, PortalSession } from "../types/portal-access.ts";
import { authorize, authorizeAlert } from "./portal-access.ts";
import { localInputTime } from "./symptom-diary.ts";

export const actionLabels: Record<AlertStep, string> = {
  acknowledge: "Alert acknowledged", review: "Clinical review recorded",
  escalate: "Escalation requested", resolve: "Alert resolved",
};

export function phase(alert: DashboardAlert): AlertPhase {
  if (alert.resolutions.at(-1)?.outcome === "resolved") return "Resolved";
  if (alert.review.status !== "pending") return "Under review";
  return alert.acknowledgment.status === "acknowledged" ? "Acknowledged" : "New";
}

function initialHistory(alert: DashboardAlert) {
  const history: AlertAction[] = [];
  function append(step: AlertStep, action: { actorId: string; at: string }, resulting: AlertPhase) {
    history.push({ id: `${alert.id}-${step}`, alertId: alert.id, patientId: alert.patientId,
      actorId: action.actorId, at: action.at, step, previous: history.at(-1)?.resulting ?? "New", resulting, note: "" });
  }
  if (alert.acknowledgment.status === "acknowledged") append("acknowledge", alert.acknowledgment, "Acknowledged");
  if (alert.review.status !== "pending") append("review", alert.review, "Under review");
  for (const resolution of alert.resolutions) {
    if (resolution.outcome === "resolved") append("resolve", resolution, "Resolved");
  }
  return history;
}

const permissions: Record<AlertStep, PatientPermission> = {
  acknowledge: "alerts.acknowledge", review: "alerts.review", escalate: "alerts.escalate", resolve: "alerts.resolve",
};
const denied = "Alert unavailable.";

export function createClinicalAlerts(session: PortalSession | null, relationships: readonly CareRelationship[],
  active: () => boolean, now: () => Date, fixtures: readonly DashboardAlert[], archive: readonly DashboardAlert[]) {
  const records = new Map<string, DashboardAlert>();
  const read = new Set<string>();
  const tokens = new Set<string>();
  function clear() {
    records.clear();
    read.clear();
    tokens.clear();
    for (const alert of [...fixtures, ...archive]) records.set(alert.id, { ...alert, history: initialHistory(alert) });
    for (const alert of archive) read.add(alert.id);
  }
  clear();
  function allowed(row: DashboardAlert, permission: PatientPermission, time: number) {
    return active() && authorize(session, { permission: "patients.read", patientId: row.patientId, surface: "clinical" },
      relationships, time) === "allowed" && authorize(session, { permission, patientId: row.patientId, surface: "clinical" },
      relationships, time) === "allowed" && authorizeAlert(session, row, "receive", relationships, time) === "allowed";
  }
  function rows(patientId?: string): AlertRow[] {
    if (!active()) { clear(); return []; }
    const time = now().getTime();
    return [...records.values()].filter(row => (patientId === undefined || row.patientId === patientId) && allowed(row, "alerts.read", time))
      .map(row => ({ ...structuredClone(row), read: read.has(row.id), resolved: phase(row) === "Resolved" }))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }
  function recipient(row: DashboardAlert, time: number) {
    if (!allowed(row, "alerts.escalate", time) || session?.actor.id === escalationClinician.id) return null;
    const eligible = authorize({ actor: escalationClinician, expiresAt: session!.expiresAt },
      { permission: "alerts.receive", patientId: row.patientId, surface: "clinical" }, relationships, time);
    return eligible === "allowed" ? escalationClinician : null;
  }
  return {
    clear, rows,
    detail(id: string, patientId?: string) {
      const alert = rows(patientId).find(row => row.id === id);
      return alert ? { alert, recipient: recipient(alert, now().getTime()), actorId: session!.actor.id } : null;
    },
    markRead(id?: string) {
      const available = rows().filter(row => id === undefined || row.id === id);
      for (const row of available) read.add(row.id);
      return available.length > 0;
    },
    submit(command: AlertCommand) {
      const row = records.get(command.alertId);
      const clock = now();
      if (!row || row.patientId !== command.patientId || !allowed(row, "alerts.read", clock.getTime()) ||
        !Object.hasOwn(permissions, command.step) || !allowed(row, permissions[command.step], clock.getTime())) throw new Error(denied);
      if (!command.token?.trim() || tokens.has(command.token)) throw new Error("Duplicate or missing submission.");
      const history = row.history ?? [];
      if (command.version !== history.length) throw new Error("This alert has changed. Reopen it and try again.");
      if (command.confirmed !== true) throw new Error("Confirm the action to continue.");
      const previous = phase(row);
      const step = command.step;
      if (previous === "Resolved" || (step === "acknowledge" && previous !== "New") ||
        (step === "review" && previous !== "Acknowledged" && previous !== "Under review") ||
        (step === "resolve" && (previous !== "Under review" || !history.some(item => item.step === "review" && item.note))) ||
        (step === "escalate" && row.escalations.length)) throw new Error("This action is unavailable for the current alert.");
      const note = command.note.trim();
      if (step !== "acknowledge" && (!note || note.length > 1000)) throw new Error("Enter a note or reason of 1 to 1,000 characters.");
      const actorId = session!.actor.id;
      const at = clock.toISOString();
      const action: AlertAction = { id: `${row.id}-action-${history.length + 1}`, alertId: row.id, patientId: row.patientId,
        actorId, at, step, previous, resulting: previous, note: step === "acknowledge" ? "" : note };
      let next = row;
      if (step === "acknowledge") next = { ...row, acknowledgment: { status: "acknowledged", actorId, at } };
      if (step === "review") next = { ...row, review: { status: "in-review", actorId, at } };
      if (step === "resolve") next = { ...row, review: { status: "reviewed", actorId, at },
        resolutions: [...row.resolutions, { actorId, at, outcome: "resolved", reasonCode: "documented-review" }] };
      if (step === "escalate") {
        const target = recipient(row, clock.getTime());
        if (!target || target.id !== command.recipientId) throw new Error("No authorized escalation recipient is available.");
        action.recipientId = target.id;
        action.delivery = { channel: "in-app", status: "delivered", updatedAt: at, attempt: 1 };
        next = { ...row, escalations: [...row.escalations, { actorId, at, recipientId: target.id, reasonCode: "manual-request" }] };
      }
      action.resulting = phase(next);
      records.set(row.id, { ...next, history: [...history, action] });
      tokens.add(command.token);
    },
  };
}

export const alertFilters = { search: "", patient: "", severity: "", status: "", from: "", through: "", order: "priority" };
export function filterAlerts(rows: readonly AlertRow[], filters: typeof alertFilters, name: (id: string) => string) {
  const term = filters.search.trim().toLowerCase();
  const priority = (row: AlertRow) => row.resolved ? 2 : row.severity === "critical" ? 0 : 1;
  return rows.filter(row => {
    const day = localInputTime(new Date(row.observations[0]?.observedAt ?? row.createdAt)).slice(0, 10);
    return (!filters.patient || row.patientId === filters.patient) && (!filters.severity || row.severity === filters.severity)
      && (!filters.status || (filters.status === "Escalated" ? row.escalations.length > 0 : phase(row) === filters.status))
      && (!filters.from || day >= filters.from) && (!filters.through || day <= filters.through)
      && [row.description, row.id, row.patientId, name(row.patientId)].some(value => value.toLowerCase().includes(term));
  }).sort((a, b) => (filters.order === "priority" ? priority(a) - priority(b) : 0)
    || (filters.order === "oldest" ? 1 : -1) * a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
}
