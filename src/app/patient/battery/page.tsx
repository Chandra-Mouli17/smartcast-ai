import { BatteryIndicator, ConnectivityIndicator } from "@/components/dashboard/indicators";
import { Card, ProgressBar } from "@/components/ui/primitives";
import { DEMO_DEVICE_ID } from "@/data/mock/telemetry";
import { getSensorService } from "@/services/sensor-service";

export const metadata = { title: "Battery" };

export default async function Battery() {
  const { battery, connectivity } = await getSensorService().getLatest(DEMO_DEVICE_ID);
  return <Card className="stack">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2>Device charge</h2><ConnectivityIndicator {...connectivity} />
    </div>
    <p className="muted">Simulated demonstration data</p>
    <ProgressBar label="Battery level" value={battery.chargePercent} />
    <div className="flex flex-wrap items-center gap-4">
      <BatteryIndicator {...battery} />{!battery.charging && "Not charging"}
    </div>
  </Card>;
}
