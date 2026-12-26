import assert from "node:assert/strict";
import test from "node:test";
import { bufferLimit, createTelemetryProvider, minute, ranges, simulateSample, validateSample, type Range } from "../src/services/telemetry-stream.ts";
import { applyScenario } from "../src/services/device.ts";
import { measurement, trend } from "../src/lib/trends.ts";
import { telemetryFixtures } from "../src/data/mock/telemetry.ts";

const epoch = Date.parse("2026-12-26T02:30:00.000Z");
const row = simulateSample(epoch,42);

test("seed, clock and channel identity are repeatable and independent of Date.now", () => {
  assert.deepEqual(row,simulateSample(epoch,42));
  assert.notDeepEqual(row,simulateSample(epoch,43));
  assert.equal(row.recordedAt,new Date(epoch).toISOString());
  assert.deepEqual(row.fsr.map(s=>s.sensorId),["fsr-1"]);
  assert.throws(()=>createTelemetryProvider({intervalMs:0}));
  const fixed = createTelemetryProvider({fixed:true});
  const stop = fixed.subscribe(()=>{});
  assert.deepEqual(fixed.getSnapshot()?.slice(-4),telemetryFixtures);
  stop();
});

test("a single 5-second timer serves all subscribers, pause and disconnect freeze samples and cleanup stops it", t=>{
  t.mock.timers.enable({apis:["Date","setInterval"],now:epoch});
  const provider = createTelemetryProvider();
  let a = 0, b = 0;
  const stopA = provider.subscribe(()=>a++);
  const stopB = provider.subscribe(()=>b++);
  const initial = provider.getSnapshot();
  assert.equal(initial?.at(-1)?.recordedAt,row.recordedAt);
  t.mock.timers.tick(4999);
  assert.equal(initial,provider.getSnapshot());
  t.mock.timers.tick(1);
  assert.equal(a,2);
  assert.equal(b,1);
  assert.equal(provider.getSnapshot()?.at(-1)?.recordedAt,new Date(epoch+5000).toISOString());
  stopA();
  for (const mode of ["paused","disconnected","stale","unpaired","error","loading","connecting","unavailable"] as const) {
    provider.setMode(mode);
    const frozen = provider.getSnapshot();
    t.mock.timers.tick(10000);
    assert.equal(provider.getSnapshot(),frozen);
  }
  provider.setMode("connected");
  assert.equal(Date.parse(provider.getSnapshot()!.at(-1)!.recordedAt),Date.now());
  assert.equal(provider.getSnapshot()!.at(-2)?.environment.temperatureCelsius,null);
  assert.equal(provider.getSnapshot()!.at(-2)?.battery.chargePercent,null);
  t.mock.timers.tick(5000);
  assert.equal(b,3);
  stopB();
  const final = provider.getSnapshot();
  t.mock.timers.tick(10000);
  assert.equal(final,provider.getSnapshot());
  assert.equal(a,2);
});

test("buffer stays bounded and chronological over repeated custom-interval updates",t=>{
  t.mock.timers.enable({apis:["Date","setInterval"],now:epoch});
  const source = createTelemetryProvider({intervalMs:1000});
  const stop = source.subscribe(()=>{});
  for (let i=0;i<1400;i++) {
    t.mock.timers.tick(1000);
    assert.ok(source.getSnapshot()!.length<=bufferLimit);
  }
  const times = source.getSnapshot()!.map(s=>Date.parse(s.recordedAt));
  assert.ok(times.every((time,index)=>!index || time>times[index-1]!));
  assert.equal(times.at(-1),Date.now());
  stop();
});

test("synthetic history covers each selected period, includes the latest value and keeps gaps",()=>{
  const source = createTelemetryProvider({now:()=>epoch});
  const stop = source.subscribe(()=>{});
  const history = source.getSnapshot()!;
  for (const key of Object.keys(ranges) as Range[]) {
    const points = trend(history,"temperature",key);
    assert.equal(points.at(-1)?.time,epoch);
    assert.equal(points[0]?.time,epoch-ranges[key]*minute);
    assert.equal(points.at(-1)?.value,row.environment.temperatureCelsius);
  }
  const partial = applyScenario(simulateSample(epoch+5000,42),"partial");
  const last = simulateSample(epoch+10000,42);
  for (const metric of ["humidity","force"] as const) {
    const points = trend([row,partial,last],metric,"1 hour");
    assert.equal(points.length,3);
    assert.equal(points[1]?.value,null);
  }
  const empty = applyScenario(row,"missing-sensors");
  for (const metric of ["temperature","humidity","force","motion","rotation"] as const) {
    assert.equal(measurement(empty,metric),null);
    assert.deepEqual(trend([],metric,"1 hour"),[]);
  }
  assert.equal(measurement({...row,motion:{...row.motion,accelerationMetersPerSecondSquared:{x:3,y:4,z:0}}},"motion"),5);
  stop();
});

test("adapter rejects bad units, non-finite values, impossible percentages, wrong devices and malformed timestamps",()=>{
  for (const invalid of [
    {...row,deviceId:"wrong"},
    {...row,recordedAt:"2026-12-26"},
    {...row,battery:{chargePercent:-1}},
    {...row,environment:{...row.environment,relativeHumidityPercent:101}},
    {...row,environment:{...row.environment,temperatureCelsius:Infinity}},
    {...row,fsr:[]},
    {...row,fsr:[{...row.fsr[0]!,rawAdc:4096}]},
    {...row,motion:{...row.motion,angularVelocityRadiansPerSecond:{x:NaN,y:1,z:2}}},
  ]) assert.throws(()=>validateSample(invalid));
  assert.throws(()=>validateSample(JSON.parse(JSON.stringify(row).replace('"count"','"N"'))));
  assert.equal(validateSample({...row,battery:{chargePercent:0}}).battery.chargePercent,0);
  assert.equal(validateSample(applyScenario(row,"missing-sensors")).fsr[0]?.rawAdc,null);
});
