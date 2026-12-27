"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { Button, Card, Spinner } from "@/components/ui/primitives";
import { useDemo } from "@/features/auth/session";
import { pending, upcoming } from "@/services/appointments";
import type { Appointment, AppointmentAction } from "@/types/appointments";
import { AppointmentInfo, AppointmentTime } from "../portal/appointment-display";
import { AppointmentEditor, actionLabels } from "../portal/appointment-editor";
import { usePatientAppointments } from "./appointment-preview";

export function PatientAppointments() {
  const { appointments, ready, rows } = usePatientAppointments();
  const { access } = useDemo();
  const [editor, setEditor] = useState<{ action: AppointmentAction; row?: Appointment } | null>(null);
  const [notice, setNotice] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const form = useRef<HTMLHeadingElement>(null);
  if (!ready) return <Spinner label="Loading appointments" />;
  const patientId = access?.actor.role === "patient" ? access.actor.patientId : "";
  const canManage = appointments.canManage(patientId);
  const now = appointments.now().getTime();
  const upcomingRows = rows.filter(row => upcoming(row, now));
  const groups = [
    ["Upcoming appointments", upcomingRows],
    ["Appointment requests", rows.filter(pending)],
    ["Previous appointments", rows.filter(row => !pending(row) && !upcoming(row, now)).reverse()],
  ] as const;
  function open(action: AppointmentAction, row?: Appointment) {
    setNotice("");
    setEditor({ action, ...(row ? { row } : {}) });
    requestAnimationFrame(() => form.current?.focus());
  }
  function finish(message: string) {
    setEditor(null);
    setNotice(message);
    requestAnimationFrame(() => heading.current?.focus());
  }
  return <div className="wallet clinical-review">
    <Link className="wallet-back" href="/patient/wallet">Back to Smart Wallet</Link>
    <Card className="review-card">
      <h2 ref={heading} tabIndex={-1}>Next confirmed appointment</h2>
      {upcomingRows[0] ? <p>{upcomingRows[0].type} · <AppointmentTime slot={upcomingRows[0]} /></p> : <p>No upcoming appointments.</p>}
      <p className="muted">Fictional session. Requests need clinician confirmation. Changes stay in this session.</p>
      {notice && <p role="status">{notice}</p>}
      {canManage && !editor && <Button onClick={() => open("request")}>Request appointment</Button>}
      {!canManage && <Link href="/patient/sign-in" className="btn outline">Sign in to request an appointment</Link>}
      {editor && <><h3 ref={form} tabIndex={-1}>{actionLabels[editor.action]}</h3>
        <AppointmentEditor service={appointments} patientId={patientId} action={editor.action}
          {...(editor.row ? { row: editor.row } : {})} finish={() => finish("Request updated.")} close={() => finish("Editor closed.")} /></>}
    </Card>
    {groups.map(([name, entries]) => <Card className="review-card" key={name}>
      <h2>{name}</h2>
      {!entries.length && <p>None in this session.</p>}
      {entries.map(row => <details key={row.id} className="care-disclosure">
        <summary>{row.type} · {row.status} · <AppointmentTime slot={row} /></summary>
        <AppointmentInfo row={row} />
        {canManage && !editor && <div className="review-actions">
          {pending(row) && name === "Appointment requests" && <Button variant="outline" onClick={() => open("withdraw", row)}>Withdraw request</Button>}
          {row.status === "Confirmed" && upcoming(row, now) && <>
            <Button variant="outline" onClick={() => open("request-change", row)}>Request rescheduling</Button>
            <Button variant="outline" onClick={() => open("request-cancel", row)}>Request cancellation</Button>
          </>}
        </div>}
      </details>)}
    </Card>)}
  </div>;
}
