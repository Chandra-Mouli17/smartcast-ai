import assert from "node:assert/strict";
import test from "node:test";
import { appointmentSummary, appointmentZone, createAppointments, localDay, upcoming } from "../src/services/appointments.ts";
import { createClinicalDashboard } from "../src/services/clinical-dashboard.ts";
import { authorize } from "../src/services/portal-access.ts";
import { careRelationships } from "../src/data/mock/portal-accounts.ts";
import type { AppointmentCommand, Booking } from "../src/types/appointments.ts";
import type { PortalSession } from "../src/types/portal-access.ts";

const start = new Date("2026-12-26T06:30:00Z");
const patientId = "DEMO-P001";
const doctor: PortalSession = { actor: { role: "doctor", id: "DEMO-D001", status: "active", verification: "verified" },
  expiresAt: start.getTime() + 86400000 };
const patient: PortalSession = { ...doctor, actor: { id: patientId, patientId, role: "patient", status: "active" } };
const slot = { startsAt: "2026-12-26T09:00:00.000Z", endsAt: "2026-12-26T09:30:00.000Z", timezone: appointmentZone() };
const booking: Booking = { ...slot, mode: "In person", location: "Example Clinic", type: "Cast review",
  instructions: "Fictional instructions", purpose: "Fictional visit" };
const create: AppointmentCommand = { patientId, action: "create", confirmed: true, token: "one", booking };
const setup = (session: PortalSession | null = doctor) => createAppointments(session, { now: () => start });

test("appointments enforce ownership, permitted surfaces and verified care relationships", () => {
  const service = setup();
  assert.equal(service.detail("DEMO-F03"), null);
  assert.equal(service.detail("DEMO-F01", "DEMO-P104"), null);
  assert.equal(service.detail("unknown"), null);
  assert.throws(() => service.submit({ ...create, patientId: "DEMO-P103" }), /unavailable/);
  assert.throws(() => service.submit({ ...create, patientId: "DEMO-P101" }), /unavailable/);
  const unverified = setup({ ...doctor, actor: { ...doctor.actor, role: "doctor", verification: "pending" } });
  assert.deepEqual(unverified.rows(), []);
  assert.throws(() => unverified.submit(create), /unavailable/);
  assert.throws(() => setup(patient).submit(create), /unavailable/);
  assert.throws(() => setup(null).submit(create), /unavailable/);
  for (const permission of ["followup.manage", "followup.request"] as const)
    assert.equal(authorize(doctor, { patientId, permission, surface: "patient-view" }, careRelationships, start.getTime()), "denied");
});

test("booking validation checks dates, timezone, location, confirmation and duplicate submissions", () => {
  const service = setup();
  for (const invalid of [{ purpose: "" }, { location: "" }, { startsAt: "invalid" },
    { endsAt: slot.startsAt }, { timezone: "wrong" }, { startsAt: start.toISOString() }]) {
    assert.throws(() => service.submit({ ...create, booking: { ...booking, ...invalid } }));
  }
  assert.throws(() => service.submit({ ...create, confirmed: false }), /Confirm/);
  const id = service.submit(create);
  assert.equal(service.detail(id)?.status, "Confirmed");
  assert.equal(service.detail(id)?.timezone, appointmentZone());
  assert.equal(localDay(slot.startsAt), new Date(slot.startsAt).toLocaleDateString("sv-SE"));
  assert.throws(() => service.submit(create), /Duplicate/);
  assert.throws(() => service.submit({ ...create, token: "same-patient" }), /overlaps/);
  assert.throws(() => service.submit({ ...create, patientId: "DEMO-P104", token: "same-doctor" }), /overlaps/);
  const next = service.submit({ ...create, token: "adjacent", booking: { ...booking, startsAt: slot.endsAt, endsAt: "2026-12-26T10:00:00.000Z" } });
  assert.ok(service.detail(next));
});

