"use client";

import { Text, Label, useCopy } from "@/components/ui/language-provider";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Button, Card } from "@/components/ui/primitives";
import { patientCarePath, patientProfilePath, patientTimelinePath } from "@/constants/clinical-routes";
import { pending, actionLabels } from "@/services/appointments";
import type { AppointmentAction } from "@/types/appointments";
import { useClinicalDashboard } from "./clinical-workspace";
import { clinicianLabel } from "./care-history";
import { ClinicalTime } from "./patient-display";
import { AppointmentInfo, AppointmentTime } from "./appointment-display";
import { AppointmentEditor } from "./appointment-editor";

export function AppointmentDenied() {
  return <Card className="portal-card"><h2><Text id="portalUI.appointment_unavailable" /></h2>
    <p><Text id="recordsUI.an_authorized_care_relationship_is_required" /></p><Link href="/doctor/appointments" className="btn outline"><Text id="portalUI.return_to_appointment_center" /></Link>
  </Card>;
}

export function AppointmentDetail({ id }: { id: string }) {
  const copy = useCopy();
  const { service } = useClinicalDashboard();
  const row = service.appointments.detail(id);
  const profile = row && service.patientProfile(row.patientId);
  const [editor, setEditor] = useState<AppointmentAction | null>(null);
  const [notice, setNotice] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const form = useRef<HTMLHeadingElement>(null);
  const [clock, setClock] = useState(() => service.appointments.now().getTime());
  const start = row ? Date.parse(row.startsAt) : 0;
  useEffect(() => {
    if (start <= clock) return;
    const timer = setTimeout(() => setClock(service.appointments.now().getTime()), Math.min(start - clock, 2147483647));
    return () => clearTimeout(timer);
  }, [clock, service, start]);
  if (!row || !profile) return <AppointmentDenied />;
  const { patientId } = row;
  const future = start > clock;
  const actions: AppointmentAction[] = pending(row) ? ["accept", "decline"] :
    row.status !== "Confirmed" ? [] : future ? ["reschedule", "cancel"] : ["complete", "miss", "cancel"];
  function finish(message: string) {
    setNotice(message);
    setEditor(null);
    requestAnimationFrame(() => heading.current?.focus());
  }
  return <div className="clinical-review care-workspace">
    <Link className="portal-back" href="/doctor/appointments"><Text id="portalUI.back_to_appointment_center" /></Link>
    <Card className="review-card">
      <h2 ref={heading} tabIndex={-1}>{row.id}</h2>
      <p>{profile.patient.name} · {patientId} · <Text id="recordsUI.simulated_session" /></p>
      <AppointmentInfo row={row} />
      {row.requiresFollowUp && <p><Text id="appointments.follow_up_required" /></p>}
      <nav aria-label={copy("Clinical workspaces")} className="patient-links">
        <Link href={patientProfilePath(patientId)} className="patient-jump" prefetch={false}><Text id="doctor.clinical_profile" /></Link>
        <Link href={`/doctor/reports?patient=${patientId}&type=appointments`} className="patient-jump" prefetch={false}><Text id="alerts.appointment_report" /></Link>
        {service.canReadTimeline(patientId) && <Link href={patientTimelinePath(patientId)} className="patient-jump" prefetch={false}><Text id="doctor.clinical_timeline" /></Link>}
        {service.care.can(patientId, "notes.read") && <Link href={patientCarePath(patientId, "clinical-notes")} className="patient-jump" prefetch={false}><Text id="doctor.clinical_notes" /></Link>}
        {service.care.can(patientId, "treatment.read") && <Link href={patientCarePath(patientId, "treatment")} className="patient-jump" prefetch={false}><Text id="doctor.treatment_management" /></Link>}
      </nav>
    </Card>
    <Card className="review-card">
      <h3><Text id="portalUI.appointment_actions" /></h3>
      {notice && <p role="status"><Label source={notice} /></p>}
      {editor ? <><h4 tabIndex={-1} ref={form}><Label source={actionLabels[editor]} /></h4>
        <AppointmentEditor action={editor} row={row} patientId={patientId} service={service.appointments}
          finish={() => finish("Appointment updated.")} close={() => finish("Editor closed.")} /></> :
        <div className="review-actions">{actions.length && service.appointments.canManage(patientId) ? actions.map(action =>
          <Button key={action} variant="outline" onClick={() => {
            setEditor(action);
            setNotice("");
            requestAnimationFrame(() => form.current?.focus());
          }}><Label source={actionLabels[action]} /></Button>) : <p><Text id="portalUI.no_further_actions_available" /></p>}</div>}
    </Card>
    <Card className="review-card">
      <h3><Text id="portalUI.appointment_history" /></h3>
      <p><Text id="monitoring.created" /> <ClinicalTime value={row.createdAt} precise /> · <Text id="recordsUI.updated" /> <ClinicalTime value={row.updatedAt} precise /></p>
      <ol className="clinical-list">{row.history.map(change => <li key={change.id}>
        <strong><Label source={actionLabels[change.action]} /> · <Label source={change.previous ?? "New"} /> → <Label source={change.status} /></strong>
        <p>{clinicianLabel(change.actorId)} · <ClinicalTime value={change.at} precise /></p>
        {change.previousSlot && change.previousSlot.startsAt !== change.slot.startsAt &&
          <p><Text id="portalUI.previous_time" /> · <AppointmentTime slot={change.previousSlot} /></p>}
        <p><AppointmentTime slot={change.slot} /></p><p className="care-text">{change.reason}</p>
      </li>)}</ol>
      {!row.history.length && <p><Text id="clinicalUI.shared_fictional_baseline_no_session_changes" /></p>}
    </Card>
  </div>;
}
