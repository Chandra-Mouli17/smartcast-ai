import assert from "node:assert/strict";
import test from "node:test";
import { samplePatientReference } from "../src/data/mock/accounts.ts";
import { careRelationships, sampleDoctors } from "../src/data/mock/portal-accounts.ts";
import { createClinicalDashboard } from "../src/services/clinical-dashboard.ts";
import { analyticsCsv, analyticsDevice, analyzeTelemetry, csvCell, localDateInput, sensorCell } from "../src/services/doctor-analytics.ts";
import { DEMO_DEVICE_ID, telemetryFixtures } from "../src/data/mock/telemetry.ts";
import type { AnalyticsSelection } from "../src/types/doctor-analytics.ts";
import type { PortalSession } from "../src/types/portal-access.ts";
import type { SensorReading } from "../src/types/telemetry.ts";

const anchor = Date.parse("2026-12-26T06:30:00Z");
const options = { now: () => new Date(anchor) };
const doctor: PortalSession = { actor: {
  id: sampleDoctors[0].id, role: "doctor", status: "active", verification: "verified",
}, expiresAt: anchor + 1_800_000 };
const defaults: AnalyticsSelection = { sensor: "temperature", series: "value", range: "1 hour", start: "", end: "" };
const patient = { patientId: samplePatientReference, name: "Fictional sample" };

test("analytics denies unknown, revoked, pending and unassigned subjects for reads and exports", () => {
  const service = createClinicalDashboard(doctor, options);
  assert.deepEqual(service.analyticsPatients().map(row => row.patientId), ["DEMO-P001", "DEMO-P104", "DEMO-P105", "DEMO-P106"]);
  for (const id of ["", "DEMO-P101", "DEMO-P102", "DEMO-P103", "never-existed"]) {
    assert.deepEqual(service.readAnalytics(id, "sample"), { status: "denied" });
    assert.deepEqual(service.readAnalytics(id, "error"), { status: "denied" });
    assert.equal(service.exportAnalytics(id, "sample", defaults), null);
  }
  const withoutAssignments = createClinicalDashboard(doctor, { ...options, relationships: [] });
  assert.deepEqual(withoutAssignments.analyticsPatients(), []);
  assert.equal(withoutAssignments.exportAnalytics(patient.patientId, "sample", defaults), null);
  const duplicate = createClinicalDashboard(doctor, { ...options, relationships: [...careRelationships, ...careRelationships] });
  assert.deepEqual(duplicate.readAnalytics(patient.patientId, "sample"), { status: "denied" });
});

test("only the active verified current doctor can read or export and session loss invalidates a prior selection", () => {
  let now = anchor;
  let current = true;
  const service = createClinicalDashboard(doctor, { now: () => new Date(now), isCurrent: () => current });
  assert.ok(service.exportAnalytics(patient.patientId, "sample", defaults));
  current = false;
  assert.deepEqual(service.analyticsPatients(), []);
  assert.deepEqual(service.readAnalytics(patient.patientId, "sample"), { status: "denied" });
  assert.equal(service.exportAnalytics(patient.patientId, "sample", defaults), null);
  current = true;
  now = doctor.expiresAt;
  assert.equal(service.exportAnalytics(patient.patientId, "sample", defaults), null);
  for (const actor of [
    { ...doctor.actor, verification: "pending" },
    { ...doctor.actor, verification: "suspended", status: "suspended" },
    { id: patient.patientId, role: "patient", patientId: patient.patientId, status: "active" },
  ] as const) {
    const denied = createClinicalDashboard({ actor, expiresAt: doctor.expiresAt }, options);
    assert.deepEqual(denied.analyticsPatients(), []);
    assert.deepEqual(denied.readAnalytics(patient.patientId, "sample"), { status: "denied" });
    assert.equal(denied.exportAnalytics(patient.patientId, "sample", defaults), null);
  }
});

test("history is deterministic, bounded, owned by the mapped device and stale independently of connection", () => {
  const service = createClinicalDashboard(doctor, options);
  const read = service.readAnalytics(patient.patientId, "sample");
  assert.equal(read.status, "ready");
  assert.deepEqual(service.readAnalytics(patient.patientId, "sample"), read);
  const { device } = read;
  assert.equal(device.deviceId, DEMO_DEVICE_ID);
  assert.equal(device.connectivity, "Connected");
  assert.equal(device.freshness, "stale");
  assert.ok(device.history.length > 100 && device.history.length <= 600);
  assert.ok(device.history.every(row => row.deviceId === DEMO_DEVICE_ID));
  assert.equal(device.latest?.recordedAt, "2026-12-26T06:15:00.000Z");
  assert.equal(device.latest?.recordedAt, service.patientProfile(patient.patientId)?.device?.latest?.recordedAt);
  const concurrent = createClinicalDashboard(doctor, { now: () => new Date(anchor + 10_000) });
  const other = concurrent.readAnalytics(patient.patientId, "sample");
  assert.equal(other.status, "ready");
  assert.equal(other.device.latest?.recordedAt, "2026-12-26T06:15:10.000Z");
  assert.equal(read.device.latest?.recordedAt, "2026-12-26T06:15:00.000Z");
  for (const [id, connection] of [["DEMO-P104", "Offline"], ["DEMO-P105", "Unknown"], ["DEMO-P106", "No device assigned"]] as const) {
    const deviceRead = service.readAnalytics(id, "sample");
    assert.equal(deviceRead.status, "ready");
    assert.equal(deviceRead.device.connectivity, connection);
    assert.equal(deviceRead.device.freshness, "unavailable");
    assert.equal(deviceRead.device.latest, null);
    assert.deepEqual(deviceRead.device.history, []);
    assert.equal(service.exportAnalytics(id, "sample", defaults), null);
  }
});

