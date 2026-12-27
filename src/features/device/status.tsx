"use client";

import { Text, useCopy, useDisplayLocale } from "@/components/ui/language-provider";
import { Bell, Clock3, Unplug, WifiOff } from "lucide-react";
import { useRouter } from "next/navigation";
import { Alert, Button, Card, EmptyState, ErrorState, Skeleton, Spinner } from "@/components/ui/primitives";
import { sampleTime } from "@/services/device";
import type { DeviceSnapshot } from "@/types/telemetry";
import { useDeviceDemo, useLocalTime } from "./demo";

export type WithData = Extract<DeviceSnapshot, { history: unknown }>;

export function DeviceFallback({status}: {status: Exclude<DeviceSnapshot,WithData>["status"]}) {
  const copy = useCopy();
  const {select,mode} = useDeviceDemo();
  const router = useRouter();
  const waiting = status === "loading" || status === "connecting";
  return <Card className="stack items-start">
    <strong><Text id="patient.simulated_demonstration_data" /></strong>
    {waiting ? <div className="w-full" aria-busy="true">
      <Spinner label={status === "loading" ? copy("Loading device data…") : copy("Connecting to SmartCast…")} />
      <Skeleton /><Skeleton />
    </div> : status === "error" ?
      <ErrorState><Text id="patient.could_not_load_the_simulated_device_readings" /></ErrorState> :
      <EmptyState icon={<Unplug aria-hidden="true" />}
        title={status === "unpaired" ? copy("Device not paired") : copy("Data unavailable")}>
        <p>{status === "unpaired" ? copy("No SmartCast is linked. Explore a paired sample without changing your account.")
          : copy("The sample device has no readings to show.")}</p>
      </EmptyState>}
    <Button variant="outline" className="self-center" onClick={() => {
      if (mode === "connected") router.refresh();
      else select("connected");
    }}>
      {status === "unpaired" ? copy("Explore paired demo") : status === "error" ? copy("Retry demo") : copy("Show connected demo")}
    </Button>
  </Card>;
}

export function DeviceNotice({status}: {status: WithData["status"]}) {
  const copy = useCopy();
  const {skipped,select} = useDeviceDemo();
  return <>
    {skipped && <div className="flex flex-wrap items-center gap-3">
      <span><Text id="patient.exploring_a_sample_device_your_account_is_still_unpaired" /></span>
      <Button variant="outline" onClick={() => select("unpaired")}><Text id="patient.exit_preview" /></Button>
    </div>}
    {status === "paused" ? <Alert><Text id="patient.simulation_paused_showing_previous_readings" /></Alert> : status !== "connected" && <Alert tone="warning">
      <strong>{status === "disconnected" ? copy("Device disconnected.") : copy("Stale telemetry.")}</strong>{" "}
      <Text id="patient.showing_previous_readings_only_no_newer_update_is_available" />
    </Alert>}
  </>;
}

export function LastUpdate({at, label = "Last update", precision = "second"}: {
  at: string; label?: string; precision?: "minute" | "second";
}) {
  const locale = useDisplayLocale();
  const copy = useCopy();
  const local = useLocalTime();
  return <p className="device-update"><Clock3 aria-hidden="true" /><span>{copy(label)} <time dateTime={at}>{sampleTime(at,local,precision, locale)}</time></span></p>;
}

export function DeviceEvent({device}: {device: WithData}) {
  const locale = useDisplayLocale();
  const {latest,status} = device;
  const copy = useCopy();
  const local = useLocalTime();
  const disconnected = status === "disconnected";
  const Icon = disconnected ? WifiOff : Bell;
  const charge = latest.battery.chargePercent;
  const text = disconnected ? "Device disconnected" : status === "stale" ? "Device update delayed" : status === "paused" ? "Simulation paused" :
    charge === null ? "Charge reading unavailable" : copy("Battery charge updated to {charge}%", {charge});
  return <div className="device-event">
    <Icon aria-hidden="true" />
    <span>{copy(text)}</span>
    <span className="muted"><Text id="common.simulated" /> {status === "connected" &&
      <time dateTime={latest.recordedAt}>{sampleTime(latest.recordedAt,local, undefined, locale)}</time>}</span>
  </div>;
}
