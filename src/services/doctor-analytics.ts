import { applyScenario, telemetryFreshness } from "./device.ts";
import { bufferLimit, minute, ranges } from "./telemetry-stream.ts";
import { prototype } from "../data/mock/telemetry.ts";
import type { AnalyticsCell, AnalyticsChannel, AnalyticsDevice, AnalyticsPatient, AnalyticsRow, AnalyticsScenario, AnalyticsSelection, AnalyticsSensor, AnalyticsStats } from "../types/doctor-analytics.ts";
import type { Connectivity } from "../types/clinical-dashboard.ts";
import type { SensorReading } from "../types/telemetry.ts";

export const sensorInfo = {
  temperature: { label: "Environmental temperature", unit: "°C", digits: 2 },
  humidity: { label: "Relative humidity", unit: "% RH", digits: 2 },
  airPressure: { label: "Environmental air pressure", unit: "hPa", digits: 2 },
  fsr: { label: "FSR raw ADC", unit: "ADC counts", digits: 2 },
  acceleration: { label: "Acceleration", unit: "m/s²", digits: 3 },
  gyroscope: { label: "Angular velocity", unit: "rad/s", digits: 3 },
  battery: { label: "Battery charge", unit: "%", digits: 2 },
} as const satisfies Record<AnalyticsSensor, { label: string; unit: string; digits: number }>;

export const analyticsSensors = Object.keys(sensorInfo) as AnalyticsSensor[];
export const channelLabels = { value: "Reading", x: "X axis", y: "Y axis", z: "Z axis", magnitude: "Magnitude" } as const;
const xyz: readonly AnalyticsChannel[] = ["x", "y", "z"];

function selectedChannels({ sensor, series }: Pick<AnalyticsSelection, "sensor" | "series">): readonly AnalyticsChannel[] {
  if (sensor !== "acceleration" && sensor !== "gyroscope") return ["value"];
  if (series === "magnitude" && sensor === "acceleration") return ["magnitude"];
  return series === "x" || series === "y" || series === "z" ? [series] : xyz;
}

export function sensorCell(row: SensorReading, sensor: AnalyticsSensor, channel: AnalyticsChannel = "value"): AnalyticsCell {
  let value: number | null | undefined;
  let min = -Infinity;
  let max = Infinity;
  switch (sensor) {
    case "temperature": value = row.environment.temperatureCelsius; break;
    case "humidity": value = row.environment.relativeHumidityPercent; min = 0; max = 100; break;
    case "airPressure": value = row.environment.atmosphericPressureHpa; min = 0; break;
    case "fsr":
      value = row.fsr.find(fsr => fsr.sensorId === prototype.fsrIds[0])?.rawAdc;
      min = 0; max = 4095;
      break;
    case "battery": value = row.battery.chargePercent; min = 0; max = 100; break;
    case "acceleration":
    case "gyroscope": {
      const vector = sensor === "acceleration" ? row.motion.accelerationMetersPerSecondSquared : row.motion.angularVelocityRadiansPerSecond;
      if (channel === "magnitude" && sensor === "acceleration") value = vector ? Math.hypot(vector.x, vector.y, vector.z) : null;
      else if (channel === "x" || channel === "y" || channel === "z") value = vector?.[channel];
      break;
    }
  }
  if (value == null) return { value: null, state: "missing" };
  if (!Number.isFinite(value) || value < min || value > max || (sensor === "fsr" && !Number.isInteger(value))) {
    return { value: null, state: "invalid" };
  }
  return { value, state: "valid" };
}

export function analyticsDevice(patient: AnalyticsPatient, connectivity: Connectivity, deviceId: string | null,
  packets: readonly SensorReading[], asOf: number, scenario: Exclude<AnalyticsScenario, "error">): AnalyticsDevice {
  const owned = scenario === "empty" ? [] : packets
    .filter(packet => packet.deviceId === deviceId && packet.source === "simulated" && Date.parse(packet.recordedAt) <= asOf)
    .slice(-bufferLimit);
  const history = owned.map((packet, index) => scenario === "missing" || (index < owned.length - 1 && index % 19 === 6)
    ? applyScenario(packet, "missing-sensors") : packet);
  const latest = history.at(-1) ?? null;
  return { patient, connectivity, deviceId, asOf, history, latest, freshness: telemetryFreshness(latest, asOf) };
}

