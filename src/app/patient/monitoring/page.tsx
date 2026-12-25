import type { Metadata } from "next";
import { MonitoringView } from "@/features/monitoring/monitoring-view";
import { DEMO_DEVICE_ID } from "@/data/mock/telemetry";
import { getSensorService } from "@/services/sensor-service";

export const metadata: Metadata = { title: "SmartCast monitoring" };

export default async function MonitoringPage() {
  const service = getSensorService();
  const [latest, history] = await Promise.all([service.getLatest(DEMO_DEVICE_ID), service.getHistory(DEMO_DEVICE_ID)]);
  return <MonitoringView latest={latest} history={history} />;
}
