"use client";

import { useCopy } from "@/components/ui/language-provider";
import Link from "next/link";
import { createContext, useContext, useSyncExternalStore, type ReactNode } from "react";
import { Select } from "@/components/ui/primitives";
import { deviceSnapshot } from "@/services/device";
import type { DeviceHistory, DeviceMode, TelemetryProvider } from "@/types/telemetry";

const scenarios = {
  connected:"Connected", disconnected:"Disconnected", connecting:"Connecting",
  unpaired:"Device not paired", loading:"Loading", unavailable:"Data unavailable",
  error:"Error", stale:"Stale telemetry", "missing-charge":"Missing charge", charging:"Charging",
  "missing-sensors":"Missing sensor data", partial:"Partial sensor failure", paused:"Paused simulation",
} satisfies Record<DeviceMode,string>;

export const DeviceDemo = createContext<{
  mode: DeviceMode;
  select: (mode: DeviceMode) => void;
  skipped: boolean;
  source: TelemetryProvider;
} | null>(null);

export function useDeviceDemo() {
  const demo = useContext(DeviceDemo);
  if (!demo) throw new Error("Missing device demo provider");
  return demo;
}

export function useDevice(history: DeviceHistory) {
  const {source,mode} = useDeviceDemo();
  const current = useSyncExternalStore(source.subscribe,source.getSnapshot,()=>undefined);
  return deviceSnapshot(current === undefined ? history : current,mode);
}

const noSubscription = () => () => {};
export function useLocalTime() {
  return useSyncExternalStore(noSubscription,()=>true,()=>false);
}

export function DeviceControls() {
  const copy = useCopy();
  const {mode,select} = useDeviceDemo();
  return <Select label={copy("Simulated device state")} value={mode} onChange={e => select(e.target.value as DeviceMode)}>
    {Object.entries(scenarios).map(([value,label]) => <option key={value} value={value}>{copy(label)}</option>)}
  </Select>;
}

export function ExploreLink({children, className}: {children: ReactNode; className: string}) {
  const {select} = useDeviceDemo();
  return <Link className={className} href="/patient/dashboard" prefetch={false} onNavigate={() => select("connected")}>{children}</Link>;
}
