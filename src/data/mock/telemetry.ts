import type { FsrId, SensorReading } from "../../types/telemetry.ts";

export const DEMO_DEVICE_ID = "demo-cast-001";
export const prototype = {
  board:"ESP32-C3 Mini", fsrIds:["fsr-1"], environment:"BME280", motion:"MPU6050",
} as const satisfies {board:string; fsrIds:readonly FsrId[]; environment:string; motion:string};

/** Fixed synthetic fixtures. No random values, live timestamps or patient data. */
export const telemetryFixtures: readonly SensorReading[] = [0, 1, 2, 3].map((index) => {
  const recordedAt = `2026-12-26T06:${12 + index}:00.000Z`;
  return {
    deviceId: DEMO_DEVICE_ID,
    source: "simulated",
    recordedAt,
    fsr: prototype.fsrIds.map(sensorId => ({
      sensorId, rawAdc:1010 + index * 5, unit:"count" as const, calibration:"uncalibrated" as const,
    })),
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
