import test from "node:test";
import assert from "node:assert/strict";
import { createClinicalDashboard } from "../src/services/clinical-dashboard.ts";
import { createMedicalRecordService } from "../src/services/medical-records.ts";
import { reportPdf } from "../src/services/report-pdf.ts";
import { authorize } from "../src/services/portal-access.ts";
import { sectionKeys } from "../src/types/clinical-reports.ts";
import type { ReportRequest } from "../src/types/clinical-reports.ts";
import type { PortalSession } from "../src/types/portal-access.ts";
import { careRelationships } from "../src/data/mock/portal-accounts.ts";
import { samplePatientReference as patientId } from "../src/data/mock/accounts.ts";

const clock = new Date("2026-12-26T06:30:00Z");
const doctor: PortalSession = { actor: { id: "DEMO-D001", role: "doctor", status: "active", verification: "verified" },
  expiresAt: clock.getTime() + 86400000 };
const setup = (session: PortalSession | null = doctor) => createClinicalDashboard(session, { now: () => clock });
const request: ReportRequest = { patientId, type: "recovery", from: "2026-12-01", through: "2027-01-31", sections: sectionKeys };

test("only verified assigned clinicians can generate reports and export their own snapshots", () => {
  const patient: PortalSession = { ...doctor, actor: { id: patientId, patientId, role: "patient", status: "active" } };
  const pending: PortalSession = { ...doctor, actor: { ...doctor.actor, role: "doctor", verification: "pending" } };
  const reports = setup().reports;
  const report = reports.generate(request);
  for (const session of [null, patient, pending, { ...doctor, expiresAt: clock.getTime() }]) {
    const denied = setup(session).reports;
    assert.deepEqual(denied.sections(patientId), []);
    assert.throws(() => denied.generate(request), /unavailable/);
    assert.equal(denied.csv(report.id, patientId), null);
  }
  for (const id of ["unknown", "DEMO-P101", "DEMO-P102", "DEMO-P103"])
    assert.throws(() => reports.generate({ ...request, patientId: id }), /unavailable/);
  assert.equal(reports.reopen(report.id, "DEMO-P104"), null);
  assert.equal(reports.csv(report.id, "DEMO-P104"), null);
  assert.equal(reports.reopen("unknown", patientId), null);
  assert.equal(setup().reports.reopen(report.id, patientId), null);
  for (const permission of ["reports.read", "reports.export"] as const)
    assert.equal(authorize(doctor, { permission, patientId, surface: "patient-view" }, careRelationships, clock.getTime()), "denied");
});

test("report selection validates UTC dates, sections and empty results", () => {
  const reports = setup().reports;
  for (const from of ["", "2026-02-30", "2027-02-01", "2026-12-01T00:00:00Z"])
    assert.throws(() => reports.generate({ ...request, from }), /date/);
  assert.throws(() => reports.generate({ ...request, sections: [] }), /section/);
  assert.throws(() => reports.generate({ ...request, type: "alerts" }), /unavailable/);
  const report = reports.generate({ ...request, sections: ["symptoms"], from: "2026-12-26", through: "2026-12-26" });
  assert.equal(report.blocks.length, 1);
  assert.ok(report.blocks[0]!.tables[0]!.rows.every(row => String(row[0]).startsWith("2026-12-26")));
  const empty = reports.generate({ ...request, patientId: "DEMO-P104", type: "sensors", sections: ["sensors"] });
  assert.equal(empty.blocks[0]!.tables.length, 0);
  assert.equal(reports.csv(empty.id, empty.patientId), null);
});

