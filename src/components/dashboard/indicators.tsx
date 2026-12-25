import { BatteryCharging, BatteryMedium, Wifi, WifiOff, type LucideIcon } from "lucide-react";
import { Card, StatusBadge } from "@/components/ui/primitives";
import type { SensorReading } from "@/types/telemetry";

export function ConnectivityIndicator({ status }: SensorReading["connectivity"]) {
  const connected = status === "connected";
  const Icon = connected ? Wifi : WifiOff;
  return <StatusBadge tone={connected ? "positive" : "neutral"}>
    <Icon aria-hidden="true" />{connected ? "Connected" : "Disconnected"}
  </StatusBadge>;
}

export function BatteryIndicator({chargePercent, charging}: SensorReading["battery"]) {
  if (chargePercent === null) return <span className="battery">Charge unavailable</span>;
  const Icon = charging ? BatteryCharging : BatteryMedium;
  return <span className="battery"><Icon aria-hidden="true" />{chargePercent}% {charging ? "charging" : "battery"}</span>;
}

export function SensorMetricCard({label, value, icon: Icon}: { label: string; value: string; icon: LucideIcon }) {
  return <Card className="metric">
    <h2><Icon aria-hidden="true" />{label}</h2><strong>{value}</strong>
  </Card>;
}
