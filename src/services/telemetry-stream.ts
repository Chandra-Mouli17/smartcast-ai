import { DEMO_DEVICE_ID, prototype, telemetryFixtures } from "../data/mock/telemetry.ts";
import type { DeviceMode, SensorReading, TelemetryProvider, Vector3 } from "../types/telemetry.ts";
import { applyScenario, demoTelemetryIntervalMs } from "./device.ts";

export const minute = 60000;
export const ranges = {
  "1 hour":60, "6 hours":360, "24 hours":1440, "7 days":10080,
} as const;
export type Range = keyof typeof ranges;
export const bufferLimit = 600;
const week = ranges["7 days"] * minute;

function validVector(v:Vector3 | null) {
  return v === null || [v.x,v.y,v.z].every(Number.isFinite);
}
function validNumber(value:number | null, min = -Infinity, max = Infinity) {
  return value === null || (Number.isFinite(value) && value >= min && value <= max);
}
function validTime(time:string) {
  return Number.isFinite(Date.parse(time)) && new Date(time).toISOString() === time;
}

// Check the typed adapter's output before publishing it to any consumer.
export function validateSample(sample:SensorReading) {
  const {battery,environment,motion,connectivity,fsr} = sample;
  if (sample.source !== "simulated" || sample.deviceId !== DEMO_DEVICE_ID ||
      !validTime(sample.recordedAt) || !validTime(connectivity.lastSeenAt) ||
      !["connected","disconnected"].includes(connectivity.status) ||
      !validNumber(battery.chargePercent,0,100) ||
      (battery.charging !== undefined && typeof battery.charging !== "boolean") ||
      !validNumber(environment.temperatureCelsius) || !validNumber(environment.relativeHumidityPercent,0,100) ||
      !validNumber(environment.atmosphericPressureHpa,0) ||
      !validVector(motion.accelerationMetersPerSecondSquared) || !validVector(motion.angularVelocityRadiansPerSecond) ||
      fsr.length !== prototype.fsrIds.length || !fsr.every((s,i) => s.sensorId === prototype.fsrIds[i] &&
        s.unit === "count" && s.calibration === "uncalibrated" &&
        (s.rawAdc === null || (Number.isInteger(s.rawAdc) && validNumber(s.rawAdc,0,4095))))) {
    throw new Error("Invalid simulated telemetry");
  }
  return sample;
}

// A time-indexed signal gives overlapping windows identical values for each timestamp.
export function simulateSample(ms:number, seed:number): SensorReading {
  const recordedAt = new Date(ms).toISOString();
  const t = ms / minute + seed;
  const round = (n:number) => Number(n.toFixed(3));
  const wave = Math.sin(t/11) + 0.4*Math.sin(t/2) + 0.1*Math.cos(t*7);
  return validateSample({
    deviceId:DEMO_DEVICE_ID, source:"simulated", recordedAt,
    connectivity:{status:"connected",lastSeenAt:recordedAt},
    fsr:prototype.fsrIds.map((sensorId,i)=>({
      sensorId, rawAdc:Math.round(1020 + 58*wave + 21*Math.cos(3*t+i)), unit:"count",calibration:"uncalibrated",
    })),
    environment:{
      temperatureCelsius:Number((29.3 + wave*0.7).toFixed(1)),
      relativeHumidityPercent:Number((58 - 3*wave + Math.cos(t/3)).toFixed(1)),
      atmosphericPressureHpa:Number((1013 + Math.sin(t/50)).toFixed(1)),
    },
    motion:{
      accelerationMetersPerSecondSquared:{x:round(Math.sin(t)*0.7),y:round(Math.cos(t/2)*0.35),z:round(9.81+0.16*wave)},
      angularVelocityRadiansPerSecond:{x:round(Math.cos(t)*0.04),y:round(Math.sin(t*2)*0.05),z:round(Math.sin(t)*0.02)},
    },
    battery:{chargePercent:Math.round(79 + 6*Math.sin(t/120)),charging:false},
  });
}

function spacing(age:number) {
  if (age <= 60*minute) return minute;
  if (age <= 360*minute) return 5*minute;
  return age <= 1440*minute ? 15*minute : 120*minute;
}

