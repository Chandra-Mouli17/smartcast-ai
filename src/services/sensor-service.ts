import { parseDataSource } from "../lib/env.ts";
import type { SensorService } from "../types/telemetry.ts";
import { simulatedSensorService } from "./simulated-sensor-service.ts";

/** Single integration point. Live adapters and credentials are out of Phase 01. */
export function getSensorService(): SensorService {
  parseDataSource(process.env.NEXT_PUBLIC_DATA_SOURCE);
  return simulatedSensorService;
}