test("patient requests remain pending and withdrawal preserves the confirmed slot", () => {
  const service = setup(patient);
  const id = service.submit({ ...create, action: "request" });
  const request = service.detail(id)!;
  assert.equal(request.status, "Requested");
  assert.equal(request.instructions, "");
  assert.equal(upcoming(request, start.getTime()), false);
  assert.throws(() => service.submit({ ...create, id, action: "accept", version: 1, token: "accept" }), /unavailable/);
  const original = service.detail("DEMO-F01")!;
  const change = { ...create, action: "request-change", id: original.id, version: 1, token: "change", reason: "Example", slot } as const;
  service.submit(change);
  assert.equal(service.detail(original.id)?.startsAt, original.startsAt);
  assert.equal(service.detail(original.id)?.proposed?.startsAt, slot.startsAt);
  assert.equal(service.detail(original.id)?.history.length, 0);
  service.submit({ ...change, action: "withdraw", token: "withdraw", version: 2 });
  assert.equal(service.detail(original.id)?.status, "Confirmed");
  assert.equal(service.detail(original.id)?.proposed, null);
  service.submit({ ...change, action: "request-cancel", token: "cancel", version: 3 });
  assert.equal(service.detail(original.id)?.status, "Cancellation requested");
  assert.equal(setup().detail(original.id)?.status, "Confirmed");
});

test("accept and decline preserve history and reject stale or invalid transitions", () => {
  const service = setup();
  const request = service.detail("DEMO-R01")!;
  const accept = { ...create, action: "accept", version: request.version, id: request.id } as const;
  service.submit(accept);
  assert.equal(service.detail(request.id)?.status, "Confirmed");
  assert.throws(() => service.submit({ ...accept, token: "again" }), /changed/);
  assert.throws(() => service.submit({ ...accept, token: "again", version: 2 }), /unavailable/);
  const change = service.detail("DEMO-F02")!;
  service.submit({ ...accept, patientId: change.patientId, id: change.id, token: "change" });
  assert.equal(service.detail(change.id)?.startsAt, change.proposed?.startsAt);
  assert.equal(service.detail(change.id)?.history[0]?.previousSlot?.startsAt, change.startsAt);
  const decline = setup();
  decline.submit({ ...accept, action: "decline", reason: "Fictional reason" });
  assert.equal(decline.detail(request.id)?.status, "Declined");
  assert.equal(decline.detail(change.id)?.startsAt, change.startsAt);
});

test("dashboard, timeline and notices track session changes while Patient View stays on baseline", () => {
  const workspace = createClinicalDashboard(doctor, { now: () => start });
  const service = workspace.appointments;
  const id = service.submit(create);
  const original = service.detail(id)!;
  const action = { ...create, id, action: "reschedule", token: "change", version: 1, reason: "Fictional change",
    slot: { ...slot, startsAt: slot.endsAt, endsAt: "2026-12-26T10:00:00.000Z" } } as const;
  service.submit(action);
  const notice = service.notices().find(item => item.appointmentId === id)!;
  assert.equal(notice.title, "Schedule change confirmed");
  assert.equal(service.markRead(notice.id), true);
  assert.equal(service.detail(id)?.status, "Confirmed");
  assert.equal(service.detail(id)?.history[1]?.previousSlot?.startsAt, original.startsAt);
  assert.equal(workspace.patientView(patientId)?.appointments.some(item => item.id === id), false);
  assert.equal(appointmentSummary(service.rows(), start).upcoming, 3);
  service.submit({ ...action, action: "cancel", token: "cancel", version: 2 });
  assert.equal(appointmentSummary(service.rows(), start).upcoming, 2);
  const events = workspace.timeline(patientId)!.events;
  assert.deepEqual(events.filter(item => item.appointmentId === id).map(item => item.title),
    ["Appointment confirmed", "Appointment rescheduled", "Appointment cancelled"]);
  assert.deepEqual(workspace.timeline(patientId)?.events, events);
  assert.doesNotMatch(JSON.stringify(events), /Fictional change/);
  assert.equal(workspace.care.notes(patientId)?.rows.length, 0);
  assert.equal(workspace.care.treatment(patientId)?.history.length, 0);
  workspace.dispose();
  assert.equal(service.detail(id), null);
});

test("time passing leaves status intact until an explicit completion or missed action", () => {
  let now = start;
  for (const action of ["complete", "miss"] as const) {
    now = start;
    const service = createAppointments(doctor, { now: () => now });
    const command = { ...create, action, id: "DEMO-F01", version: 1 } as const;
    assert.throws(() => service.submit(command), /unavailable/);
    now = new Date(start.getTime() + 3600000);
    assert.equal(service.detail(command.id)?.status, "Confirmed");
    service.submit({ ...command, requiresFollowUp: true });
    assert.equal(appointmentSummary(service.rows(), now).followUps, 1);
    assert.equal(service.detail(command.id)?.status, action === "complete" ? "Completed" : "Missed");
    now = new Date(doctor.expiresAt);
    assert.deepEqual(service.rows(), []);
    assert.deepEqual(service.notices(), []);
    assert.throws(() => service.submit(create), /unavailable/);
  }
});
