"use client";

import { Text, useCopy, Label, useDisplayLocale } from "@/components/ui/language-provider";
import Image from "next/image";
import { useEffect, useId, useRef, useState } from "react";
import { Button, Card, EmptyState, ErrorState, Input, Select } from "@/components/ui/primitives";
import { documentCategories } from "@/services/medical-records";
import { reviewRecords } from "@/services/clinical-review";
import type { DocumentCategory, MedicalDocument } from "@/types/medical-document";
import { ClinicalTime, missing, PatientDate, PatientDetail } from "./patient-display";
import { useClinicalDashboard } from "./clinical-workspace";

const defaults = { query: "", category: "all" as DocumentCategory | "all", start: "", end: "" };


function RecordFields({ record }: { record: MedicalDocument }) {
  const bytes = new Intl.NumberFormat(useDisplayLocale(), { maximumFractionDigits: 1 });
  const copy = useCopy();
  return <dl className="review-fields">
    <PatientDetail label={copy("Category")}><Label source={documentCategories[record.category]} /></PatientDetail>
    <PatientDetail label={copy("Document date")}><PatientDate value={record.documentDate} /></PatientDetail>
    <PatientDetail label={copy("Recorded")}><ClinicalTime value={record.addedAt || null} /></PatientDetail>
    <PatientDetail label={copy("Source")}>{record.provider || missing}</PatientDetail>
    <PatientDetail label={copy("Provenance")}><Label source={record.source} /></PatientDetail>
    <PatientDetail label={copy("File format")}>{record.attachment?.format}</PatientDetail>
    <PatientDetail label={copy("File size")}>{record.attachment ? `${bytes.format(record.attachment.bytes / 1000)} kB` : missing}</PatientDetail>
  </dl>;
}

function RecordDialog({ record, close, download }: { record: MedicalDocument; close: () => void; download: () => boolean }) {
  const copy = useCopy();
  const title = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const dismiss = useRef<HTMLButtonElement>(null);
  const [failed, setFailed] = useState(false);
  const [denied, setDenied] = useState(false);
  const view = record.attachment?.preview;
  useEffect(() => {
    dialog.current?.showModal();
    dismiss.current?.focus();
  }, []);

  return <dialog ref={dialog} className="review-dialog" aria-labelledby={title} onClose={close}>
    <div className="clinical-section-heading">
      <h3 id={title}>{record.title}</h3>
      <Button ref={dismiss} variant="outline" onClick={() => dialog.current?.close()}><Text id="reports.close_preview" /></Button>
    </div>
    <RecordFields record={record} />
    <p>{record.notes || "Notes not recorded."}</p>
    {view && !failed && !denied ? <figure>
      <figcaption>{record.attachment?.format === "PDF" ? copy("PDF preview · bundled page image") : copy("Image preview")}</figcaption>
      <Image src={view.path} alt={view.description} width={view.width} height={view.height} unoptimized
        className="review-image" onError={() => setFailed(true)} />
    </figure> : <p role="status">{record.attachment ? copy("Preview unavailable.") : copy("No file attached.")}</p>}
    {denied && <ErrorState><Text id="medicalRecords.document_unavailable" /></ErrorState>}
    {record.attachment && <Button onClick={() => { if (!download()) setDenied(true); }}><Text id="medicalRecords.download_sample_document" /></Button>}
  </dialog>;
}

export function RecordsReview({ patientId, records }: { patientId: string; records: readonly MedicalDocument[] }) {
  const copy = useCopy();
  const { service } = useClinicalDashboard();
  const [filters, setFilters] = useState(defaults);
  const [selected, setSelected] = useState<string | null>(null);
  const [notice, setNotice] = useState(false);
  const trigger = useRef<HTMLButtonElement | null>(null);
  const invalid = !!filters.start && !!filters.end && filters.start > filters.end;
  const filtered = invalid ? [] : reviewRecords(records, filters.query, filters.category, filters.start, filters.end);
  const record = selected ? service.review.document(patientId, selected) : null;
  const update = (next: Partial<typeof defaults>) => setFilters(current => ({ ...current, ...next }));

  function download(id: string) {
    const file = service.review.document(patientId, id)?.attachment;
    if (!file) return false;
    const link = document.createElement("a");
    link.href = file.path;
    link.download = file.filename;
    link.click();
    return true;
  }

  return <>
    <Card className="review-card">
      <h3><Text id="medicalRecords.record_filters" /></h3>
      <div className="review-fields">
        <Input type="search" label={copy("Search records")} value={filters.query} onChange={event => update({ query: event.target.value })} />
        <Select label={copy("Record category")} value={filters.category} onChange={event => update({ category: event.target.value as typeof defaults.category })}>
          <option value="all"><Text id="common.all_categories" /></option>
          {Object.entries(documentCategories).map(([id, label]) => <option key={id} value={id}>{copy(label)}</option>)}
        </Select>
        <Input type="date" label={copy("Document date from")} value={filters.start} onChange={event => update({ start: event.target.value })} />
        <Input type="date" label={copy("Document date through")} value={filters.end} onChange={event => update({ end: event.target.value })} />
      </div>
      <div className="review-actions"><Button variant="outline" onClick={() => setFilters(defaults)}><Text id="medicalRecords.clear_record_filters" /></Button>
        <p role="status">{copy("{count} of {total} records · Newest first", { count: filtered.length, total: records.length })}</p></div>
    </Card>
    {invalid ? <ErrorState><Text id="validation.choose_an_end_date_on_or_after_the_start_date" /></ErrorState> :
      filtered.length ? <ul className="review-records">{filtered.map(item => <li key={item.id} className="card review-card">
        <h3>{item.title}</h3><RecordFields record={item} />
        <Button variant="outline" aria-label={copy("Preview {title}", { title: item.title })} onClick={event => {
          if (!service.review.document(patientId, item.id)) { setNotice(true); return; }
          trigger.current = event.currentTarget;
          setNotice(false);
          setSelected(item.id);
        }}><Text id="medicalRecords.review_document" /></Button>
      </li>)}</ul> : <Card><EmptyState title={copy("No matching records")}><Text id="medicalRecords.change_or_clear_the_record_filters" /></EmptyState></Card>}
    {notice && <ErrorState><Text id="medicalRecords.document_unavailable" /></ErrorState>}
    {record && <RecordDialog key={record.id} record={record} close={() => { setSelected(null); trigger.current?.focus(); }}
      download={() => download(record.id)} />}
  </>;
}
