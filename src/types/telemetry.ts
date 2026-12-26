export type Vector3 = Readonly<{ x: number; y: number; z: number }>;
export type FsrId = `fsr-${number}`;
export type TelemetryFreshness = "current" | "stale" | "unavailable";

export type AlgorithmProvenance = Readonly<{ algorithmId: string; version: string }>;
export type SensorAssessment<T> =
  | { readonly status: "available"; readonly value: T; readonly evaluatedAt: string; readonly provenance: AlgorithmProvenance }
  | { readonly status: "unavailable"; readonly evaluatedAt?: string; readonly provenance?: AlgorithmProvenance };
export type SensorClassification = SensorAssessment<"normal" | "abnormal">;
export type OrientationEstimate = SensorAssessment<Readonly<{
  roll: number; pitch: number; yaw: number; unit: "degrees"; referenceFrame: string;
}>>;
export interface SensorAssessments {
  readonly movement: SensorClassification;
  readonly pressure: SensorClassification;
  readonly orientation: OrientationEstimate;
}

/** Uncalibrated ADC counts: never interpret these as compartment pressure. */
export interface FsrReading {
  readonly sensorId: FsrId;
  readonly rawAdc: number | null;
  readonly unit: "count";
  readonly calibration: "uncalibrated";
}

export interface SensorReading {
  readonly deviceId: string;
  readonly source: "simulated";
  /** ISO 8601 UTC timestamp of the sample, not the page render. */
  readonly recordedAt: string;
  readonly fsr: readonly FsrReading[];
  readonly environment: {
    readonly temperatureCelsius: number | null;
    readonly relativeHumidityPercent: number | null;
    /** BME280 atmospheric pressure, never intracompartmental pressure. */
    readonly atmosphericPressureHpa: number | null;
  };
  readonly motion: {
    readonly accelerationMetersPerSecondSquared: Vector3 | null;
    readonly angularVelocityRadiansPerSecond: Vector3 | null;
  };
  readonly battery: {
    readonly chargePercent: number | null;
    readonly charging?: boolean;
  };
  readonly connectivity: {
    readonly status: "connected" | "disconnected";
    readonly lastSeenAt: string;
  };
}

/** Future HTTP adapters must implement this contract and map validated DTOs to it. */
export interface SensorService {
  getLatest(deviceId: string): Promise<SensorReading>;
  getHistory(deviceId: string): Promise<readonly SensorReading[]>;
}

export type DeviceMode = "connected" | "disconnected" | "connecting" | "unpaired" |
  "loading" | "unavailable" | "error" | "stale" | "missing-charge" | "charging" |
  "missing-sensors" | "partial" | "paused";

export type DeviceHistory = readonly SensorReading[] | null;

export type DeviceSnapshot =
  | { paired: false; status: "unpaired"; latest: null }
  | { paired: true; status: "loading" | "unavailable" | "error" | "connecting"; latest: null }
  | {
      paired: true;
      status: "connected" | "disconnected" | "stale" | "paused";
      latest: SensorReading;
      history: readonly SensorReading[];
    };

export interface TelemetryProvider {
  readonly fixed: boolean;
  readonly intervalMs: number;
  subscribe(listener: () => void): () => void;
  getSnapshot(): DeviceHistory | undefined;
  setMode(mode: DeviceMode): void;
}
