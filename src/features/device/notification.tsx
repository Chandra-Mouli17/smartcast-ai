"use client";

import Link from "next/link";
import { Card } from "@/components/ui/primitives";
import type { DeviceHistory } from "@/types/telemetry";
import { useDevice } from "./demo";
import { DeviceEvent } from "./status";

export function NotificationPreview({history}: {history: DeviceHistory}) {
  const device = useDevice(history);
  return <Card className="stack items-start">
    <h2>Demo notifications</h2>
    {device.latest ? <DeviceEvent device={device} /> : <p>No sample notifications to show.</p>}
    <Link href="/patient/dashboard" className="btn outline">Return to patient home</Link>
  </Card>;
}
