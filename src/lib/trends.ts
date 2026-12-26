import type { SensorReading, Vector3 } from "../types/telemetry.ts";
import { minute, ranges, selectRange, type Range } from "../services/telemetry-stream.ts";

export type Metric = "temperature" | "humidity" | "force" | "motion" | "rotation";

function magnitude(v:Vector3 | null, digits:number) {
  return v ? Number(Math.hypot(v.x,v.y,v.z).toFixed(digits)) : null;
}

export function measurement(row:SensorReading, metric:Metric) {
  switch (metric) {
    case "temperature": return row.environment.temperatureCelsius;
    case "humidity": return row.environment.relativeHumidityPercent;
    case "force": return row.fsr[0]?.rawAdc ?? null;
    case "motion": return magnitude(row.motion.accelerationMetersPerSecondSquared,2);
    case "rotation": return magnitude(row.motion.angularVelocityRadiansPerSecond,3);
  }
}

export interface TrendPoint { time:number; value:number | null }

// Bound the chart density, retaining both edges of every explicit gap.
export function trend(history:readonly SensorReading[],metric:Metric,range:Range) {
  const rows = selectRange(history,range);
  const interval = ranges[range]*minute/120;
  const result:TrendPoint[] = [];
  for (const row of rows) {
    const time = Date.parse(row.recordedAt);
    const value = measurement(row,metric);
    const previous = result.at(-1);
    if (!previous || time-previous.time >= interval || (previous.value === null) !== (value === null) || row === rows.at(-1)) {
      result.push({time,value});
    }
  }
  return result;
}
