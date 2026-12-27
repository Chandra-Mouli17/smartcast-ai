"use client";

import { Text, useCopy, useDisplayLocale } from "@/components/ui/language-provider";
import { BatteryCharging, BatteryMedium } from "lucide-react";
import { Card } from "@/components/ui/primitives";
import { ChartContainer } from "@/components/charts/chart-container";
import { BatteryChart } from "@/components/charts/battery-chart";
import { ConnectivityIndicator } from "@/components/dashboard/indicators";
import { batterySeries, sampleTime } from "@/services/device";
import type { DeviceHistory } from "@/types/telemetry";
import { useDevice, useDeviceDemo, useLocalTime } from "./demo";
import { DeviceFallback, DeviceNotice, LastUpdate } from "./status";

function ChargeGauge({value}: {value: number}) {
  const copy = useCopy();
  return <div className="charge-gauge" role="meter" aria-label={copy("Battery charge")} aria-valuenow={value}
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
  const locale = useDisplayLocale();
  const copy = useCopy();
  const device = useDevice(history);
  const {source} = useDeviceDemo();
  const local = useLocalTime();
  if (!device.latest) return <DeviceFallback status={device.status} />;
  const {latest,status} = device;
  const {chargePercent,charging} = latest.battery;
  const points = batterySeries(device.history.slice(source.fixed ? -4 : -12),local, locale);
  const Icon = charging ? BatteryCharging : BatteryMedium;
  return <div className="stack battery-page">
    <DeviceNotice status={status} />
    <Card className="charge-overview">
      {chargePercent !== null && <ChargeGauge value={chargePercent} />}
      <div className="charge-details">
        <div className="flex flex-wrap gap-3 items-center">
          <h2>{status === "connected" ? copy("Device charge") : copy("Previous charge")}</h2>
          <ConnectivityIndicator {...latest.connectivity} />
        </div>
        {chargePercent === null && <strong><Text id="patient.charge_unavailable" /></strong>}
        {charging !== undefined && <div className="battery"><Icon aria-hidden="true" />{charging ? copy("Charging") : copy("Not charging")}</div>}
        <LastUpdate at={latest.recordedAt} />
        <p className="muted text-sm"><Text id="monitoring.simulated_charge_level_battery_health_is_not_measured" /></p>
      </div>
    </Card>
    {points.some(point => point.charge !== null) ?
      <ChartContainer title={copy("Simulated charge history")} table={
        <table>
          <caption><Text id="monitoring.simulated_battery_charge" /></caption>
          <thead><tr><th scope="col">{local ? copy("Local time") : copy("Time (UTC)")}</th><th scope="col"><Text id="monitoring.charge" /></th></tr></thead>
          <tbody>{points.map(point => <tr key={point.recordedAt}>
            <th scope="row"><time dateTime={point.recordedAt}>{sampleTime(point.recordedAt,local, undefined, locale)}</time></th>
            <td>{point.charge ?? "Unavailable"}</td>
          </tr>)}</tbody>
        </table>}>
        <BatteryChart points={points} />
      </ChartContainer> : <Card><Text id="monitoring.no_simulated_charge_history_available" /></Card>}
  </div>;
}
