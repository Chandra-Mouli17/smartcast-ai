"use client";

import { Text, useCopy, useDisplayLocale } from "@/components/ui/language-provider";
import Link from "next/link";
import { Button, Card } from "@/components/ui/primitives";
import { useDemo } from "@/features/auth/session";
import { patientNotices } from "@/services/patient-notifications";
import type { DeviceHistory } from "@/types/telemetry";
import { useDevice } from "./demo";
import { DeviceEvent } from "./status";
import { usePatientAppointments } from "../wallet/appointment-preview";

export function NotificationPreview({history}: {history: DeviceHistory}) {
  const copy = useCopy();
  const locale = useDisplayLocale();
  const device = useDevice(history);
  const { access, sessionExpired } = useDemo();
  const notices = patientNotices(access, !sessionExpired && !access);
  const { appointments, ready } = usePatientAppointments();
  return <Card className="stack items-start">
    <h2><Text id="patient.demo_notifications" /></h2>
    <p><Text id="portalUI.this_demo_is_not_an_emergency_response_service_if_you_need_urgent_medical_attention_seek_help_im" /></p>
    <ul className="stack">
      <li><strong><Text id="analyticsUI.monitoring_update" /></strong><p>{device.latest ? copy("A simulated reading is available.") : copy("No sample readings available.")}</p></li>
      <li><strong><Text id="doctor.device_connectivity" /></strong><p>{device.latest ? device.latest.connectivity.status === "connected" ? copy("Connected") : copy("Disconnected") : copy("No device update available.")}</p></li>
      <li><strong><Text id="common.battery" /></strong><p>{device.latest?.battery.chargePercent == null ? copy("Charge unavailable") :
        `${device.latest.battery.chargePercent}% · ${device.status === "connected" ? copy("Latest") : copy("Previous")} ${copy("Simulated charge")}`}</p></li>
      {notices.map(notice => <li key={notice.title}><strong>{copy(notice.title)}</strong>
        <p>{copy(notice.message)} {notice.date && <time dateTime={notice.date}>{new Date(notice.date).toLocaleDateString(locale, { dateStyle: "medium", timeZone: "UTC" })}</time>}</p>
      </li>)}
    </ul>
    {device.latest && <DeviceEvent device={device} />}
    {ready && appointments.notices().map(item => <div key={item.id} className="stack items-start">
      <strong>{copy(item.title)}</strong>
      {item.read ? <span><Text id="common.read" /></span> : <Button variant="outline" onClick={() => appointments.markRead(item.id)}><Text id="alerts.mark_appointment_notice_as_read" /></Button>}
    </div>)}
    <Link href="/patient/wallet/appointments" prefetch={false} className="btn outline"><Text id="patient.view_appointments" /></Link>
    <Link href="/patient/dashboard" className="btn outline"><Text id="patient.return_to_patient_home" /></Link>
  </Card>;
}
