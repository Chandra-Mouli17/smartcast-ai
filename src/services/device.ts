import type { DeviceHistory, DeviceMode, DeviceSnapshot, SensorAssessments, SensorReading, TelemetryFreshness } from "../types/telemetry.ts";

export const demoTelemetryIntervalMs = 5_000;
// Three simulated packet intervals. This is a display setting for data age.
export const demoTelemetryFreshnessMs = 3 * demoTelemetryIntervalMs;
export const freshnessLabels: Record<TelemetryFreshness, string> = {
  current: "Current reading", stale: "Stale telemetry", unavailable: "Readings unavailable",
};
export const unavailableAssessments: SensorAssessments = {
  movement: { status: "unavailable" }, pressure: { status: "unavailable" }, orientation: { status: "unavailable" },
};

export function telemetryFreshness(sample: SensorReading | null, now: number, delayed = false): TelemetryFreshness {
  if (!sample) return "unavailable";
  const age = now - Date.parse(sample.recordedAt);
  if (!Number.isFinite(age) || age < 0) return "unavailable";
  return delayed || age > demoTelemetryFreshnessMs ? "stale" : "current";
}

export function applyScenario(reading: SensorReading, mode:DeviceMode): SensorReading {
  if (mode === "missing-charge") return {...reading,battery:{chargePercent:null}};
  if (mode === "charging") return {...reading,battery:{...reading.battery,charging:true}};
  if (mode === "partial" || mode === "missing-sensors") {
    const missing = mode === "missing-sensors";
    return {
      ...reading,
      fsr:reading.fsr.map(sensor => ({...sensor,rawAdc:null})),
      environment:missing ? {temperatureCelsius:null,relativeHumidityPercent:null,atmosphericPressureHpa:null}
        : {...reading.environment,relativeHumidityPercent:null},
      motion:missing ? {accelerationMetersPerSecondSquared:null,angularVelocityRadiansPerSecond:null} : reading.motion,
    };
  }
  return reading;
}

// A disconnected link does not change when the last sample arrived.
export function deviceSnapshot(history: DeviceHistory, mode: DeviceMode): DeviceSnapshot {
  if (mode === "unpaired") return { paired:false, status:mode, latest:null };
  if (mode === "loading" || mode === "error" || mode === "unavailable" || mode === "connecting") {
    return { paired:true, status:mode, latest:null };
  }
  if (!history) return { paired:true, status:"error", latest:null };
  const reading = history.at(-1);
  if (!reading) return { paired:true, status:"unavailable", latest:null };

  const status = mode === "disconnected" || reading.connectivity.status === "disconnected"
    ? "disconnected" : mode === "stale" || mode === "paused" ? mode : "connected";
  let latest = applyScenario(reading,mode);
  if (status === "disconnected") {
    latest = {...latest, connectivity:{...latest.connectivity,status}};
  }
  return {
    paired:true, status, latest,
    history: latest === reading ? history : [...history.slice(0,-1),latest],
  };
}

export function batterySeries(history: readonly SensorReading[], local = false, locale = "en-GB") {
  return history.map(({recordedAt, battery}) => ({
    recordedAt, time:local ? localClock(recordedAt, locale) : recordedAt.slice(11,16), charge:battery.chargePercent,
  }));
}

export function localClock(timestamp: string, locale = "en-GB") {
  return new Intl.DateTimeFormat(locale, { timeStyle: "medium" }).format(new Date(timestamp));
}

export function sampleTime(timestamp: string, local = false, precision: "minute" | "second" = "second", locale = "en-GB") {
  const options: Intl.DateTimeFormatOptions = local
    ? { dateStyle: "medium", timeStyle: precision === "minute" ? "short" : "medium" }
    : { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "UTC" };
  const formatted = new Intl.DateTimeFormat(locale, options).format(new Date(timestamp));
  return local ? formatted : formatted + " UTC";
}