export function localDateInput(timestamp: number) {
  const date = new Date(timestamp);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function localTimestamp(input: string) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(input)) return NaN;
  const time = Date.parse(input);
  return Number.isFinite(time) && localDateInput(time) === input ? time : NaN;
}

function summarize(rows: readonly AnalyticsRow[], index: number): AnalyticsStats {
  const stats: AnalyticsStats = { valid: 0, missing: 0, invalid: 0, latest: null,
    min: null, max: null, mean: null, median: null, deviation: null };
  const values: number[] = [];
  for (const row of rows) {
    const cell = row.cells[index];
    if (!cell) continue;
    stats[cell.state]++;
    if (cell.value !== null) {
      values.push(cell.value);
      stats.latest = { at: row.at, value: cell.value };
    }
  }
  if (!values.length) return stats;
  values.sort((a, b) => a - b);
  const middle = Math.floor(values.length / 2);
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
  return { ...stats, min: values[0] ?? null, max: values.at(-1) ?? null, mean,
    median: values.length % 2 ? values[middle]! : (values[middle - 1]! + values[middle]!) / 2,
    deviation: values.length > 1 ? Math.sqrt(values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / (values.length - 1)) : null };
}

export function analyzeTelemetry(device: AnalyticsDevice, selection: AnalyticsSelection) {
  const anchor = device.latest ? Date.parse(device.latest.recordedAt) : device.asOf;
  const start = selection.range === "custom" ? localTimestamp(selection.start) : anchor - ranges[selection.range] * minute;
  const end = selection.range === "custom" ? localTimestamp(selection.end) : anchor;
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) {
    return { error: "Enter a valid start and end. The end must be after the start." } as const;
  }
  if (end - start > ranges["7 days"] * minute) return { error: "Choose a range of seven days or less." } as const;
  return analyzeTelemetryWindow(device, selection, start, end);
}

/** Projects existing packets into a caller's exact review window without replaying or extending the series. */
export function analyzeTelemetryWindow(device: AnalyticsDevice, selection: Pick<AnalyticsSelection, "sensor" | "series">,
  start: number, end: number) {
  const channels = selectedChannels(selection);
  const rows = device.history.flatMap(packet => {
    const time = Date.parse(packet.recordedAt);
    return time >= start && time <= end ? [{ time, at: packet.recordedAt,
      cells: channels.map(channel => sensorCell(packet, selection.sensor, channel)) }] : [];
  });
  const series = channels.map((channel, index) => ({ channel, stats: summarize(rows, index) }));
  // Availability is based on the most recent packet, independently of the selected range.
  const latest = device.latest;
  const available = latest !== null && channels.some(channel => sensorCell(latest, selection.sensor, channel).state === "valid");
  return { rows, series, start, end, available, ...sensorInfo[selection.sensor] } as const;
}

export type AnalyticsResult = Exclude<ReturnType<typeof analyzeTelemetry>, { error: string }>;

export function csvCell(value: string | number | null) {
  if (value === null) return "";
  if (typeof value === "number") return Number.isFinite(value) ? String(value) : "";
  const text = /^[\s\u0000-\u001f]*[=+\-@＝＋－＠]|^[\t\r\n]/u.test(value) ? "'" + value : value;
  return '"' + text.replaceAll('"', '""') + '"';
}

export function analyticsCsv(result: AnalyticsResult) {
  const encode = (cells: (string | number | null)[]) => cells.map(csvCell).join(",");
  const header = encode(["Timestamp (UTC)", "Sensor", "Unit", "Source",
    ...result.series.flatMap(({ channel }) => [channelLabels[channel], channelLabels[channel] + " validity"])]);
  return [header, ...result.rows.map(row => encode([
    row.at, result.label, result.unit, "simulated", ...row.cells.flatMap(cell => [cell.value, cell.state]),
  ]))].join("\r\n") + "\r\n";
}
