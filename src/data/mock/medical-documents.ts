import type { DocumentAttachment, MedicalDocument, SampleId } from "../../types/medical-document.ts";
import { samplePatientReference } from "./accounts.ts";

export const documentSamples = {
  prescription: {
    filename: "prescription.pdf", path: "/wallet-samples/prescription.pdf", format: "PDF", bytes: 2094,
    preview: { path: "/wallet-samples/prescription-preview.png", width: 896, height: 656,
      description: "Fictional prescription sample with no medication or treatment instructions." },
  },
  scan: {
    filename: "synthetic-scan.jpg", path: "/wallet-samples/synthetic-scan.jpg", format: "JPEG", bytes: 54554,
    preview: { path: "/wallet-samples/synthetic-scan.jpg", width: 880, height: 580,
      description: "Fictional scan sample showing a geometric test pattern." },
  },
  lab: {
    filename: "lab-report.png", path: "/wallet-samples/lab-report.png", format: "PNG", bytes: 31196,
    preview: { path: "/wallet-samples/lab-report.png", width: 880, height: 580,
      description: "Fictional lab report sample with no specimen or measurements." },
  },
} satisfies Record<SampleId, DocumentAttachment>;

export const medicalDocuments: readonly MedicalDocument[] = [
  {
    id: "prescription", title: "Follow-up prescription", category: "prescriptions",
    documentDate: "2026-12-21", addedAt: "2026-12-21T08:00:00Z", provider: "Example Clinic",
    notes: "Sample from a fictional follow-up visit.", source: "Fictional clinician-issued",
    attachment: documentSamples.prescription,
  },
  {
    id: "scan", title: "Wrist scan sample", category: "imaging",
    documentDate: "2026-12-20", addedAt: "2026-12-21T08:00:00Z", provider: "Example Imaging Centre",
    notes: "The preview contains a synthetic test pattern.", source: "Fictional clinician-issued",
    attachment: documentSamples.scan,
  },
  {
    id: "lab", title: "Lab report sample", category: "labs",
    patientVisibleReportFor: samplePatientReference,
    documentDate: "2026-12-19", addedAt: "2026-12-20T08:00:00Z", provider: "Example Laboratory",
    notes: "", source: "Fictional clinician-issued", attachment: documentSamples.lab,
  },
  {
    id: "discharge", title: "Discharge summary sample", category: "discharge",
    documentDate: "2026-12-18", addedAt: "2026-12-20T08:00:00Z", provider: "Example Hospital",
    notes: "Only the record details are available in this demo.", source: "Fictional clinician-issued",
    attachment: null,
  },
  {
    id: "reference", title: "Lab template archive", category: "other",
    documentDate: "2026-12-17", addedAt: "2026-12-18T08:00:00Z", provider: "",
    notes: "Archived copy of the fictional lab report template.", source: "Fictional clinician-issued",
    attachment: { ...documentSamples.lab, preview: null },
  },
];
