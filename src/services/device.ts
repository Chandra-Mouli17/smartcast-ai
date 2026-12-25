import type { DeviceHistory, DeviceMode, DeviceSnapshot, SensorReading } from "../types/telemetry.ts";

// Scenario time is fixed. A disconnected link does not change when the last sample arrived.
export function deviceSnapshot(history: DeviceHistory, mode: DeviceMode): DeviceSnapshot {
  if (mode === "unpaired") return { paired:false, status:mode, latest:null };
  if (mode === "loading" || mode === "error" || mode === "unavailable" || mode === "connecting") {
    return { paired:true, status:mode, latest:null };
  }
  if (!history) return { paired:true, status:"error", latest:null };
  const reading = history.at(-1);
  if (!reading) return { paired:true, status:"unavailable", latest:null };

  const status = mode === "disconnected" || reading.connectivity.status === "disconnected"
    ? "disconnected" : mode === "stale" ? "stale" : "connected";
  let latest = reading;
  if (mode === "missing-charge") latest = {...reading, battery:{chargePercent:null}};
  if (mode === "charging") latest = {...reading, battery:{...reading.battery, charging:true}};
  if (status === "disconnected") {
    latest = {...latest, connectivity:{...latest.connectivity,status}};
  }
  return {
    paired:true, status, latest,
    history: latest === reading ? history : [...history.slice(0,-1),latest],
  };
}

export function batterySeries(history: readonly SensorReading[]) {
  return history.map(({recordedAt, battery}) => ({
    recordedAt, time:recordedAt.slice(11,16), charge:battery.chargePercent,
  }));
}

export function sampleTime(timestamp: string) {
  return new Intl.DateTimeFormat("en-GB", {
    day:"numeric", month:"short", year:"numeric", hour:"2-digit", minute:"2-digit", timeZone:"UTC",
  }).format(new Date(timestamp)) + " UTC";
}
