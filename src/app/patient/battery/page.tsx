import { BatteryView } from "@/features/device/battery";
import { readDevice } from "@/services/sensor-service";
import "@/features/device/device.css";

export const metadata = { title: "Battery" };

export default async function Battery() {
  return <BatteryView history={await readDevice()} />;
}
