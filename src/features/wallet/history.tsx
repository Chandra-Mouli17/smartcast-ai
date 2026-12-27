import { Text, Label, useCopy } from "@/components/ui/language-provider";
import { useEffect, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { Button, Input, Select, Textarea } from "@/components/ui/primitives";
import { historyKinds, historyLabels, historyStatuses, type MedicalProfileService } from "@/services/medical-profile";
import type { HistoryEntry, HistoryKind, HistorySection, HistoryStatus, PatientMedicalProfile } from "@/types/medical-profile";
import { EditForm, field, missing } from "./controls";

function DeleteConfirmation({ record, cancel, confirm }: { record: HistoryEntry; cancel: () => void; confirm: () => void }) {
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => { button.current?.focus(); }, []);
  return <div className="wallet-form" role="group" aria-label="Confirm deletion">
    <p><Text id="medicalHistory.delete_name_from_this_demo_profile" values={{ name: record.name }} /></p>
    <div className="wallet-actions">
      <Button ref={button} variant="outline" onClick={cancel}><Text id="medicalRecords.keep_record" /></Button>
      <Button onClick={confirm}><Text id="medicalHistory.delete_record" /></Button>
    </div>
  </div>;
}

function HistoryCategory({ kind, section, service }: { kind: HistoryKind; section: HistorySection; service: MedicalProfileService }) {
  const [action, setAction] = useState<{ type: "add" } | { type: "edit" | "delete"; record: HistoryEntry } | null>(null);
  const [notice, setNotice] = useState("");
  const summary = useRef<HTMLElement>(null);
  function close(message: string) {
    setAction(null);
    setNotice(message);
    summary.current?.focus();
  }
  const current = action && action.type !== "add" ? action.record : undefined;
  const copy = useCopy();
  const { records, status } = section;
  const label = kind === "allergies" ? "Allergen" : kind === "surgeries" ? "Surgery name"
    : kind === "medications" ? "Medication name" : "Record name";

  return <details className="wallet-section card wallet-disclosure">
    <summary ref={summary}>
      <span><strong><Label source={historyLabels[kind]} /></strong>
        <span className="muted">{records.length ? copy("{count, plural, one {# record} other {# records}}", { count: records.length }) : copy(historyStatuses[status])}</span>
      </span><ChevronDown aria-hidden="true" />
    </summary>
    <div className="wallet-disclosed">
      <p className="wallet-feedback" role="status">{copy(notice)}</p>
      {records.length > 0 && <ul className="wallet-records">
        {records.map(record => <li key={record.id}>
          <h3>{record.name}</h3>
          <p className="muted"><Label source={record.source} /></p>
          {record.kind === "allergies" && <p><Text id="medicalHistory.reported_reaction" /> · {record.reaction || missing}</p>}
          {record.kind === "surgeries" && <p><Text id="medicalHistory.date_or_year" /> · {record.when || missing}</p>}
          {record.notes && <p>{record.notes}</p>}
          {!action && record.source === "Patient-reported" && <div className="wallet-actions">
            <Button variant="outline" aria-label={copy("Edit {name}", { name: record.name })} onClick={() => { setNotice(""); setAction({ type: "edit", record }); }}><Text id="common.edit" /></Button>
            <Button variant="outline" aria-label={copy("Delete {name}", { name: record.name })} onClick={() => { setNotice(""); setAction({ type: "delete", record }); }}><Text id="medicalHistory.delete" /></Button>
          </div>}
        </li>)}
      </ul>}
      {action?.type === "delete" && <DeleteConfirmation record={action.record} cancel={() => close("Deletion cancelled.")}
        confirm={() => { service.deleteHistory(kind, action.record.id); close("Record deleted."); }} />}
      {action && action.type !== "delete" && <EditForm title={copy(action.type === "add" ? "Add history record" : "Edit history record")}
        cancel={() => close("Edit cancelled.")} save={form => {
          service.saveHistory(kind, { name: field(form, "name"), notes: field(form, "notes"),
            when: field(form, "when"), reaction: field(form, "reaction") }, current?.id);
          close("Record saved.");
        }}>
        <Input name="name" label={label} defaultValue={current?.name} maxLength={120} required />
        {kind === "allergies" && <Input name="reaction" label="Reported reaction" defaultValue={current?.kind === "allergies" ? current.reaction : ""} maxLength={180} />}
        {kind === "surgeries" && <Input name="when" label="Date (YYYY-MM-DD) or approximate year" defaultValue={current?.kind === "surgeries" ? current.when : ""} maxLength={10} />}
        <Textarea name="notes" label="Notes (optional)" defaultValue={current?.notes} maxLength={500} rows={2} />
      </EditForm>}
      {!action && <>
        {!records.length && <Select label="Report status" value={status} onChange={event => {
          service.setHistoryStatus(kind, event.target.value as HistoryStatus);
          setNotice("Report status saved.");
        }}>
          {Object.entries(historyStatuses).map(([value, text]) => <option value={value} key={value}>{copy(text)}</option>)}
        </Select>}
        <Button variant="outline" aria-label={copy("Add record to {category}", { category: copy(historyLabels[kind]) })} onClick={() => { setNotice(""); setAction({ type: "add" }); }}><Text id="wallet.add_record" /></Button>
      </>}
    </div>
  </details>;
}

export function MedicalHistory({ profile, service }: { profile: PatientMedicalProfile; service: MedicalProfileService }) {
  return <>
    <p className="muted"><Text id="medicalHistory.add_information_you_want_included_in_this_fictional_profile_clinician_recorded_entries_are_read_" /></p>
    {historyKinds.every(kind => !profile.history[kind].records.length) && <p className="wallet-empty"><Text id="medicalHistory.there_are_no_recorded_history_entries" /></p>}
    {historyKinds.map(kind => <HistoryCategory key={kind} kind={kind} section={profile.history[kind]} service={service} />)}
  </>;
}
