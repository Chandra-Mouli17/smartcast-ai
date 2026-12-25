import { parseDataSource } from "../lib/env.ts";
import type { DeviceHistory, SensorService } from "../types/telemetry.ts";
import { DEMO_DEVICE_ID } from "../data/mock/telemetry.ts";
import { simulatedSensorService } from "./simulated-sensor-service.ts";

/** Single integration point. Live adapters and credentials are out of Phase 01. */
export function getSensorService(): SensorService {
  parseDataSource(process.env.NEXT_PUBLIC_DATA_SOURCE);
  return simulatedSensorService;
}

// One chronological series per route. Its final sample is the only source of latest values.
export async function readDevice(service = getSensorService()): Promise<DeviceHistory> {
  try {
    return await service.getHistory(DEMO_DEVICE_ID);
  } catch {
    return null;
  }
}
