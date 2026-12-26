"use client";

import { useRef, useState } from "react";
import { Button, Card, EmptyState, Input, Select, StatusBadge, Textarea } from "@/components/ui/primitives";
import { localInputTime } from "@/services/symptom-diary";
import { noteCategories, type ClinicalNote, type NoteContent } from "@/types/clinical-care";
import { CareForm, field, utcInput } from "./care-form";
import { CareAudit, clinicianLabel } from "./care-history";
import { useClinicalDashboard } from "./clinical-workspace";
import { ClinicalTime, missing, PatientDetail } from "./patient-display";

const noteFields = [
  ["subjective", "Subjective observations"], ["objective", "Objective observations"], ["assessment", "Clinician assessment"],
  ["plan", "Documented care plan"], ["additional", "Additional notes"],
] as const;

type Editor = { mode: "create" } | { mode: "edit" | "amend" | "finalize" | "discard"; note: ClinicalNote };

export function ClinicalNotes({ patientId }: { patientId: string }) {
  const { service } = useClinicalDashboard();
  const [editor, setEditor] = useState<Editor | null>(null);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [status, setStatus] = useState("");
  const [notice, setNotice] = useState("");
  const title = useRef<HTMLHeadingElement>(null);
  const editorHeading = useRef<HTMLHeadingElement>(null);
  const result = service.care.notes(patientId);
  if (!result) return null;
  const draft = editor?.mode === "edit" ? editor.note.content : null;
  const rows = result.rows.filter(note => (!category || note.content.category === category) &&
    (!status || note.status === status) && [note.content.title, ...noteFields.map(([key]) => note.content[key]),
      ...note.amendments.map(change => change.content)].some(value => value.toLowerCase().includes(search.trim().toLowerCase())));
  function open(next: Editor) {
    setEditor(next);
    setNotice("");
    requestAnimationFrame(() => editorHeading.current?.focus());
  }
  function finish(message: string) {
    setEditor(null);
    setNotice(message);
    requestAnimationFrame(() => title.current?.focus());
  }
  function save(key: string, data: FormData) {
    if (!editor) return;
    const action = editor.mode;
    if (editor.mode === "create" || editor.mode === "edit") {
      const content: NoteContent = {
        title: field(data, "title"), category: field(data, "category") as NoteContent["category"],
        encounterAt: utcInput(data, "encounterAt"), subjective: field(data, "subjective"), objective: field(data, "objective"),
        assessment: field(data, "assessment"), plan: field(data, "plan"), additional: field(data, "additional"),
      };
      service.care.submitNote(patientId, key, editor.mode === "create" ? { type: "create", content } :
        { type: "edit", id: editor.note.id, version: editor.note.version, content });
    } else if (editor.mode === "amend") {
      service.care.submitNote(patientId, key, { type: "amend", id: editor.note.id, reason: field(data, "reason"), content: field(data, "content") });
    } else {
      service.care.submitNote(patientId, key, { type: editor.mode, id: editor.note.id, version: editor.note.version, confirmed: true });
    }
    finish({ create: "Draft created.", edit: "Draft saved.", amend: "Amendment recorded.",
      finalize: "Note finalized.", discard: "Draft discarded." }[action]);
  }
  const editorLabels = { create: "Create clinical note", edit: "Edit draft", amend: "Add amendment", finalize: "Finalize note", discard: "Discard draft" };
  return <>
    <Card className="review-card">
      <div className="clinical-section-heading"><h3 ref={title} tabIndex={-1}>Clinical note history</h3>
        {!editor && service.care.can(patientId, "notes.create") && <Button onClick={() => open({ mode: "create" })}>Create clinical note</Button>}
      </div>
      <div className="review-fields">
        <Input type="search" label="Search notes" value={search} onChange={event => setSearch(event.target.value)} />
        <Select label="Note category filter" value={category} onChange={event => setCategory(event.target.value)}>
          <option value="">All categories</option>{noteCategories.map(item => <option key={item}>{item}</option>)}
        </Select>
        <Select label="Note status" value={status} onChange={event => setStatus(event.target.value)}>
          <option value="">All statuses</option><option>Draft</option><option>Finalized</option>
        </Select>
      </div>
      <p role="status">{notice || `${rows.length} of ${result.rows.length} notes · Newest first`}</p>
    </Card>
    {editor && <Card className="review-card">
      <h3 ref={editorHeading} tabIndex={-1}>{editorLabels[editor.mode]}</h3>
      <CareForm label={editor.mode === "create" || editor.mode === "edit" ? "Save draft" : editorLabels[editor.mode]}
        {...(editor.mode === "finalize" ? { confirmation: "Finalize this note? The original will be read-only." } :
          editor.mode === "discard" ? { confirmation: "Discard this draft from the demo session?" } : {})}
        onSave={save} cancel={() => finish("Editor closed.")}>
        {(editor.mode === "create" || editor.mode === "edit") && <>
          <div className="review-fields">
            <Input name="title" label="Note title (required)" defaultValue={draft?.title} maxLength={120} required />
            <Select name="category" label="Note category (required)" defaultValue={draft?.category} required>
              {noteCategories.map(item => <option key={item}>{item}</option>)}
            </Select>
            <Input name="encounterAt" type="datetime-local" label="Encounter date and time (required)"
              defaultValue={localInputTime(draft ? new Date(draft.encounterAt) : new Date())} required />
          </div>
          {noteFields.map(([key, label]) => <Textarea name={key} key={key} label={label} aria-label={label}
            defaultValue={draft?.[key]} maxLength={2000} rows={3} />)}
        </>}
        {editor.mode === "amend" && <>
          <Input name="reason" label="Amendment reason (required)" maxLength={240} required />
          <Textarea name="content" label="Amendment text (required)" maxLength={2000} rows={4} required />
        </>}
      </CareForm>
    </Card>}
    {rows.length === 0 ? <Card><EmptyState title={result.rows.length ? "No matching notes" : "No clinical notes"}>
      {result.rows.length ? "Change the search or filters to see more notes." : "Drafts and finalized notes created in this session will appear here."}
    </EmptyState></Card> : rows.map(note => <details className="card care-disclosure" key={note.id}>
      <summary>{note.content.title} · {note.status} · <ClinicalTime value={note.createdAt} /></summary>
      <div className="review-card">
        <div className="review-actions"><StatusBadge tone={note.status === "Finalized" ? "info" : "neutral"}>{note.status}</StatusBadge>
          <span>{note.content.category} · Author {clinicianLabel(note.authorId)}</span></div>
        <dl className="review-fields">
          <PatientDetail label="Encounter"><ClinicalTime value={note.content.encounterAt} precise /></PatientDetail>
          <PatientDetail label="Created"><ClinicalTime value={note.createdAt} precise /></PatientDetail>
          <PatientDetail label="Draft last updated"><ClinicalTime value={note.updatedAt} precise /></PatientDetail>
          <PatientDetail label="Finalized"><ClinicalTime value={note.finalizedAt} precise /></PatientDetail>
        </dl>
        <dl className="review-card care-text">
          {noteFields.map(([key, label]) => <PatientDetail key={key} label={label}>{note.content[key] || missing}</PatientDetail>)}
        </dl>
        {note.draftHistory.length > 0 && <details className="care-disclosure">
          <summary>Draft version history</summary>
          {note.draftHistory.map(version => <details key={version.version}>
            <summary>Version {version.version} · {version.content.title}</summary>
            <p className="muted">{clinicianLabel(note.authorId)} · <ClinicalTime value={version.savedAt} precise /></p>
            <dl className="review-card care-text">
              <PatientDetail label="Category">{version.content.category}</PatientDetail>
              <PatientDetail label="Encounter"><ClinicalTime value={version.content.encounterAt} precise /></PatientDetail>
              {noteFields.map(([key, label]) => <PatientDetail key={key} label={label}>{version.content[key] || missing}</PatientDetail>)}
            </dl>
          </details>)}
        </details>}
        {note.amendments.length > 0 && <section><h4>Amendment history</h4><ol className="clinical-list">
          {note.amendments.map(change => <li key={change.id}><strong>{change.reason}</strong>
            <p className="muted">{clinicianLabel(change.authorId)} · <ClinicalTime value={change.recordedAt} precise /></p>
            <p className="care-text">{change.content}</p>
          </li>)}
        </ol></section>}
        {!editor && note.authorId === result.authorId && <div className="review-actions">
          {note.status === "Draft" ? <>
            {service.care.can(patientId, "notes.draft") && <><Button variant="outline" onClick={() => open({ mode: "edit", note })}>Edit draft</Button>
              <Button variant="outline" onClick={() => open({ mode: "discard", note })}>Discard draft</Button></>}
            {service.care.can(patientId, "notes.finalize") && <Button onClick={() => open({ mode: "finalize", note })}>Finalize note</Button>}
          </> : service.care.can(patientId, "notes.amend") && <Button variant="outline" onClick={() => open({ mode: "amend", note })}>Add amendment</Button>}
        </div>}
      </div>
    </details>)}
    <CareAudit events={result.audit} />
  </>;
}
