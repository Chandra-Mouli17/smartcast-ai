"use client";

import { useState } from "react";
import { Checkbox, Input, Select, Textarea } from "@/components/ui/primitives";
import { appointmentZone, type createAppointments } from "@/services/appointments";
import { localInputTime } from "@/services/symptom-diary";
import { appointmentTypes, type Appointment, type AppointmentAction, type Booking } from "@/types/appointments";
import { CareForm, field, utcInput } from "./care-form";

export const actionLabels: Record<AppointmentAction, string> = {
  create: "Create appointment", request: "Request appointment", accept: "Accept request", decline: "Decline request",
  reschedule: "Reschedule appointment", cancel: "Cancel appointment", complete: "Mark completed", miss: "Mark missed",
  "request-change": "Request rescheduling", "request-cancel": "Request cancellation", withdraw: "Withdraw request",
};

export function AppointmentEditor({ service, action, row, patients, patientId, finish, close }: {
  service: ReturnType<typeof createAppointments>; action: AppointmentAction; row?: Appointment;
  patients?: readonly { patientId: string; name: string }[]; patientId: string;
  finish: (id: string) => void; close: () => void;
}) {
  const [mode, setMode] = useState("In person");
  const newBooking = action === "create" || action === "request";
  const change = action === "reschedule" || action === "request-change";
  const reason = ["reschedule", "request-change", "request-cancel", "cancel", "decline"].includes(action);
  const zone = appointmentZone();
  const date = row ? new Date(row.startsAt) : new Date(service.now().getTime() + 86400000);
  const end = row ? new Date(row.endsAt) : new Date(date.getTime() + 1800000);
  return <CareForm label="Review appointment action" confirmation={actionLabels[action] + "? This change applies only to this demo session."}
    cancel={close} onSave={(token, data) => {
      const slot = { startsAt: utcInput(data, "start"), endsAt: utcInput(data, "end"), timezone: zone };
      const booking: Booking = { ...slot, type: field(data, "type") as Booking["type"], purpose: field(data, "purpose"),
        mode: mode as Booking["mode"], location: field(data, "location"), instructions: field(data, "instructions") };
      const id = service.submit({ action, patientId: patients ? field(data, "patient") : patientId,
        ...(row ? { id: row.id, version: row.version } : {}), ...(newBooking ? { booking } : {}),
        ...(change ? { slot } : {}), reason: field(data, "reason"), requiresFollowUp: data.has("followup"), confirmed: true, token });
      finish(id);
    }}>
    {patients && <Select label="Patient (required)" name="patient" defaultValue={patientId} required>
      <option value="" disabled>Select patient</option>
      {patients.map(item => <option value={item.patientId} key={item.patientId}>{item.name} · {item.patientId}</option>)}
    </Select>}
    {newBooking && <div className="review-fields">
      <Select label="Appointment type (required)" name="type" defaultValue="" required>
        <option value="" disabled>Select type</option>{appointmentTypes.map(type => <option key={type}>{type}</option>)}
      </Select>
      <Select label="Consultation mode" value={mode} onChange={event => setMode(event.target.value)}>
        <option>In person</option><option>Remote</option>
      </Select>
      {mode === "In person" && <Input label="Location (required)" name="location" maxLength={120} required />}
      <Input label="Purpose (required)" name="purpose" maxLength={240} required />
    </div>}
    {(newBooking || change) && <>
      <p className="muted">Local time · {zone}. Availability checks cover this fictional schedule only.</p>
      <div className="review-fields">
        <Input label="Start (required)" name="start" type="datetime-local" defaultValue={localInputTime(date)} required />
        <Input label="End (required)" name="end" type="datetime-local" defaultValue={localInputTime(end)} required />
      </div>
    </>}
    {action === "create" && <Textarea label="Patient-visible instructions" name="instructions" maxLength={500} rows={3} />}
    {(action === "complete" || action === "miss") && <Checkbox name="followup" label="Follow-up required" />}
    {reason && <Textarea label="Reason (required)" name="reason" maxLength={500} rows={3} required />}
    {action === "request-change" && <p>Your confirmed time stays in place until the change is accepted.</p>}
  </CareForm>;
}