test("range selection shares rows between calculations and export and rejects invalid custom times", () => {
  const service = createClinicalDashboard(doctor, options);
  const read = service.readAnalytics(patient.patientId, "sample");
  assert.equal(read.status, "ready");
  const last = Date.parse(read.device.latest!.recordedAt);
  const start = localDateInput(last - 120_000);
  const end = localDateInput(last - 60_000);
  const selection = { ...defaults, range: "custom", start, end } as const;
  const result = analyzeTelemetry(read.device, selection);
  assert.ok("rows" in result);
  assert.deepEqual(result.rows.map(row => row.time), [last - 120_000, last - 60_000]);
  assert.equal(service.exportAnalytics(patient.patientId, "sample", selection), analyticsCsv(result));
  for (const invalid of [
    { ...selection, end: start },
    { ...selection, start: "2026-02-30T11:30" },
    { ...selection, start: localDateInput(last - 8 * 24 * 3600_000) },
  ]) {
    assert.ok("error" in analyzeTelemetry(read.device, invalid));
    assert.equal(service.exportAnalytics(patient.patientId, "sample", invalid), null);
  }
  const week = analyzeTelemetry(read.device, { ...defaults, range: "7 days" });
  assert.ok("rows" in week && week.rows.length === read.device.history.length);
});

test("statistics keep zero and exclude missing and invalid values with sample standard deviation", () => {
  const values = [0, 4, null, Infinity, 8];
  const rows = values.map((value, index): SensorReading => ({
    ...telemetryFixtures[0]!, recordedAt: new Date(anchor - (values.length - index) * 60_000).toISOString(),
    environment: { ...telemetryFixtures[0]!.environment, temperatureCelsius: value },
  }));
  const device = analyticsDevice(patient, "Connected", DEMO_DEVICE_ID, rows, anchor, "sample");
  const result = analyzeTelemetry(device, defaults);
  assert.ok("rows" in result);
  assert.deepEqual(result.rows.map(row => row.cells[0]?.state), ["valid", "valid", "missing", "invalid", "valid"]);
  assert.deepEqual(result.series[0]?.stats, { valid: 3, missing: 1, invalid: 1, latest: { value: 8, at: rows[4]!.recordedAt },
    min: 0, max: 8, mean: 4, median: 4, deviation: 4 });
  const csv = analyticsCsv(result);
  assert.match(csv, /,"simulated",0,"valid"/);
  assert.match(csv, /,"simulated",,"missing"/);
  assert.match(csv, /,"simulated",,"invalid"/);
  assert.doesNotMatch(csv, /DEMO-P001|Fictional sample|demo-cast-001/);
});

test("motion axis calculations and magnitude use compatible units and preserve validity", () => {
  const packet = telemetryFixtures.at(-1)!;
  const sample = { ...packet, motion: { accelerationMetersPerSecondSquared: { x: 3, y: 0, z: 4 },
    angularVelocityRadiansPerSecond: { x: -0.2, y: 0, z: 0.5 } } };
  assert.deepEqual(sensorCell(sample, "acceleration", "magnitude"), { value: 5, state: "valid" });
  assert.deepEqual(sensorCell(sample, "gyroscope", "y"), { value: 0, state: "valid" });
  const broken = { ...sample, motion: { ...sample.motion, accelerationMetersPerSecondSquared: { x: NaN, y: 0, z: 4 } } };
  assert.equal(sensorCell(broken, "acceleration", "magnitude").state, "invalid");
  assert.equal(sensorCell(broken, "acceleration", "y").state, "valid");
  const device = analyticsDevice(patient, "Connected", DEMO_DEVICE_ID, [sample], anchor, "sample");
  const result = analyzeTelemetry(device, { ...defaults, sensor: "gyroscope", series: "xyz" });
  assert.ok("rows" in result);
  assert.equal(result.unit, "rad/s");
  assert.deepEqual(result.series.map(({ stats }) => stats.latest?.value), [-0.2, 0, 0.5]);
  assert.ok(result.series.every(({ stats }) => stats.deviation === null));
});

test("empty, unavailable and service failure remain separate and cannot create substitute measurements", () => {
  const service = createClinicalDashboard(doctor, options);
  assert.equal(service.readAnalytics(patient.patientId, "error").status, "error");
  assert.equal(service.exportAnalytics(patient.patientId, "error", defaults), null);
  const missing = service.readAnalytics(patient.patientId, "missing");
  assert.equal(missing.status, "ready");
  assert.equal(missing.device.connectivity, "Connected");
  assert.equal(missing.device.freshness, "stale");
  const result = analyzeTelemetry(missing.device, defaults);
  assert.ok("rows" in result);
  assert.ok(!result.available && result.rows.length > 0);
  assert.equal(result.series[0]?.stats.mean, null);
  assert.equal(result.series[0]?.stats.missing, result.rows.length);
  assert.equal(service.exportAnalytics(patient.patientId, "empty", defaults), null);
});

test("CSV quotes text, neutralizes spreadsheet formulas and exports validated numeric negatives as numbers", () => {
  assert.equal(csvCell('reading, "quoted"'), '"reading, ""quoted"""');
  for (const danger of ["=1+1", "+1", "-1", "@data", " \t=1", "\ncell", "＝1"]) {
    assert.equal(csvCell(danger), `"'${danger}"`);
  }
  assert.equal(csvCell(-1.5), "-1.5");
  assert.equal(csvCell(null), "");
  assert.equal(csvCell(NaN), "");
});
