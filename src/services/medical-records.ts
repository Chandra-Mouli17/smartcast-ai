import { documentSamples, medicalDocuments } from "../data/mock/medical-documents.ts";
import { samplePatientReference } from "../data/mock/accounts.ts";
import type {
  DocumentCategory, DocumentMetadata, DocumentTransfer, MedicalDocument, MedicalRecordService, RecordMode,
  RecordSnapshot, SampleId,
} from "../types/medical-document.ts";

export const documentCategories: Record<DocumentCategory, string> = {
  prescriptions: "Prescriptions", imaging: "X-rays & Scans", labs: "Lab Reports",
  discharge: "Discharge Summaries", other: "Other Documents",
};
export const maxDocumentBytes = 10_000_000;

export function validateSampleFile(filename: string, bytes: number) {
  if (!/\.(pdf|jpe?g|png)$/i.test(filename)) throw new Error("Choose a PDF, JPG or PNG sample.");
  if (!Number.isSafeInteger(bytes) || bytes <= 0) throw new Error("The sample file is unavailable.");
  if (bytes > maxDocumentBytes) throw new Error("Choose a sample file of 10 MB or less.");
}

function validateMetadata(input: DocumentMetadata): DocumentMetadata {
  const title = input.title.trim();
  const provider = input.provider.trim();
  const notes = input.notes.trim();
  if (!title) throw new Error("Enter a document title.");
  if (title.length > 120 || provider.length > 100 || notes.length > 600) {
    throw new Error("Use 120 characters for the title, 100 for the provider and 600 for notes at most.");
  }
  if (!Object.hasOwn(documentCategories, input.category)) throw new Error("Choose a document category.");
  const date = new Date(input.documentDate);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.documentDate) || input.documentDate.startsWith("0000")
      || !Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== input.documentDate) {
    throw new Error("Enter a valid document date.");
  }
  return { title, provider, notes, category: input.category, documentDate: input.documentDate };
}

export function searchDocuments(records: readonly MedicalDocument[], query: string, category: DocumentCategory | "all") {
  const term = query.trim().toLowerCase();
  return records.filter(record => (category === "all" || record.category === category)
    && [record.title, record.provider, documentCategories[record.category]].some(value => value.toLowerCase().includes(term)))
    .sort((a, b) => b.documentDate.localeCompare(a.documentDate) || b.addedAt.localeCompare(a.addedAt));
}

function pause(milliseconds: number, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    signal.throwIfAborted();
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", abort);
      resolve();
    }, milliseconds);
    function abort() {
      clearTimeout(timer);
      reject(signal.reason);
    }
    signal.addEventListener("abort", abort, { once: true });
  });
}

export function createMedicalRecordService({ includeFixtures = true, patientId = samplePatientReference, now = () => new Date(), stepMs = 350 } = {}): MedicalRecordService {
  const visible = medicalDocuments.filter(record => record.category !== "labs" || record.patientVisibleReportFor === patientId);
  const recordsByMode: Record<"records" | "empty", readonly MedicalDocument[]> = {
    records: includeFixtures && patientId === samplePatientReference ? structuredClone(visible) : [], empty: [],
  };
  let dataset: "records" | "empty" = "records";
  let snapshot: RecordSnapshot = { status: "ready", mode: dataset, records: recordsByMode[dataset] };
  let serial = 0;
  let loadVersion = 0;
  let shouldFailTransfer = false;
  const listeners = new Set<() => void>();

  function publish(next: RecordSnapshot) {
    snapshot = next;
    listeners.forEach(listener => listener());
  }

  function open(mode: RecordMode) {
    const version = ++loadVersion;
    publish({ status: "loading", mode });
    setTimeout(() => {
      if (version !== loadVersion) return;
      if (mode === "error") {
        publish({ status: "error", mode });
      } else {
        dataset = mode;
        publish({ status: "ready", mode, records: recordsByMode[mode] });
      }
    }, stepMs);
  }

  function change(transform: (records: readonly MedicalDocument[]) => readonly MedicalDocument[]) {
    if (snapshot.status !== "ready") throw new Error("The records are unavailable. Try again.");
    recordsByMode[dataset] = transform(snapshot.records);
    publish({ status: "ready", mode: dataset, records: recordsByMode[dataset] });
  }

  function requirePatientRecord(records: readonly MedicalDocument[], id: string) {
    const record = records.find(entry => entry.id === id);
    if (record?.source !== "Patient-added") throw new Error("Only patient-added records can be changed.");
    return record;
  }

  return {
    getSnapshot: () => snapshot,
    subscribe(listener) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    open,
    retry: () => open(dataset),
    failNextTransfer() { shouldFailTransfer = true; },
    async add(metadata, sample, { signal, onProgress }: DocumentTransfer) {
      signal.throwIfAborted();
      if (snapshot.status !== "ready") throw new Error("The records are unavailable. Try again.");
      const values = validateMetadata(metadata);
      if (!Object.hasOwn(documentSamples, sample)) throw new Error("Choose a bundled sample file.");
      const attachment = documentSamples[sample as SampleId];
      validateSampleFile(attachment.filename, attachment.bytes);
      const version = loadVersion;
      const fail = shouldFailTransfer;
      shouldFailTransfer = false;
      for (const percent of [30, 65, 100]) {
        await pause(stepMs, signal);
        signal.throwIfAborted();
        if (loadVersion !== version) throw new Error("The record changed. Please try again.");
        if (fail && percent === 65) throw new Error("The simulated upload was interrupted. Try again.");
        onProgress(percent);
      }
      signal.throwIfAborted();
      const record: MedicalDocument = {
        ...values, id: `patient-document-${++serial}`, addedAt: now().toISOString(),
        source: "Patient-added", attachment: structuredClone(attachment),
      };
      change(records => [...records, record]);
      return record;
    },
    edit(id, metadata) {
      const input = validateMetadata(metadata);
      change(records => {
        const record = requirePatientRecord(records, id);
        return records.map(item => item.id === id ? { ...record, ...input } : item);
      });
    },
    remove(id) {
      change(records => {
        requirePatientRecord(records, id);
        return records.filter(item => item.id !== id);
      });
    },
  };
}
