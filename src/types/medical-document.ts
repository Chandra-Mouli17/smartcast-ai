export type DocumentCategory = "prescriptions" | "imaging" | "labs" | "discharge" | "other";
export type DocumentFormat = "PDF" | "JPEG" | "PNG";
export type DocumentSource = "Patient-added" | "Fictional clinician-issued";
export type SampleId = "prescription" | "scan" | "lab";

export interface DocumentAttachment {
  filename: string;
  path: string;
  format: DocumentFormat;
  bytes: number;
  preview: { path: string; width: number; height: number; description: string } | null;
}

export interface DocumentMetadata {
  title: string;
  category: DocumentCategory;
  documentDate: string;
  provider: string;
  notes: string;
}

export interface MedicalDocument extends DocumentMetadata {
  patientVisibleReportFor?: string;
  id: string;
  addedAt: string;
  source: DocumentSource;
  attachment: DocumentAttachment | null;
}

export type RecordMode = "records" | "empty" | "error";
export type RecordSnapshot = { mode: RecordMode } & (
  | { status: "ready"; records: readonly MedicalDocument[] }
  | { status: "loading" | "error" }
);
export interface DocumentTransfer {
  signal: AbortSignal;
  onProgress: (percent: number) => void;
}

export interface MedicalRecordService {
  getSnapshot: () => RecordSnapshot;
  subscribe: (listener: () => void) => () => void;
  open: (mode: RecordMode) => void;
  retry: () => void;
  add: (metadata: DocumentMetadata, sample: string, transfer: DocumentTransfer) => Promise<MedicalDocument>;
  edit: (id: string, metadata: DocumentMetadata) => void;
  remove: (id: string) => void;
  failNextTransfer: () => void;
}
