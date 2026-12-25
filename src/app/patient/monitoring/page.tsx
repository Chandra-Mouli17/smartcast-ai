import { MonitoringView } from "@/features/monitoring/monitoring-view";
import { readDevice } from "@/services/sensor-service";
import "@/features/device/device.css";

export const metadata = { title: "SmartCast monitoring" };

export default async function MonitoringPage() {
  return <MonitoringView readings={await readDevice()} />;
}
