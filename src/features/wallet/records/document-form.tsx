import { Text, useCopy } from "@/components/ui/language-provider";
import { useEffect, useRef, useState } from "react";
import { Button, ErrorState, Input, ProgressBar, Select, Textarea } from "@/components/ui/primitives";
import { documentSamples } from "@/data/mock/medical-documents";
import { documentCategories } from "@/services/medical-records";
import type { DocumentCategory, MedicalDocument, MedicalRecordService } from "@/types/medical-document";
import { field } from "../controls";

export function CategoryOptions() {
  const copy = useCopy();
  return Object.entries(documentCategories).map(([value, label]) => <option key={value} value={value}>{copy(label)}</option>);
}

export function DocumentForm({ record, service, close, saved }: {
  record?: MedicalDocument;
  service: MedicalRecordService;
  close: () => void;
  saved: (record: MedicalDocument) => void;
}) {
  const request = useRef<AbortController | null>(null);
  const titleInput = useRef<HTMLInputElement>(null);
  const errorTarget = useRef<HTMLDivElement>(null);
  const cancelButton = useRef<HTMLButtonElement>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(false);
  const busy = progress !== null;

  useEffect(() => {
    titleInput.current?.focus();
    return () => request.current?.abort();
  }, []);
  useEffect(() => {
    if (error) errorTarget.current?.focus();
  }, [error]);
  useEffect(() => {
    if (busy) cancelButton.current?.focus();
  }, [busy]);

  return <form className="wallet-form" aria-label={record ? "Edit metadata" : "Add document"} noValidate
    onSubmit={async event => {
      event.preventDefault();
      if (request.current) return;
      const data = new FormData(event.currentTarget);
      const metadata = {
        title: field(data, "title"), category: field(data, "category") as DocumentCategory,
        documentDate: field(data, "documentDate"), provider: field(data, "provider"), notes: field(data, "notes"),
      };
      setError("");
      setRetry(false);
      let started = false;
      try {
        if (record) {
          service.edit(record.id, metadata);
          saved(record);
          return;
        }
        const controller = new AbortController();
        request.current = controller;
        setProgress(0);
        const result = await service.add(metadata, field(data, "sample"), {
          signal: controller.signal, onProgress: percent => { started = true; setProgress(percent); },
        });
        if (!controller.signal.aborted) saved(result);
      } catch (failure) {
        if (request.current?.signal.aborted) return;
        setError(failure instanceof Error ? failure.message : "Could not save this document. Try again.");
        setRetry(started);
      } finally {
        if (!request.current?.signal.aborted) setProgress(null);
        request.current = null;
      }
    }}>
    {error && <div ref={errorTarget} tabIndex={-1}><ErrorState>{error}</ErrorState></div>}
    <fieldset disabled={busy} className="record-form-fields">
      <Input ref={titleInput} name="title" label="Document title" defaultValue={record?.title} maxLength={120} required />
      <Select name="category" label="Document category" defaultValue={record?.category ?? ""} required>
        <option value="" disabled><Text id="medicalRecords.choose_a_category" /></option>
        <CategoryOptions />
      </Select>
      <Input name="documentDate" type="date" label="Document date" defaultValue={record?.documentDate} required />
      <Input name="provider" label="Doctor or hospital (optional)" defaultValue={record?.provider} maxLength={100} />
      <Textarea name="notes" label="Notes (optional)" defaultValue={record?.notes} maxLength={600} rows={2} />
      {!record && <Select name="sample" label="Bundled sample file" defaultValue="" required aria-describedby="sample-help">
        <option value="" disabled><Text id="medicalRecords.choose_a_sample" /></option>
        {Object.entries(documentSamples).map(([id, attachment]) =>
          <option key={id} value={id}>{attachment.filename}</option>)}
      </Select>}
      {!record && <p className="muted" id="sample-help"><Text id="medicalRecords.pdf_jpg_or_png_up_to_10_mb_use_one_of_the_fictional_samples_provided" /></p>}
    </fieldset>
    {progress !== null && <ProgressBar label="Simulated upload progress" value={progress} />}
    <div className="wallet-actions">
      <Button type="submit" disabled={busy}>{record ? "Save changes" : retry ? "Retry upload" : "Add sample document"}</Button>
      <Button ref={cancelButton} variant="outline" onClick={() => { request.current?.abort(); close(); }}><Text id="common.cancel" /></Button>
    </div>
  </form>;
}
