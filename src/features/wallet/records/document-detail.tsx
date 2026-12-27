import Image from "next/image";
import { useId, useRef, useState } from "react";
import { Button, Card } from "@/components/ui/primitives";
import { documentCategories } from "@/services/medical-records";
import type { MedicalDocument, MedicalRecordService } from "@/types/medical-document";
import { dateLabel, Fields } from "../controls";
import { DocumentForm } from "./document-form";

function DeleteDocument({ record, remove }: { record: MedicalDocument; remove: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const keep = useRef<HTMLButtonElement>(null);
  const title = useId();
  const description = useId();
  return <>
    <Button ref={trigger} variant="outline" onClick={() => {
      dialog.current?.showModal();
      keep.current?.focus();
    }}>Remove record</Button>
    <dialog ref={dialog} className="record-dialog" aria-labelledby={title} aria-describedby={description}
      onClose={() => trigger.current?.focus()}>
      <h2 id={title}>Remove this record?</h2>
      <p id={description}>“{record.title}” will be removed from this demonstration session.</p>
      <div className="wallet-actions">
        <Button ref={keep} variant="outline" onClick={() => dialog.current?.close()}>Keep record</Button>
        <Button onClick={() => { dialog.current?.close(); remove(); }}>Confirm removal</Button>
      </div>
    </dialog>
  </>;
}

function DocumentPreview({ record }: { record: MedicalDocument }) {
  const [failed, setFailed] = useState(false);
  const file = record.attachment;
  const preview = file?.preview;
  return <Card className="wallet-section">
    <h3>Document preview</h3>
    {!file ? <p className="muted">No file is attached to this record.</p> : <>
      {preview && !failed ? <Image src={preview.path} alt={preview.description} width={preview.width} height={preview.height}
        className="record-preview" unoptimized onError={() => setFailed(true)} />
        : <p className="muted">Preview unavailable. You can download the bundled sample file.</p>}
      <a className="btn outline" href={file.path} download={file.filename}>Download sample file</a>
    </>}
  </Card>;
}

export function DocumentDetail({ record, service, removed }: {
  record: MedicalDocument; service: MedicalRecordService; removed: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [notice, setNotice] = useState("");
  const details = useRef<HTMLHeadingElement>(null);
  const file = record.attachment;
  function finish(message: string) {
    setEditing(false);
    setNotice(message);
    details.current?.focus();
  }

  return <>
    <Card className="wallet-section">
      <h2 ref={details} tabIndex={-1}>{record.title}</h2>
      {record.patientVisibleReportFor && <p>Patient-visible fictional report · Issued by {record.provider}</p>}
      <p className="wallet-feedback" role="status">{notice}</p>
      {editing ? <DocumentForm record={record} service={service} close={() => finish("Edit cancelled.")}
        saved={() => finish("Document details saved.")} /> : <>
        <Fields items={[
          ["Category", documentCategories[record.category]],
          ["Document date", dateLabel(record.documentDate)], ["Added date", dateLabel(record.addedAt)],
          ["Source", record.source], ["Doctor or hospital", record.provider], ["Notes", record.notes],
          ["File type", file?.format], ["File size", file && `${new Intl.NumberFormat("en-GB", { maximumFractionDigits: 1 }).format(file.bytes / 1000)} kB`],
        ]} />
        {record.source === "Patient-added" && <div className="wallet-actions">
          <Button variant="outline" onClick={() => { setNotice(""); setEditing(true); }}>Edit metadata</Button>
          <DeleteDocument record={record} remove={() => { service.remove(record.id); removed(); }} />
        </div>}
      </>}
    </Card>
    {!editing && <DocumentPreview record={record} />}
  </>;
}
