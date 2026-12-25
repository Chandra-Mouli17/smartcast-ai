"use client";

import Link from "next/link";
import { createContext, useContext, type ReactNode } from "react";
import { Select } from "@/components/ui/primitives";
import { deviceSnapshot } from "@/services/device";
import type { DeviceHistory, DeviceMode } from "@/types/telemetry";

const scenarios = {
  connected:"Connected", disconnected:"Disconnected", connecting:"Connecting",
  unpaired:"Device not paired", loading:"Loading", unavailable:"Data unavailable",
  error:"Error", stale:"Stale telemetry", "missing-charge":"Missing charge", charging:"Charging",
} satisfies Record<DeviceMode,string>;

export const DeviceDemo = createContext<{
  mode: DeviceMode;
  select: (mode: DeviceMode) => void;
  skipped: boolean;
} | null>(null);

export function useDeviceDemo() {
  const demo = useContext(DeviceDemo);
  if (!demo) throw new Error("Missing device demo provider");
  return demo;
}

export function useDevice(history: DeviceHistory) {
  return deviceSnapshot(history,useDeviceDemo().mode);
}

export function DeviceControls() {
  const {mode,select} = useDeviceDemo();
  return <Select label="Simulated device state" value={mode} onChange={e => select(e.target.value as DeviceMode)}>
    {Object.entries(scenarios).map(([value,label]) => <option key={value} value={value}>{label}</option>)}
  </Select>;
}

export function ExploreLink({children, className}: {children: ReactNode; className: string}) {
  const {select} = useDeviceDemo();
  return <Link className={className} href="/patient/dashboard" onNavigate={() => select("connected")}>{children}</Link>;
}
