"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { Card } from "@/components/ui/primitives";
import { useDemo } from "@/features/auth/session";
import { upcoming } from "@/services/appointments";
import { useLocalTime } from "../device/demo";
import { ClinicalTime } from "../portal/patient-display";

export function usePatientAppointments() {
  const { appointments } = useDemo();
  useSyncExternalStore(appointments.subscribe, appointments.snapshot, () => 0);
  const ready = useLocalTime();
  return { appointments, ready, rows: ready ? appointments.rows() : [] };
}

export function AppointmentPreview() {
  const { appointments, ready, rows } = usePatientAppointments();
  if (!ready) return null;
  const next = rows.find(row => upcoming(row, appointments.now().getTime()));
  return <Card className="stack items-start appointment-preview">
    <h2>Next confirmed appointment</h2>
    {next ? <p>{next.type} · <ClinicalTime value={next.startsAt} /></p> : <p>No upcoming appointments.</p>}
    <Link className="btn outline" href="/patient/wallet/appointments" prefetch={false}>Appointments &amp; follow-ups</Link>
  </Card>;
}
