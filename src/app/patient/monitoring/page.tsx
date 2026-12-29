import { MonitoringView } from "@/features/monitoring/monitoring-view";
import { readDevice } from "@/services/sensor-service";
import "@/features/device/device.css";

export const metadata = { title: "Cast monitoring", description: "Explore simulated cast readings, sensor history and device status." };

export default async function MonitoringPage() {
  return <MonitoringView readings={await readDevice()} />;
}
