import { Text, useCopy, useDisplayLocale } from "@/components/ui/language-provider";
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
    }}><Text id="wallet.remove_record" /></Button>
    <dialog ref={dialog} className="record-dialog" aria-labelledby={title} aria-describedby={description}
      onClose={() => trigger.current?.focus()}>
      <h2 id={title}><Text id="medicalRecords.remove_this_record" /></h2>
      <p id={description}><Text id="statusUI.title_will_be_removed_from_this_demonstration_session" values={{ title: record.title }} /></p>
      <div className="wallet-actions">
        <Button ref={keep} variant="outline" onClick={() => dialog.current?.close()}><Text id="medicalRecords.keep_record" /></Button>
        <Button onClick={() => { dialog.current?.close(); remove(); }}><Text id="medicalRecords.confirm_removal" /></Button>
      </div>
    </dialog>
  </>;
}

function DocumentPreview({ record }: { record: MedicalDocument }) {
  const [failed, setFailed] = useState(false);
  const file = record.attachment;
  const preview = file?.preview;
  return <Card className="wallet-section">
    <h3><Text id="wallet.document_preview" /></h3>
    {!file ? <p className="muted"><Text id="medicalRecords.no_file_is_attached_to_this_record" /></p> : <>
      {preview && !failed ? <Image src={preview.path} alt={preview.description} width={preview.width} height={preview.height}
        className="record-preview" unoptimized onError={() => setFailed(true)} />
        : <p className="muted"><Text id="medicalRecords.preview_unavailable_you_can_download_the_bundled_sample_file" /></p>}
      <a className="btn outline" href={file.path} download={file.filename}><Text id="wallet.download_sample_file" /></a>
    </>}
  </Card>;
}

export function DocumentDetail({ record, service, removed }: {
  record: MedicalDocument; service: MedicalRecordService; removed: () => void;
}) {
  const locale = useDisplayLocale();
  const copy = useCopy();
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
      {record.patientVisibleReportFor && <p><Text id="medicalRecords.patient_visible_fictional_report_issued_by" /> {record.provider}</p>}
      <p className="wallet-feedback" role="status">{copy(notice)}</p>
      {editing ? <DocumentForm record={record} service={service} close={() => finish("Edit cancelled.")}
        saved={() => finish("Document details saved.")} /> : <>
        <Fields items={[
          ["Category", copy(documentCategories[record.category])],
          ["Document date", dateLabel(record.documentDate, locale)], ["Added date", dateLabel(record.addedAt, locale)],
          ["Source", copy(record.source)], ["Doctor or hospital", record.provider], ["Notes", record.notes],
          ["File type", file?.format], ["File size", file && `${new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(file.bytes / 1000)} kB`],
        ]} />
        {record.source === "Patient-added" && <div className="wallet-actions">
          <Button variant="outline" onClick={() => { setNotice(""); setEditing(true); }}><Text id="medicalRecords.edit_metadata" /></Button>
          <DeleteDocument record={record} remove={() => { service.remove(record.id); removed(); }} />
        </div>}
      </>}
    </Card>
    {!editing && <DocumentPreview record={record} />}
  </>;
}
