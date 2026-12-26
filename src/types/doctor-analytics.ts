import type { Connectivity } from "./clinical-dashboard";
import type { SensorReading, TelemetryFreshness } from "./telemetry";

export type AnalyticsSensor = "temperature" | "humidity" | "airPressure" | "fsr" | "acceleration" | "gyroscope" | "battery";
export type AnalyticsChannel = "value" | "x" | "y" | "z" | "magnitude";
export type SeriesSelection = "value" | "xyz" | Exclude<AnalyticsChannel, "value">;
export type SampleState = "valid" | "missing" | "invalid";
export type AnalyticsScenario = "sample" | "missing" | "empty" | "error";
export type AnalyticsRange = "1 hour" | "6 hours" | "24 hours" | "7 days" | "custom";
export type AnalyticsSelection = {
  sensor: AnalyticsSensor;
  series: SeriesSelection;
  range: AnalyticsRange;
  start: string;
  end: string;
};

export interface AnalyticsPatient {
  patientId: string;
  name: string;
}

export interface AnalyticsDevice {
  patient: AnalyticsPatient;
  deviceId: string | null;
  connectivity: Connectivity;
  freshness: TelemetryFreshness;
  asOf: number;
  latest: SensorReading | null;
  history: readonly SensorReading[];
}

export type AnalyticsRead =
  | { status: "denied" | "error" }
  | { status: "ready"; device: AnalyticsDevice };

export interface AnalyticsCell {
  value: number | null;
  state: SampleState;
}

export interface AnalyticsRow {
  time: number;
  at: string;
  cells: readonly AnalyticsCell[];
}

export interface AnalyticsStats {
  valid: number;
  missing: number;
  invalid: number;
  latest: { at: string; value: number } | null;
  min: number | null;
  max: number | null;
  mean: number | null;
  median: number | null;
  deviation: number | null;
}
