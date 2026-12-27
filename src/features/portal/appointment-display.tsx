import { Label, Text } from "@/components/ui/language-provider";
import type { Appointment, Slot } from "@/types/appointments";
import { StatusBadge } from "@/components/ui/primitives";
import { ClinicalTime, PatientDetail } from "./patient-display";
import { clinicianLabel } from "./care-history";

export function AppointmentTime({ slot }: { slot: Slot }) {
  return <><ClinicalTime value={slot.startsAt} /> – <ClinicalTime value={slot.endsAt} /> · {slot.timezone}</>;
}

export function AppointmentInfo({ row }: { row: Appointment }) {
  return <>
    <div className="review-actions"><strong><Label source={row.type} /></strong>
      <StatusBadge tone={row.status === "Confirmed" ? "positive" : "neutral"}><Label source={row.status} /></StatusBadge></div>
    <p><AppointmentTime slot={row} /></p>
    <dl className="review-fields">
      <PatientDetail label="Clinician">{clinicianLabel(row.clinicianId)}</PatientDetail>
      <PatientDetail label="Consultation mode"><Label source={row.mode} /></PatientDetail>
      {row.location && <PatientDetail label="Location">{row.location}</PatientDetail>}
      <PatientDetail label="Purpose">{row.purpose}</PatientDetail>
      <PatientDetail label="Instructions">{row.instructions || <Label source="None recorded" />}</PatientDetail>
    </dl>
    {row.proposed && <p><Text id="portalUI.proposed_time" /> · <AppointmentTime slot={row.proposed} /></p>}
    {row.requestReason && <p>{row.requestReason}</p>}
    {row.type === "Cast removal assessment" && <p><Text id="portalUI.this_appointment_is_for_assessment_only" /></p>}
  </>;
}