function initialSeries(end:number,seed:number,fixed:boolean) {
  const rows:SensorReading[] = [];
  for (let age = fixed ? 4*minute : 0; age < week; age += spacing(age+1)) {
    rows.push(simulateSample(end-age,seed));
  }
  rows.push(simulateSample(end-week,seed));
  rows.reverse();
  if (fixed) rows.push(...structuredClone(telemetryFixtures).map(validateSample));
  return rows;
}

function compact(rows:SensorReading[],now:number) {
  if (rows.length <= bufferLimit) return rows;
  // Prefer gaps over interpolating through a sensor outage during compaction.
  let bucket = "";
  const reduced:SensorReading[] = [];
  for (const sample of rows) {
    const time = Date.parse(sample.recordedAt);
    const size = spacing(now-time);
    const key = size + "/" + Math.floor(time/size);
    if (bucket !== key || sample === rows.at(-1)) reduced.push(sample);
    else if (sample.fsr.some(s=>s.rawAdc === null) || sample.battery.chargePercent === null ||
      sample.environment.temperatureCelsius === null || sample.environment.relativeHumidityPercent === null ||
      sample.motion.accelerationMetersPerSecondSquared === null || sample.motion.angularVelocityRadiansPerSecond === null) {
      reduced[reduced.length-1] = sample;
    }
    bucket = key;
  }
  return reduced;
}

export function selectRange(history: readonly SensorReading[], range:Range) {
  const end = history.at(-1);
  if (!end) return [];
  const start = Date.parse(end.recordedAt) - ranges[range]*minute;
  return history.filter(row=>Date.parse(row.recordedAt) >= start);
}

type SimulationOptions = {
  fixed?: boolean;
  intervalMs?: number;
  seed?: number;
  now?: () => number;
};

export function createTelemetryProvider({
  fixed=false, intervalMs=demoTelemetryIntervalMs, seed=42, now=Date.now,
}:SimulationOptions = {}):TelemetryProvider {
  if (!Number.isSafeInteger(intervalMs) || intervalMs < 1 || intervalMs > 2147483647 || !Number.isFinite(seed)) {
    throw new Error("Invalid simulation settings");
  }
  const listeners = new Set<() => void>();
  let history: SensorReading[] | null | undefined;
  let mode:DeviceMode = "connected";
  let timer:ReturnType<typeof setInterval> | undefined;

  function notify() { listeners.forEach(listener=>listener()); }
  function tick() {
    try {
      const time = fixed ? Date.parse(telemetryFixtures.at(-1)!.recordedAt) : now();
      if (!history) history = initialSeries(time,seed,fixed);
      const last = history.at(-1)!;
      if (!fixed && time > Date.parse(last.recordedAt)) {
        const sample = validateSample(applyScenario(simulateSample(time,seed),mode));
        const rows = history.filter(row=>Date.parse(row.recordedAt) >= time-week);
        if (rows.length && time-Date.parse(last.recordedAt) > 1.5*intervalMs) {
          // Mark the first missed packet. Never bridge an outage with a continuous line.
          rows.push(validateSample({
            ...applyScenario(last,"missing-sensors"),battery:{chargePercent:null},
            recordedAt:new Date(Date.parse(last.recordedAt)+intervalMs).toISOString(),
          }));
        }
        history = compact([...rows,sample],time);
      }
    } catch {
      history = null;
      stop();
    }
    notify();
  }
  function stop() {
    if (timer !== undefined) clearInterval(timer);
    timer = undefined;
  }
  function running() {
    return ["connected","missing-charge","charging","partial","missing-sensors"].includes(mode);
  }
  function reconcile() {
    if (!listeners.size || !running() || fixed) return stop();
    if (timer === undefined && history) timer = setInterval(tick,intervalMs);
  }
  return {
    fixed, intervalMs,
    getSnapshot:()=>history,
    setMode(next) {
      const previous = mode;
      mode = next;
      if (listeners.size && running() && (previous !== next || history === null)) tick();
      reconcile();
    },
    subscribe(listener) {
      listeners.add(listener);
      if ((history === undefined && mode !== "unpaired") || (!fixed && running() && history &&
          now()-Date.parse(history.at(-1)!.recordedAt) >= intervalMs)) tick();
      reconcile();
      return () => { listeners.delete(listener); reconcile(); };
    },
  };
}
