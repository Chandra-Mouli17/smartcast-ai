"use client";

import { Text, Label } from "@/components/ui/language-provider";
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
    <h2><Text id="appointments.next_confirmed_appointment" /></h2>
    {next ? <p><Label source={next.type} /> · <ClinicalTime value={next.startsAt} /></p> : <p><Text id="appointments.no_upcoming_appointments" /></p>}
    <Link className="btn outline" href="/patient/wallet/appointments" prefetch={false}><Text id="appointments.appointments_follow_ups" /></Link>
  </Card>;
}
