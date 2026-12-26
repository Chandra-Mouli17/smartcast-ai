import assert from "node:assert/strict";
import test from "node:test";
import { DEMO_DEVICE_ID, telemetryFixtures } from "../src/data/mock/telemetry.ts";
import { batterySeries, demoTelemetryFreshnessMs, deviceSnapshot, sampleTime, telemetryFreshness, unavailableAssessments } from "../src/services/device.ts";
import { readDevice } from "../src/services/sensor-service.ts";
import { simulatedSensorService } from "../src/services/simulated-sensor-service.ts";

test("one device history read provides the latest sensor and battery data", async () => {
  let reads = 0;
  const data = await readDevice({
    async getLatest() { throw new Error("unexpected redundant read"); },
    async getHistory(id) {
      reads++;
      assert.equal(id, DEMO_DEVICE_ID);
      return simulatedSensorService.getHistory(id);
    },
  });
  assert.equal(reads,1);
  const result = deviceSnapshot(data,"connected");
  assert.ok(result.latest);
  assert.equal(result.paired,true);
  assert.deepEqual(result.latest, await simulatedSensorService.getLatest(DEMO_DEVICE_ID));
  assert.equal(result.latest, result.history.at(-1));
  const points = batterySeries(result.history);
  assert.deepEqual(points.map(p => p.charge),[82,81,80,79]);
  assert.equal(points.at(-1)?.recordedAt,result.latest.recordedAt);
  assert.equal(sampleTime(result.latest.recordedAt),"26 Dec 2026, 06:15 UTC");
});

test("sample freshness uses packet age independently of the reported connection", () => {
  const connected = deviceSnapshot(telemetryFixtures, "connected");
  const offline = deviceSnapshot(telemetryFixtures, "disconnected");
  assert.ok(connected.latest && offline.latest);
  const time = Date.parse(connected.latest.recordedAt);
  assert.equal(telemetryFreshness(offline.latest, time), "current");
  assert.equal(telemetryFreshness(connected.latest, time + demoTelemetryFreshnessMs), "current");
  assert.equal(telemetryFreshness(connected.latest, time + demoTelemetryFreshnessMs + 1), "stale");
  assert.equal(telemetryFreshness(offline.latest, time + demoTelemetryFreshnessMs + 1), "stale");
  assert.equal(telemetryFreshness(connected.latest, time, true), "stale");
  assert.equal(telemetryFreshness(connected.latest, time - 1), "unavailable");
  assert.equal(telemetryFreshness(null, time), "unavailable");
});

test("movement, pressure and orientation report unavailable without an algorithm", () => {
  assert.deepEqual(unavailableAssessments, {
    movement: { status: "unavailable" }, pressure: { status: "unavailable" }, orientation: { status: "unavailable" },
  });
});

test("old readings retain their timestamps and never appear as a fresh connection", () => {
  const original = structuredClone(telemetryFixtures);
  for (const mode of ["disconnected","stale"] as const) {
    const result = deviceSnapshot(telemetryFixtures,mode);
    assert.equal(result.status,mode);
    assert.ok(result.latest);
    assert.equal(result.latest.connectivity.status,mode === "stale" ? "connected" : "disconnected");
    assert.equal(result.latest.recordedAt,original.at(-1)?.recordedAt);
    assert.equal(result.latest,result.history.at(-1));
    assert.deepEqual(result.latest.battery,original.at(-1)?.battery);
  }
  assert.deepEqual(telemetryFixtures,original);
});

test("empty history and adapter failures are distinct and cannot expose old data", async () => {
  const failed = await readDevice({...simulatedSensorService, async getHistory() { throw new Error("offline"); }});
  assert.equal(deviceSnapshot(failed,"connected").status,"error");
  assert.equal(deviceSnapshot([],"connected").status,"unavailable");
  for (const mode of ["unpaired","connecting","loading","error","unavailable"] as const) {
    const device = deviceSnapshot(telemetryFixtures,mode);
    assert.equal(device.paired,mode !== "unpaired");
    assert.equal(device.status,mode);
    assert.equal(device.latest,null);
    assert.ok(!("history" in device));
  }
});

test("missing charge stays absent, recorded zero remains zero and charging is optional", () => {
  const missing = deviceSnapshot(telemetryFixtures,"missing-charge");
  assert.ok(missing.latest);
  assert.equal(missing.latest.battery.charging,undefined);
  assert.deepEqual(batterySeries(missing.history).map(p=>p.charge),[82,81,80,null]);
  const zero = {...missing.latest, battery:{chargePercent:0}};
  assert.equal(batterySeries([zero])[0]?.charge,0);
  assert.equal(deviceSnapshot(telemetryFixtures,"charging").latest?.battery.charging,true);
  assert.equal(telemetryFixtures.at(-1)?.battery.charging,false);
  assert.deepEqual(batterySeries([]),[]);
});
