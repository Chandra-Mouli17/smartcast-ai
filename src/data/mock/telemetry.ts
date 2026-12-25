import type { SensorReading } from "../../types/telemetry.ts";

export const DEMO_DEVICE_ID = "demo-cast-001";

/** Fixed synthetic fixtures. No random values, live timestamps or patient data. */
export const telemetryFixtures: readonly SensorReading[] = [0, 1, 2, 3].map((index) => {
  const recordedAt = `2026-01-01T10:0${index}:00.000Z`;
  return {
    deviceId: DEMO_DEVICE_ID,
    source: "simulated",
    recordedAt,
    fsr: [
      { sensorId: "fsr-1", rawAdc: 1010 + index * 5, unit: "count", calibration: "uncalibrated" },
      { sensorId: "fsr-2", rawAdc: 1110 + index * 4, unit: "count", calibration: "uncalibrated" },
      { sensorId: "fsr-3", rawAdc: 1210 + index * 3, unit: "count", calibration: "uncalibrated" },
      { sensorId: "fsr-4", rawAdc: 1310 + index * 2, unit: "count", calibration: "uncalibrated" },
    ],
    environment: {
      temperatureCelsius: 29 + index * 0.1,
      relativeHumidityPercent: 55 + index,
      atmosphericPressureHpa: 1013.2,
    },
    motion: {
      accelerationMetersPerSecondSquared: { x: index * 0.02, y: 0.03, z: 9.81 },
      angularVelocityRadiansPerSecond: { x: 0.001, y: index * 0.002, z: 0 },
    },
    battery: { chargePercent: 82 - index, charging: false },
    connectivity: { status: "connected", lastSeenAt: recordedAt },
  };
});
