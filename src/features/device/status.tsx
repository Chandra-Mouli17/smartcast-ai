"use client";

import { Bell, Clock3, Unplug, WifiOff } from "lucide-react";
import { useRouter } from "next/navigation";
import { Alert, Button, Card, EmptyState, ErrorState, Skeleton, Spinner } from "@/components/ui/primitives";
import { sampleTime } from "@/services/device";
import type { DeviceSnapshot } from "@/types/telemetry";
import { useDeviceDemo, useLocalTime } from "./demo";

export type WithData = Extract<DeviceSnapshot, { history: unknown }>;

export function DeviceFallback({status}: {status: Exclude<DeviceSnapshot,WithData>["status"]}) {
  const {select,mode} = useDeviceDemo();
  const router = useRouter();
  const waiting = status === "loading" || status === "connecting";
  return <Card className="stack items-start">
    <strong>Simulated demonstration data</strong>
    {waiting ? <div className="w-full" aria-busy="true">
      <Spinner label={status === "loading" ? "Loading device data…" : "Connecting to SmartCast…"} />
      <Skeleton /><Skeleton />
    </div> : status === "error" ?
      <ErrorState>Could not load the simulated device readings.</ErrorState> :
      <EmptyState icon={<Unplug aria-hidden="true" />}
        title={status === "unpaired" ? "Device not paired" : "Data unavailable"}>
        <p>{status === "unpaired" ? "No SmartCast is linked. Explore a paired sample without changing your account."
          : "The sample device has no readings to show."}</p>
      </EmptyState>}
    <Button variant="outline" className="self-center" onClick={() => {
      if (mode === "connected") router.refresh();
      else select("connected");
    }}>
      {status === "unpaired" ? "Explore paired demo" : status === "error" ? "Retry demo" : "Show connected demo"}
    </Button>
  </Card>;
}

export function DeviceNotice({status}: {status: WithData["status"]}) {
  const {skipped,select} = useDeviceDemo();
  return <>
    {skipped && <div className="flex flex-wrap items-center gap-3">
      <span>Exploring a sample device. Your account is still unpaired.</span>
      <Button variant="outline" onClick={() => select("unpaired")}>Exit preview</Button>
    </div>}
    {status === "paused" ? <Alert>Simulation paused. Showing previous readings.</Alert> : status !== "connected" && <Alert tone="warning">
      <strong>{status === "disconnected" ? "Device disconnected." : "Stale telemetry."}</strong>{" "}
      Showing previous readings only. No newer update is available.
    </Alert>}
  </>;
}

export function LastUpdate({at, label = "Last update", precision = "second"}: {
  at: string; label?: string; precision?: "minute" | "second";
}) {
  const local = useLocalTime();
  return <p className="device-update"><Clock3 aria-hidden="true" /><span>{label} <time dateTime={at}>{sampleTime(at,local,precision)}</time></span></p>;
}

export function DeviceEvent({device}: {device: WithData}) {
  const {latest,status} = device;
  const local = useLocalTime();
  const disconnected = status === "disconnected";
  const Icon = disconnected ? WifiOff : Bell;
  const charge = latest.battery.chargePercent;
  const text = disconnected ? "Device disconnected" : status === "stale" ? "Device update delayed" : status === "paused" ? "Simulation paused" :
    charge === null ? "Charge reading unavailable" : "Battery charge updated to " + charge + "%";
  return <div className="device-event">
    <Icon aria-hidden="true" />
    <span>{text}</span>
    <span className="muted">Simulated {status === "connected" &&
      <time dateTime={latest.recordedAt}>{sampleTime(latest.recordedAt,local)}</time>}</span>
  </div>;
}
