import { Text, Label } from "@/components/ui/language-provider";
import { BatteryCharging, BatteryMedium, Wifi, WifiOff, type LucideIcon } from "lucide-react";
import { StatusBadge } from "@/components/ui/primitives";
import type { ReactNode } from "react";
import type { SensorReading } from "@/types/telemetry";

export function ConnectivityIndicator({ status }: SensorReading["connectivity"]) {
  const connected = status === "connected";
  const Icon = connected ? Wifi : WifiOff;
  return <StatusBadge tone={connected ? "positive" : "neutral"}>
    <Icon aria-hidden="true" /><Label source={connected ? "Connected" : "Disconnected"} />
  </StatusBadge>;
}

export function BatteryIndicator({chargePercent, charging}: SensorReading["battery"]) {
  if (chargePercent === null) return <span className="battery"><Text id="patient.charge_unavailable" /></span>;
  const Icon = charging ? BatteryCharging : BatteryMedium;
  return <span className="battery"><Icon aria-hidden="true" />{chargePercent}% <Label source={charging ? "Charging" : "Battery"} /></span>;
}

export function SensorMetricCard({label,value,unit,icon:Icon,selected,choose,children}: {
  label:string; value:number | null; unit:string; icon:LucideIcon; selected:boolean; choose:()=>void; children:ReactNode;
}) {
  return <button type="button" className="card sensor-choice" aria-pressed={selected} onClick={choose}>
    <span><Icon aria-hidden="true" /><Label source={label} /></span>
    {value === null ? <strong className="missing-value"><Text id="common.unavailable" /></strong> :
      <strong>{value} <small>{unit}</small></strong>}
    {children}
  </button>;
}
