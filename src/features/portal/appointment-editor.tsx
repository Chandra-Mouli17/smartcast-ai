"use client";

import { Text, useCopy } from "@/components/ui/language-provider";
import { useState } from "react";
import { Checkbox, Input, Select, Textarea } from "@/components/ui/primitives";
import { actionLabels, appointmentZone, type createAppointments } from "@/services/appointments";
import { localInputTime } from "@/services/symptom-diary";
import { appointmentTypes, type Appointment, type AppointmentAction, type Booking } from "@/types/appointments";
import { CareForm, field, utcInput } from "./care-form";

export function AppointmentEditor({ service, action, row, patients, patientId, finish, close }: {
  service: ReturnType<typeof createAppointments>; action: AppointmentAction; row?: Appointment;
  patients?: readonly { patientId: string; name: string }[]; patientId: string;
  finish: (id: string) => void; close: () => void;
}) {
  const copy = useCopy();
  const [mode, setMode] = useState("In person");
  const newBooking = action === "create" || action === "request";
  const change = action === "reschedule" || action === "request-change";
  const reason = ["reschedule", "request-change", "request-cancel", "cancel", "decline"].includes(action);
  const zone = appointmentZone();
  const date = row ? new Date(row.startsAt) : new Date(service.now().getTime() + 86400000);
  const end = row ? new Date(row.endsAt) : new Date(date.getTime() + 1800000);
  return <CareForm label={copy("Review appointment action")} confirmation={copy("{action}? This change applies only to this demo session.", { action: copy(actionLabels[action]) })}
    cancel={close} onSave={(token, data) => {
      const slot = { startsAt: utcInput(data, "start"), endsAt: utcInput(data, "end"), timezone: zone };
      const booking: Booking = { ...slot, type: field(data, "type") as Booking["type"], purpose: field(data, "purpose"),
        mode: mode as Booking["mode"], location: field(data, "location"), instructions: field(data, "instructions") };
      const id = service.submit({ action, patientId: patients ? field(data, "patient") : patientId,
        ...(row ? { id: row.id, version: row.version } : {}), ...(newBooking ? { booking } : {}),
        ...(change ? { slot } : {}), reason: field(data, "reason"), requiresFollowUp: data.has("followup"), confirmed: true, token });
      finish(id);
    }}>
    {patients && <Select label={copy("Patient (required)")} name="patient" defaultValue={patientId} required>
      <option value="" disabled><Text id="common.select_patient" /></option>
      {patients.map(item => <option value={item.patientId} key={item.patientId}>{item.name} · {item.patientId}</option>)}
    </Select>}
    {newBooking && <div className="review-fields">
      <Select label={copy("Appointment type (required)")} name="type" defaultValue="" required>
        <option value="" disabled><Text id="appointments.select_type" /></option>{appointmentTypes.map(type => <option key={type} value={type}>{copy(type)}</option>)}
      </Select>
      <Select label={copy("Consultation mode")} value={mode} onChange={event => setMode(event.target.value)}>
        <option value="In person"><Text id="appointments.in_person" /></option><option value="Remote"><Text id="appointments.remote" /></option>
      </Select>
      {mode === "In person" && <Input label={copy("Location (required)")} name="location" maxLength={120} required />}
      <Input label={copy("Purpose (required)")} name="purpose" maxLength={240} required />
    </div>}
    {(newBooking || change) && <>
      <p className="muted"><Text id="monitoring.local_time" /> · {zone}. <Text id="statusUI.availability_checks_cover_this_fictional_schedule_only" /></p>
      <div className="review-fields">
        <Input label={copy("Start (required)")} name="start" type="datetime-local" defaultValue={localInputTime(date)} required />
        <Input label={copy("End (required)")} name="end" type="datetime-local" defaultValue={localInputTime(end)} required />
      </div>
    </>}
    {action === "create" && <Textarea label={copy("Patient-visible instructions")} name="instructions" maxLength={500} rows={3} />}
    {(action === "complete" || action === "miss") && <Checkbox name="followup" label={copy("Follow-up required")} />}
    {reason && <Textarea label={copy("Reason (required)")} name="reason" maxLength={500} rows={3} required />}
    {action === "request-change" && <p><Text id="appointments.your_confirmed_time_stays_in_place_until_the_change_is_accepted" /></p>}
  </CareForm>;
}
