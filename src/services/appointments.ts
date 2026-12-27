import { clinicalFixtures } from "../data/mock/clinical-dashboard.ts";
import { samplePatientReference } from "../data/mock/accounts.ts";
import { careRelationships, demoPatient, sampleDoctors } from "../data/mock/portal-accounts.ts";
import { appointmentTypes, type Appointment, type AppointmentAction, type AppointmentCommand, type AppointmentNotice,
  type Revision, type Slot } from "../types/appointments.ts";
import type { FollowUp } from "../types/clinical-dashboard.ts";
import type { CareRelationship, PortalSession } from "../types/portal-access.ts";
import { authorize } from "./portal-access.ts";
import { localInputTime } from "./symptom-diary.ts";

export const booked = (row: Appointment) => ["Confirmed", "Rescheduling requested", "Cancellation requested"].includes(row.status);
export const pending = (row: Appointment) => ["Requested", "Rescheduling requested", "Cancellation requested"].includes(row.status);
export const upcoming = (row: Appointment, now: number) => booked(row) && Date.parse(row.startsAt) >= now;
export const localDay = (value: string) => localInputTime(new Date(value)).slice(0, 10);
export const appointmentZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

export const actionLabels: Record<AppointmentAction, string> = {
  create: "Create appointment", request: "Request appointment", accept: "Accept request", decline: "Decline request",
  reschedule: "Reschedule appointment", cancel: "Cancel appointment", complete: "Mark completed", miss: "Mark missed",
  "request-change": "Request rescheduling", "request-cancel": "Request cancellation", withdraw: "Withdraw request",
};
const unavailable = "Appointment unavailable.";
const patientActions = ["request", "request-change", "request-cancel", "withdraw"];
const slotOf = ({ startsAt, endsAt, timezone }: Slot) => ({ startsAt, endsAt, timezone });

function validateSlot(slot: Slot | undefined, now: number) {
  if (!slot) throw new Error("Enter a start and end time.");
  const start = new Date(slot.startsAt);
  const end = new Date(slot.endsAt);
  if (![start, end].every(time => Number.isFinite(time.getTime())) || start.toISOString() !== slot.startsAt ||
    end.toISOString() !== slot.endsAt || slot.timezone !== appointmentZone()) throw new Error("Enter valid local dates and times.");
  if (start.getTime() <= now) throw new Error("Choose a future start time.");
  if (end <= start) throw new Error("End time must be after the start time.");
  return slotOf(slot);
}

function baseline(followUps: readonly FollowUp[], anchor: Date) {
  const clinicianId = sampleDoctors[0].id;
  const rows: Appointment[] = [];
  for (const item of followUps) {
    const type = appointmentTypes.find(value => value === item.type) ?? "Other consultation";
    const startsAt = item.startsAt;
    const endsAt = new Date(Date.parse(startsAt) + 30 * 60_000).toISOString();
    const createdAt = new Date(anchor.getTime() - 86400000).toISOString();
    rows.push({ ...item, type, status: item.status === "Scheduled" ? "Confirmed" : item.status,
      clinicianId, purpose: item.type, mode: "In person", location: "Example Clinic", instructions: "",
      startsAt, endsAt, timezone: appointmentZone(), createdAt, updatedAt: createdAt, version: 1,
      history: [], proposed: null, requestReason: "", requiresFollowUp: false });
  }
  const sample = rows.find(row => row.id === "DEMO-F01");
  if (sample) {
    const start = new Date(anchor);
    start.setDate(start.getDate() + 2);
    start.setHours(11, 0, 0, 0);
    rows.push({ ...sample, id: "DEMO-R01", status: "Requested", type: "Routine follow-up",
      startsAt: start.toISOString(), endsAt: new Date(start.getTime() + 1800000).toISOString(),
      purpose: "Fictional follow-up request", requestReason: "Requested a follow-up visit." });
  }
  const change = rows.find(row => row.id === "DEMO-F02");
  if (change) {
    const start = new Date(change.startsAt);
    start.setHours(14, 0, 0, 0);
    change.status = "Rescheduling requested";
    change.requestReason = "Requested an afternoon visit.";
    change.proposed = { startsAt: start.toISOString(), endsAt: new Date(start.getTime() + 1800000).toISOString(),
      timezone: change.timezone };
  }
  return rows;
}