test("snapshots preserve missing readings, units, zero pain and authorized data", () => {
  const reports = setup().reports;
  const report = reports.generate(request);
  const sensor = report.blocks.find(block => block.section === "sensors")!;
  assert.equal(sensor.series?.length, 11);
  assert.ok(sensor.series?.some(series => series.points.some(point => point.value === null)));
  const csv = reports.csv(report.id, patientId)!;
  for (const unit of ["°C", "% RH", "hPa", "ADC counts", "m/s²", "rad/s", "Battery charge (%)"])
    assert.ok(csv.includes(unit), unit);
  assert.match(csv, /,,"missing"/);
  assert.match(csv, /,0,"None reported"/);
  assert.match(csv, /"Requested","Request"/);
  assert.doesNotMatch(csv, /Revoked fixture|Lee Sample/);
  assert.equal(report.generatedAt, clock.toISOString());
  report.blocks.splice(0);
  assert.equal(reports.reopen(report.id, patientId)?.blocks.length, sectionKeys.length);
});

test("drafts stay private, finalized notes and amendments appear only in later snapshots", () => {
  const { reports, care } = setup();
  care.submitNote(patientId, "draft", { type: "create", content: {
    category: "Clinical observation", title: "Fictional note", encounterAt: clock.toISOString(),
    subjective: "Example", objective: "", assessment: "", plan: "", additional: "",
  } });
  const before = reports.generate(request);
  assert.doesNotMatch(JSON.stringify(before), /Fictional note/);
  const id = care.notes(patientId)!.rows[0]!.id;
  care.submitNote(patientId, "final", { type: "finalize", id, version: 1, confirmed: true });
  care.submitNote(patientId, "amend", { type: "amend", id, reason: "Correction", content: "Revised example" });
  assert.match(JSON.stringify(reports.generate(request)), /Revised example/);
  assert.doesNotMatch(JSON.stringify(reports.reopen(before.id, patientId)), /Fictional note/);
});

test("CSV preserves multiline content and protects formula text", () => {
  const { reports, appointments } = setup();
  const row = appointments.detail("DEMO-F01")!;
  appointments.submit({ action: "create", patientId, token: "booking", confirmed: true, booking: {
    ...row, startsAt: "2027-01-21T09:00:00.000Z", endsAt: "2027-01-21T09:30:00.000Z", purpose: ' =A1,"test"\nexample',
  } });
  const report = reports.generate({ ...request, type: "appointments", sections: ["appointments"] });
  assert.ok(reports.csv(report.id, patientId)?.includes('"\'=A1,""test""\nexample"'));
});

test("expiry, relationship revocation, session replacement and disposal invalidate exports", () => {
  let active = true;
  let time = clock;
  const links = [...careRelationships];
  const dashboard = createClinicalDashboard(doctor, { now: () => time, relationships: links, isCurrent: () => active });
  const reports = dashboard.reports;
  const report = reports.generate(request);
  const check = () => {
    assert.deepEqual(reports.history(), []);
    assert.equal(reports.reopen(report.id, patientId, true), null);
    assert.equal(reports.csv(report.id, patientId), null);
  };
  active = false;
  check();
  active = true;
  time = new Date(doctor.expiresAt);
  check();
  time = clock;
  links[0] = { ...links[0]!, status: "revoked" };
  check();
  links[0] = careRelationships[0]!;
  dashboard.dispose();
  check();
});

test("patient records contain only the explicitly issued baseline report for its owner", () => {
  const own = createMedicalRecordService({ patientId }).getSnapshot();
  const other = createMedicalRecordService({ patientId: "DEMO-P104" }).getSnapshot();
  assert.ok(own.status === "ready" && own.records.some(item => item.patientVisibleReportFor === patientId));
  assert.ok(other.status === "ready" && !other.records.length);
  const report = setup().reports.generate(request);
  assert.doesNotMatch(JSON.stringify(createMedicalRecordService().getSnapshot()), new RegExp(report.id));
});

test("PDF export produces a real multipage document", async () => {
  const report = setup().reports.generate(request);
  const bytes = await reportPdf(report);
  assert.equal(bytes.subarray(0, 5).toString(), "%PDF-");
  assert.match(bytes.subarray(-20).toString(), /%%EOF/);
  assert.match(bytes.toString("latin1"), /\/Count [2-9]/);
});
