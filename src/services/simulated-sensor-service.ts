import { DEMO_DEVICE_ID, telemetryFixtures } from "../data/mock/telemetry.ts";
import type { SensorService } from "../types/telemetry.ts";

function assertDemoDevice(deviceId: string): void {
  if (deviceId !== DEMO_DEVICE_ID) throw new Error("Unknown demonstration device.");
}

export const simulatedSensorService: SensorService = {
  async getLatest(deviceId) {
    assertDemoDevice(deviceId);
    const latest = telemetryFixtures.at(-1);
    if (!latest) throw new Error("No demonstration readings available.");
    return structuredClone(latest);
  },
  async getHistory(deviceId) {
    assertDemoDevice(deviceId);
    return structuredClone(telemetryFixtures);
  },
};