export function createAppointments(session: PortalSession | null, {
  now = () => new Date(), active = () => true, relationships = careRelationships, followUps, preview = false,
}: { now?: () => Date; active?: () => boolean; relationships?: readonly CareRelationship[];
  followUps?: readonly FollowUp[]; preview?: boolean } = {}) {
  const anchor = now();
  const initial = baseline(followUps ?? clinicalFixtures(anchor).followUps, anchor);
  const records = new Map(initial.map(row => [row.id, row]));
  const tokens = new Set<string>();
  const read = new Set<string>();
  const listeners = new Set<() => void>();
  let revision = 0;
  const doctor = session?.actor.role === "doctor";
  function allowed(patientId: string, write = false) {
    if (!active() || !demoPatient(patientId)) return false;
    if (!session) return preview && !write && patientId === samplePatientReference;
    const time = now().getTime();
    const permission = write ? doctor ? "followup.manage" : "followup.request" : "followup.read";
    return authorize(session, { patientId, permission }, relationships, time) === "allowed" &&
      (!doctor || authorize(session, { patientId, permission: "patients.read", surface: "clinical" }, relationships, time) === "allowed");
  }
  const owns = (row: Appointment) => allowed(row.patientId) && (!doctor || row.clinicianId === session?.actor.id);
  function rows(patientId?: string) {
    return [...records.values()].filter(row => (patientId === undefined || row.patientId === patientId) && owns(row))
      .map(row => structuredClone(doctor ? row : { ...row, history: [] }))
      .sort((a, b) => a.startsAt.localeCompare(b.startsAt) || a.id.localeCompare(b.id));
  }
  function publish() { revision++; listeners.forEach(listener => listener()); }
  function checkConflict(slot: Slot, patientId: string, clinicianId: string, skip?: string) {
    if (rows().some(row => row.id !== skip && booked(row) && (row.patientId === patientId || row.clinicianId === clinicianId)
      && row.startsAt < slot.endsAt && slot.startsAt < row.endsAt)) throw new Error("This time overlaps a confirmed appointment.");
  }
  function notices() {
    const result: AppointmentNotice[] = [];
    for (const row of rows()) {
      const latest = records.get(row.id)?.history.at(-1);
      const title = latest?.action === "decline" ? "Request declined" : latest?.action === "withdraw" ? "Request withdrawn" :
        row.status === "Requested" ? "Appointment requested" : row.status === "Rescheduling requested" ?
        "Rescheduling requested" : row.status === "Cancellation requested" ? "Cancellation requested" :
        row.status === "Cancelled" ? "Appointment cancelled" : row.status === "Confirmed" ?
          latest && latest.previous !== null && latest.previous !== "Requested" ? "Schedule change confirmed" : "Appointment confirmed" : "";
      if (title) {
        const id = row.id + "-notice-" + row.version;
        result.push({ id, appointmentId: row.id, patientId: row.patientId, title, read: read.has(id) });
      }
    }
    return result;
  }
  function submit(input: AppointmentCommand) {
    const { patientId, action, id } = input;
    if (!session || !allowed(patientId, true) || patientActions.includes(action) === doctor) throw new Error(unavailable);
    if (input.confirmed !== true) throw new Error("Confirm the appointment action.");
    if (!input.token?.trim() || tokens.has(input.token)) throw new Error("Duplicate or missing submission.");
    const clock = now();
    const at = clock.toISOString();
    const reason = input.reason?.trim() ?? "";
    if (reason.length > 500 || (["reschedule", "request-change", "request-cancel", "cancel", "decline"].includes(action) && !reason))
      throw new Error("Enter a reason of 1 to 500 characters.");
    const old = id ? records.get(id) : undefined;
    let next: Appointment;
    if (action === "create" || action === "request") {
      const booking = input.booking;
      if (id || !booking || !appointmentTypes.includes(booking.type) || !booking.purpose.trim() ||
        !["In person", "Remote"].includes(booking.mode) || (booking.mode === "In person" && !booking.location.trim()))
        throw new Error("Enter the appointment type, purpose, mode and required location.");
      if (booking.purpose.length > 240 || booking.location.length > 120 || booking.instructions.length > 500)
        throw new Error("Check the length of the appointment fields.");
      const clinicianId = doctor ? session.actor.id : sampleDoctors[0].id;
      const links = relationships.filter(link => link.patientId === patientId && link.doctorId === clinicianId);
      if (links.length !== 1 || links[0]?.status !== "active")
        throw new Error(unavailable);
      const slot = validateSlot(booking, clock.getTime());
      checkConflict(slot, patientId, clinicianId);
      next = { ...slot, type: booking.type, purpose: booking.purpose.trim(), mode: booking.mode,
        location: booking.mode === "Remote" ? "" : booking.location.trim(), instructions: doctor ? booking.instructions.trim() : "",
        id: "DEMO-AP" + (records.size + 1), patientId, clinicianId, createdAt: at, updatedAt: at, version: 0,
        status: doctor ? "Confirmed" : "Requested", history: [], proposed: null, requestReason: "", requiresFollowUp: false };
    } else {
      if (!old || old.patientId !== patientId || !owns(old)) throw new Error(unavailable);
      if (old.version !== input.version) throw new Error("This appointment changed. Reopen it and try again.");
      next = { ...old };
      const status = old.status;
      const future = Date.parse(old.startsAt) > clock.getTime();
      if (action === "accept" && pending(old)) {
        if (status === "Cancellation requested") next.status = "Cancelled";
        else {
          const slot = validateSlot(old.proposed ?? old, clock.getTime());
          checkConflict(slot, patientId, old.clinicianId, old.id);
          next = { ...next, ...slot, status: "Confirmed" };
        }
      } else if ((action === "decline" || action === "withdraw") && pending(old)) {
        next.status = status === "Requested" ? action === "decline" ? "Declined" : "Cancelled" : "Confirmed";
      } else if (action === "cancel" && status === "Confirmed") next.status = "Cancelled";
      else if ((action === "complete" || action === "miss") && status === "Confirmed" && !future) {
        next.status = action === "complete" ? "Completed" : "Missed";
        next.requiresFollowUp = input.requiresFollowUp === true;
      }
      else if (action === "request-cancel" && status === "Confirmed" && future) next.status = "Cancellation requested";
      else if ((action === "reschedule" || action === "request-change") && status === "Confirmed" && future) {
        const slot = validateSlot(input.slot, clock.getTime());
        if (slot.startsAt === old.startsAt && slot.endsAt === old.endsAt) throw new Error("Choose a different time.");
        checkConflict(slot, patientId, old.clinicianId, old.id);
        if (action === "request-change") { next.status = "Rescheduling requested"; next.proposed = slot; }
        else next = { ...next, ...slot };
      } else throw new Error("This action is unavailable for the current appointment.");
      if (!pending(next)) next.proposed = null;
      next.requestReason = pending(next) ? reason : "";
    }
    next.version++;
    next.updatedAt = at;
    const change: Revision = { id: next.id + "-v" + next.version, action, actorId: session.actor.id, at,
      previous: old?.status ?? null, status: next.status, slot: slotOf(next.proposed ?? next), reason,
      ...(old ? { previousSlot: slotOf(old) } : {}) };
    next.history = [...next.history, change];
    records.set(next.id, next);
    tokens.add(input.token);
    publish();
    return next.id;
  }
  return {
    rows, notices, submit, now, canManage: (patientId: string) => allowed(patientId, true),
    patientBaseline(patientId: string) {
      if (!doctor || !allowed(patientId) || authorize(session, { permission: "patient-view.read", patientId, surface: "patient-view" },
        relationships, now().getTime()) !== "allowed" || authorize(session, { permission: "followup.read", patientId, surface: "patient-view" },
        relationships, now().getTime()) !== "allowed") return [];
      return initial.filter(row => row.patientId === patientId && owns(row)).map(row => structuredClone({ ...row, history: [] }));
    },
    detail: (id: string, patientId?: string) => rows(patientId).find(row => row.id === id) ?? null,
    markRead(id: string) {
      if (!notices().some(item => item.id === id)) return false;
      read.add(id);
      publish();
      return true;
    },
    subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; },
    snapshot: () => revision,
    clear() {
      records.clear();
      for (const row of initial) records.set(row.id, row);
      tokens.clear();
      read.clear();
      publish();
    },
  };
}

export function appointmentSummary(rows: readonly Appointment[], clock: Date) {
  const time = clock.getTime();
  const today = localInputTime(clock).slice(0, 10);
  return {
    today: rows.filter(row => booked(row) && localDay(row.startsAt) === today).length,
    upcoming: rows.filter(row => upcoming(row, time)).length,
    pending: rows.filter(pending).length,
    completed: rows.filter(row => row.status === "Completed").length,
    followUps: rows.filter(row => row.requiresFollowUp).length,
  };
}
