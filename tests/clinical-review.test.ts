import assert from "node:assert/strict";
import test from "node:test";
import { createClinicalDashboard } from "../src/services/clinical-dashboard.ts";
import { comparisonWindow, compareSymptoms, reviewRecords, reviewSymptoms } from "../src/services/clinical-review.ts";
import { medicalDocuments } from "../src/data/mock/medical-documents.ts";
import { sampleDiary } from "../src/data/mock/symptom-diary.ts";
import { samplePatientReference } from "../src/data/mock/accounts.ts";
import type { PortalSession } from "../src/types/portal-access.ts";

const id = samplePatientReference;
const now = new Date("2026-12-26T06:30:00Z");
const doctor: PortalSession = { actor: { id: "DEMO-D001", role: "doctor", status: "active", verification: "verified" },
  expiresAt: now.getTime() + 60_000 };
const clock = { now: () => now };

test("reviews and document actions deny unknown, unassigned, pending, revoked and wrong-owner requests", () => {
  const service = createClinicalDashboard(doctor, clock);
  for (const subject of ["unknown", "DEMO-P101", "DEMO-P102", "DEMO-P103"]) {
    assert.deepEqual(service.review.records(subject), { status: "denied" });
    assert.deepEqual(service.review.symptoms(subject), { status: "denied" });
    assert.equal(service.review.document(subject, "scan"), null);
    assert.deepEqual(service.reviewTelemetry(subject), { status: "denied" });
  }
  for (const subject of ["DEMO-P104", "DEMO-P105", "DEMO-P106"]) {
    const result = service.review.records(subject);
    const diary = service.review.symptoms(subject);
    assert.equal(result.status, "ready");
    assert.equal(diary.status, "ready");
    assert.deepEqual(result.rows, []);
    assert.deepEqual(diary.rows, []);
    assert.equal(service.review.document(subject, "scan"), null);
  }
  assert.equal(service.review.document(id, "scan")?.attachment?.format, "JPEG");
  assert.equal(service.review.document(id, "unknown"), null);
});

test("preview and download lookup reauthorizes against the current clinician and expiry", () => {
  let current = true;
  let time = now;
  const service = createClinicalDashboard(doctor, { now: () => time, isCurrent: () => current });
  assert.ok(service.review.document(id, "prescription"));
  current = false;
  assert.equal(service.review.document(id, "prescription"), null);
  assert.deepEqual(service.review.symptoms(id), { status: "denied" });
  current = true;
  time = new Date(doctor.expiresAt);
  assert.equal(service.review.document(id, "prescription"), null);
  const patient = createClinicalDashboard({ ...doctor, actor: { id, role: "patient", status: "active", patientId: id } }, clock);
  assert.deepEqual(patient.review.records(id), { status: "denied" });
  assert.deepEqual(patient.review.symptoms(id), { status: "denied" });
});

test("record search uses the shared categories, case folding and inclusive document dates", () => {
  assert.deepEqual(reviewRecords(medicalDocuments, " LAB ", "all", "2026-12-17", "2026-12-19").map(row => row.id), ["lab", "reference"]);
  assert.deepEqual(reviewRecords(medicalDocuments, "", "imaging", "2026-12-20", "2026-12-20").map(row => row.id), ["scan"]);
  assert.deepEqual(reviewRecords(medicalDocuments, "", "all", "2026-12-22", ""), []);
});

test("symptom filters retain zero, absent scores and separate observations on one date", () => {
  const entries = sampleDiary(now);
  assert.equal(reviewSymptoms(entries, "7", now, "none")[0]?.pain, 0);
  assert.equal(reviewSymptoms(entries, "7", now, "tingling")[0]?.pain, null);
  assert.equal(reviewSymptoms(entries, "30", now, "unrecorded").length, 1);
  const recent = reviewSymptoms(entries, "7", now, "all");
  assert.equal(recent.length, 4);
  assert.equal(recent[0]?.observedAt.slice(0, 10), recent[1]?.observedAt.slice(0, 10));
  assert.notEqual(recent[0]?.observedAt, recent[1]?.observedAt);
  const boundary = { ...entries[0]!, observedAt: new Date(now.getTime() - 7 * 86_400_000).toISOString() };
  assert.equal(reviewSymptoms([boundary], "7", now, "all").length, 1);
});

test("comparison keeps the exact requested window, original times and missing values", () => {
  const service = createClinicalDashboard(doctor, clock);
  const source = service.reviewTelemetry(id);
  assert.equal(source.status, "ready");
  const entries = sampleDiary(now);
  const window = comparisonWindow(entries, "7", now);
  const comparison = compareSymptoms(source.device, entries, "acceleration", window);
  assert.equal(comparison.result.start, window.start);
  assert.equal(comparison.result.end, window.end);
  assert.equal(comparison.result.unit, "m/s²");
  assert.ok(comparison.overlaps);
  assert.ok(comparison.result.rows.some(row => row.cells[0]?.value === null));
  assert.ok(comparison.result.rows.every(row => row.time >= window.start && row.time <= window.end));
  assert.deepEqual(comparison.observations, entries.slice(0, 4));
  const outside = comparisonWindow(entries, "all", now);
  const nonOverlap = compareSymptoms(source.device, entries.slice(-1), "humidity", outside);
  assert.equal(nonOverlap.overlaps, false);
  const offline = service.reviewTelemetry("DEMO-P104");
  assert.equal(offline.status, "ready");
  assert.deepEqual(compareSymptoms(offline.device, [], "fsr", window).result.rows, []);
});
