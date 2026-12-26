import assert from "node:assert/strict";
import test from "node:test";
import { DEMO_DEVICE_ID } from "../src/data/mock/telemetry.ts";
import { simulatedSensorService as service } from "../src/services/simulated-sensor-service.ts";

test("latest sample uses one uncalibrated FSR and explicitly simulated units", async () => {
  const reading = await service.getLatest(DEMO_DEVICE_ID);
  assert.equal(reading.source, "simulated");
  assert.deepEqual(reading.fsr.map((sensor) => sensor.sensorId), ["fsr-1"]);
  assert.equal(reading.fsr[0]?.rawAdc,1025);
  for (const sensor of reading.fsr) {
    assert.equal(sensor.unit, "count");
    assert.equal(sensor.calibration, "uncalibrated");
    assert.ok(sensor.rawAdc !== null && Number.isInteger(sensor.rawAdc) && sensor.rawAdc >= 0 && sensor.rawAdc <= 4095);
  }
  assert.equal(reading.environment.temperatureCelsius, 29.3);
  assert.equal(reading.environment.relativeHumidityPercent, 58);
  assert.equal(reading.environment.atmosphericPressureHpa, 1013.2);
  assert.deepEqual(reading.motion.accelerationMetersPerSecondSquared, { x: 0.06, y: 0.03, z: 9.81 });
  assert.deepEqual(reading.motion.angularVelocityRadiansPerSecond, { x: 0.001, y: 0.006, z: 0 });
  assert.equal(reading.battery.chargePercent, 79);
  assert.equal(reading.battery.charging, false);
  assert.equal(reading.connectivity.status, "connected");
  assert.equal(reading.connectivity.lastSeenAt, reading.recordedAt);
});

test("history is deterministic, chronological and ends at the latest sample", async () => {
  const history = await service.getHistory(DEMO_DEVICE_ID);
  assert.equal(history.length, 4);
  assert.deepEqual(history, await service.getHistory(DEMO_DEVICE_ID));
  const timestamps = history.map((reading) => Date.parse(reading.recordedAt));
  assert.ok(timestamps.every(Number.isFinite));
  assert.deepEqual(timestamps, [...timestamps].sort((a, b) => a - b));
  assert.equal(new Set(timestamps).size, history.length);
  assert.deepEqual(history.at(-1), await service.getLatest(DEMO_DEVICE_ID));
});

test("callers cannot mutate the backing fixtures through returned data", async () => {
  const history = await service.getHistory(DEMO_DEVICE_ID);
  const snapshot = JSON.stringify(history);
  // Deliberately bypass compile-time readonly to verify isolation at runtime.
  const mutable = history as unknown as { fsr: { rawAdc: number }[]; battery: { chargePercent: number } }[];
  const first = mutable[0];
  assert.ok(first?.fsr[0]);
  first.fsr[0].rawAdc = 0;
  first.battery.chargePercent = 0;
  assert.equal(JSON.stringify(await service.getHistory(DEMO_DEVICE_ID)), snapshot);
});

test("unknown devices are rejected rather than returning unrelated telemetry", async () => {
  await assert.rejects(service.getLatest("unknown"), /Unknown demonstration device/);
  await assert.rejects(service.getHistory(""), /Unknown demonstration device/);
});
