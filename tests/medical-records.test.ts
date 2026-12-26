
import assert from "node:assert/strict";
import test from "node:test";

import {
  createMedicalRecordService,
  searchDocuments,
  validateSampleFile,
  maxDocumentBytes,
} from "../src/services/medical-records.ts";

import type {
  DocumentMetadata,
  MedicalRecordService,
} from "../src/types/medical-document.ts";

const metadata: DocumentMetadata = {
  title: "Demo patient document",
  category: "other",
  documentDate: "2026-12-26",
  provider: "Example Clinic",
  notes: "Fictional test document.",
};

function createService(includeFixtures = true) {
  return createMedicalRecordService({
    includeFixtures,
    stepMs: 1,
    now: () => new Date("2026-12-26T10:00:00Z"),
  });
}

function records(service: MedicalRecordService) {
  const snapshot = service.getSnapshot();

  if (snapshot.status !== "ready") {
    throw new Error("Expected ready records.");
  }

  return snapshot.records;
}

function transfer() {
  return {
    signal: new AbortController().signal,
    onProgress: () => {},
  };
}

function waitForLoad(service: MedicalRecordService) {
  return new Promise<void>((resolve) => {
    if (service.getSnapshot().status !== "loading") {
      resolve();
      return;
    }

    const unsubscribe = service.subscribe(() => {
      if (service.getSnapshot().status !== "loading") {
        unsubscribe();
        resolve();
      }
    });
  });
}

test("default records contain five fictional documents", () => {
  const service = createService();
  const documents = records(service);

  assert.equal(documents.length, 5);

  assert.ok(
    documents.every(
      (record) => record.source === "Fictional clinician-issued",
    ),
  );
});

test("search matches title, provider and category", () => {
  const documents = records(createService());

  assert.equal(
    searchDocuments(documents, " WRIST ", "all")[0]?.id,
    "scan",
  );

  assert.equal(
    searchDocuments(documents, "Example Hospital", "all")[0]?.id,
    "discharge",
  );

  assert.equal(
    searchDocuments(documents, "Prescriptions", "all")[0]?.id,
    "prescription",
  );

  assert.equal(
    searchDocuments(documents, "not-found", "all").length,
    0,
  );
});

test("category filtering and newest-first sorting work", () => {
  const documents = records(createService());

  const filtered = searchDocuments(documents, "", "labs");

  assert.equal(filtered.length, 1);
  assert.equal(filtered[0]?.id, "lab");

  const sorted = searchDocuments(
    [...documents].reverse(),
    "",
    "all",
  );

  assert.deepEqual(
    sorted.map((record) => record.id),
    ["prescription", "scan", "lab", "discharge", "reference"],
  );
});

test("sample validation accepts only supported formats and sizes", () => {
  for (const name of ["sample.pdf", "sample.jpg", "sample.jpeg", "sample.png"]) {
    assert.doesNotThrow(() =>
      validateSampleFile(name, 1000),
    );
  }

  assert.doesNotThrow(() =>
    validateSampleFile("sample.pdf", maxDocumentBytes),
  );

  assert.throws(() =>
    validateSampleFile("sample.exe", 1000),
  );

  assert.throws(() =>
    validateSampleFile("sample.pdf", maxDocumentBytes + 1),
  );

  for (const bytes of [0, -1, NaN, Infinity, 1.5]) {
    assert.throws(() =>
      validateSampleFile("sample.pdf", bytes),
    );
  }
});

test("invalid metadata and unknown sample files are rejected", async () => {
  const service = createService();

  await assert.rejects(
    service.add(
      { ...metadata, title: "   " },
      "lab",
      transfer(),
    ),
    /title/i,
  );

  await assert.rejects(
    service.add(
      { ...metadata, documentDate: "2026-02-30" },
      "lab",
      transfer(),
    ),
    /date/i,
  );

  await assert.rejects(
    service.add(metadata, "unknown-file", transfer()),
    /sample/i,
  );

  assert.equal(records(service).length, 5);
});

test("simulated upload creates a patient-added document", async () => {
  const service = createService();
  const progress: number[] = [];

  const document = await service.add(metadata, "lab", {
    signal: new AbortController().signal,
    onProgress: (value) => progress.push(value),
  });

  assert.deepEqual(progress, [30, 65, 100]);
  assert.equal(document.source, "Patient-added");
  assert.equal(document.title, metadata.title);
  assert.equal(document.attachment?.format, "PNG");
  assert.equal(document.addedAt, "2026-12-26T10:00:00.000Z");
  assert.equal(records(service).length, 6);
});

test("patient-added documents can be edited and removed", async () => {
  const service = createService();

  const document = await service.add(
    metadata,
    "prescription",
    transfer(),
  );

  service.edit(document.id, {
    ...metadata,
    title: "Updated demo document",
  });

  const updated = records(service).find(
    (record) => record.id === document.id,
  );

  assert.equal(updated?.title, "Updated demo document");
  assert.equal(updated?.attachment?.format, "PDF");

  service.remove(document.id);

  assert.equal(records(service).length, 5);
  assert.equal(
    records(service).some(
      (record) => record.id === document.id,
    ),
    false,
  );
});

test("clinician-issued documents cannot be edited or removed", () => {
  const service = createService();

  assert.throws(
    () => service.edit("prescription", metadata),
    /patient-added/i,
  );

  assert.throws(
    () => service.remove("prescription"),
    /patient-added/i,
  );

  assert.equal(records(service).length, 5);
});

test("cancelled uploads do not create records", async () => {
  const service = createService();
  const controller = new AbortController();

  await assert.rejects(
    service.add(metadata, "scan", {
      signal: controller.signal,
      onProgress: () => controller.abort(),
    }),
  );

  assert.equal(records(service).length, 5);
});

test("simulated upload failure allows a successful retry", async () => {
  const service = createService();

  service.failNextTransfer();

  await assert.rejects(
    service.add(metadata, "lab", transfer()),
    /interrupted/i,
  );

  assert.equal(records(service).length, 5);

  await service.add(metadata, "lab", transfer());

  assert.equal(records(service).length, 6);
});

test("empty and error states support recovery", async () => {
  const service = createService();

  service.open("empty");
  assert.equal(service.getSnapshot().status, "loading");

  await waitForLoad(service);
  assert.equal(records(service).length, 0);

  service.open("error");
  await waitForLoad(service);

  assert.equal(service.getSnapshot().status, "error");

  service.retry();
  await waitForLoad(service);

  assert.equal(service.getSnapshot().status, "ready");
  assert.equal(records(service).length, 0);

  service.open("records");
  await waitForLoad(service);

  assert.equal(records(service).length, 5);
});

test("separate service instances isolate patient-added records", async () => {
  const first = createService();
  const second = createService();

  await first.add(metadata, "lab", transfer());

  assert.equal(records(first).length, 6);
  assert.equal(records(second).length, 5);
  assert.equal(records(createService(false)).length, 0);
});
