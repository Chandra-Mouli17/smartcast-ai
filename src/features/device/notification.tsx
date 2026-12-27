"use client";

import Link from "next/link";
import { Card } from "@/components/ui/primitives";
import { useDemo } from "@/features/auth/session";
import { patientNotices } from "@/services/patient-notifications";
import type { DeviceHistory } from "@/types/telemetry";
import { useDevice } from "./demo";
import { DeviceEvent } from "./status";

export function NotificationPreview({history}: {history: DeviceHistory}) {
  const device = useDevice(history);
  const { access, sessionExpired } = useDemo();
  const notices = patientNotices(access, !sessionExpired && !access);
  return <Card className="stack items-start">
    <h2>Demo notifications</h2>
    <p>This demo is not an emergency response service. If you need urgent medical attention, seek help immediately.</p>
    <ul className="stack">
      <li><strong>Monitoring update</strong><p>{device.latest ? "A simulated reading is available." : "No sample readings available."}</p></li>
      <li><strong>Device connectivity</strong><p>{device.latest ? device.latest.connectivity.status === "connected" ? "Connected" : "Disconnected" : "No device update available."}</p></li>
      <li><strong>Battery</strong><p>{device.latest?.battery.chargePercent == null ? "Charge unavailable" :
        `${device.latest.battery.chargePercent}% · ${device.status === "connected" ? "Latest" : "Previous"} simulated charge`}</p></li>
      {notices.map(notice => <li key={notice.title}><strong>{notice.title}</strong>
        <p>{notice.message} {notice.date && <time dateTime={notice.date}>{new Date(notice.date).toLocaleDateString("en-GB", { dateStyle: "medium", timeZone: "UTC" })}</time>}</p>
      </li>)}
    </ul>
    {device.latest && <DeviceEvent device={device} />}
    <Link href="/patient/dashboard" className="btn outline">Return to patient home</Link>
  </Card>;
}
