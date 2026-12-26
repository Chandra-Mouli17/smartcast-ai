"use client";

import Image from "next/image";
import { useEffect, useId, useRef, useState } from "react";
import { Button, Card, EmptyState, ErrorState, Input, Select } from "@/components/ui/primitives";
import { documentCategories } from "@/services/medical-records";
import { reviewRecords } from "@/services/clinical-review";
import type { DocumentCategory, MedicalDocument } from "@/types/medical-document";
import { ClinicalTime, missing, PatientDate, PatientDetail } from "./patient-display";
import { useClinicalDashboard } from "./clinical-workspace";

const defaults = { query: "", category: "all" as DocumentCategory | "all", start: "", end: "" };
const bytes = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 1 });

function RecordFields({ record }: { record: MedicalDocument }) {
  return <dl className="review-fields">
    <PatientDetail label="Category">{documentCategories[record.category]}</PatientDetail>
    <PatientDetail label="Document date"><PatientDate value={record.documentDate} /></PatientDetail>
    <PatientDetail label="Recorded"><ClinicalTime value={record.addedAt || null} /></PatientDetail>
    <PatientDetail label="Source">{record.provider || missing}</PatientDetail>
    <PatientDetail label="Provenance">{record.source}</PatientDetail>
    <PatientDetail label="File format">{record.attachment?.format}</PatientDetail>
    <PatientDetail label="File size">{record.attachment ? `${bytes.format(record.attachment.bytes / 1000)} kB` : missing}</PatientDetail>
  </dl>;
}

function RecordDialog({ record, close, download }: { record: MedicalDocument; close: () => void; download: () => boolean }) {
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
      <Button ref={dismiss} variant="outline" onClick={() => dialog.current?.close()}>Close preview</Button>
    </div>
    <RecordFields record={record} />
    <p>{record.notes || "Notes not recorded."}</p>
    {view && !failed && !denied ? <figure>
      <figcaption>{record.attachment?.format === "PDF" ? "PDF preview · bundled page image" : "Image preview"}</figcaption>
      <Image src={view.path} alt={view.description} width={view.width} height={view.height} unoptimized
        className="review-image" onError={() => setFailed(true)} />
    </figure> : <p role="status">{record.attachment ? "Preview unavailable." : "No file attached."}</p>}
    {denied && <ErrorState>Document unavailable.</ErrorState>}
    {record.attachment && <Button onClick={() => { if (!download()) setDenied(true); }}>Download sample document</Button>}
  </dialog>;
}

export function RecordsReview({ patientId, records }: { patientId: string; records: readonly MedicalDocument[] }) {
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
      <h3>Record filters</h3>
      <div className="review-fields">
        <Input type="search" label="Search records" value={filters.query} onChange={event => update({ query: event.target.value })} />
        <Select label="Record category" value={filters.category} onChange={event => update({ category: event.target.value as typeof defaults.category })}>
          <option value="all">All categories</option>
          {Object.entries(documentCategories).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </Select>
        <Input type="date" label="Document date from" value={filters.start} onChange={event => update({ start: event.target.value })} />
        <Input type="date" label="Document date through" value={filters.end} onChange={event => update({ end: event.target.value })} />
      </div>
      <div className="review-actions"><Button variant="outline" onClick={() => setFilters(defaults)}>Clear record filters</Button>
        <p role="status">{filtered.length} of {records.length} records · Newest first</p></div>
    </Card>
    {invalid ? <ErrorState>Choose an end date on or after the start date.</ErrorState> :
      filtered.length ? <ul className="review-records">{filtered.map(item => <li key={item.id} className="card review-card">
        <h3>{item.title}</h3><RecordFields record={item} />
        <Button variant="outline" aria-label={`Preview ${item.title}`} onClick={event => {
          if (!service.review.document(patientId, item.id)) { setNotice(true); return; }
          trigger.current = event.currentTarget;
          setNotice(false);
          setSelected(item.id);
        }}>Review document</Button>
      </li>)}</ul> : <Card><EmptyState title="No matching records">Change or clear the record filters.</EmptyState></Card>}
    {notice && <ErrorState>Document unavailable.</ErrorState>}
    {record && <RecordDialog key={record.id} record={record} close={() => { setSelected(null); trigger.current?.focus(); }}
      download={() => download(record.id)} />}
  </>;
}
