export type Vector3 = Readonly<{ x: number; y: number; z: number }>;
export type FsrId = "fsr-1" | "fsr-2" | "fsr-3" | "fsr-4";

/** Uncalibrated ADC counts: never interpret these as compartment pressure. */
export interface FsrReading {
  readonly sensorId: FsrId;
  readonly rawAdc: number;
  readonly unit: "count";
  readonly calibration: "uncalibrated";
}

export interface SensorReading {
  readonly deviceId: string;
  readonly source: "simulated";
  /** ISO 8601 UTC timestamp of the sample, not the page render. */
  readonly recordedAt: string;
  readonly fsr: readonly [FsrReading, FsrReading, FsrReading, FsrReading];
  readonly environment: {
    readonly temperatureCelsius: number;
    readonly relativeHumidityPercent: number;
    /** BME280 atmospheric pressure, never intracompartmental pressure. */
    readonly atmosphericPressureHpa: number;
  };
  readonly motion: {
    readonly accelerationMetersPerSecondSquared: Vector3;
    readonly angularVelocityRadiansPerSecond: Vector3;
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
  "loading" | "unavailable" | "error" | "stale" | "missing-charge" | "charging";

export type DeviceHistory = readonly SensorReading[] | null;

export type DeviceSnapshot =
  | { paired: false; status: "unpaired"; latest: null }
  | { paired: true; status: "loading" | "unavailable" | "error" | "connecting"; latest: null }
  | {
      paired: true;
      status: "connected" | "disconnected" | "stale";
      latest: SensorReading;
      history: readonly SensorReading[];
    };
