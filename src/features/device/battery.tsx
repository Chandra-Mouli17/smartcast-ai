"use client";

import { BatteryCharging, BatteryMedium } from "lucide-react";
import { Card } from "@/components/ui/primitives";
import { ChartContainer } from "@/components/charts/chart-container";
import { BatteryChart } from "@/components/charts/battery-chart";
import { ConnectivityIndicator } from "@/components/dashboard/indicators";
import { batterySeries } from "@/services/device";
import type { DeviceHistory } from "@/types/telemetry";
import { useDevice } from "./demo";
import { DeviceFallback, DeviceNotice, LastUpdate } from "./status";

function ChargeGauge({value}: {value: number}) {
  return <div className="charge-gauge" role="meter" aria-label="Battery charge" aria-valuenow={value}
    aria-valuemin={0} aria-valuemax={100}>
    <svg viewBox="0 0 120 120" aria-hidden="true">
      <circle cx="60" cy="60" r="54" fill="none" stroke="var(--border)" strokeWidth="9" />
      {value > 0 && <circle cx="60" cy="60" r="54" fill="none" stroke="var(--action)" strokeLinecap="round"
        transform="rotate(-90 60 60)" strokeWidth="9" pathLength="100" strokeDasharray={value + " 100"} />}
    </svg>
    <strong>{value}<span>%</span></strong>
  </div>;
}

export function BatteryView({history}: {history: DeviceHistory}) {
  const device = useDevice(history);
  if (!device.latest) return <DeviceFallback status={device.status} />;
  const {latest,status} = device;
  const {chargePercent,charging} = latest.battery;
  const points = batterySeries(device.history);
  const Icon = charging ? BatteryCharging : BatteryMedium;
  return <div className="stack battery-page">
    <DeviceNotice status={status} />
    <Card className="charge-overview">
      {chargePercent !== null && <ChargeGauge value={chargePercent} />}
      <div className="charge-details">
        <div className="flex flex-wrap gap-3 items-center">
          <h2>{status === "connected" ? "Device charge" : "Previous charge"}</h2>
          <ConnectivityIndicator {...latest.connectivity} />
        </div>
        {chargePercent === null && <strong>Charge unavailable</strong>}
        {charging !== undefined && <div className="battery"><Icon aria-hidden="true" />{charging ? "Charging" : "Not charging"}</div>}
        <LastUpdate at={latest.recordedAt} />
        <p className="muted text-sm">Simulated charge level. Battery health is not measured.</p>
      </div>
    </Card>
    {points.some(point => point.charge !== null) ?
      <ChartContainer title="Simulated charge history (UTC)" table={
        <table>
          <caption>Recorded battery charge</caption>
          <thead><tr><th scope="col">Time (UTC)</th><th scope="col">Charge (%)</th></tr></thead>
          <tbody>{points.map(point => <tr key={point.recordedAt}>
            <th scope="row"><time dateTime={point.recordedAt}>{point.recordedAt.slice(0,10)} {point.time}</time></th>
            <td>{point.charge ?? "Unavailable"}</td>
          </tr>)}</tbody>
        </table>}>
        <BatteryChart points={points} />
      </ChartContainer> : <Card>No simulated charge history available.</Card>}
  </div>;
}
