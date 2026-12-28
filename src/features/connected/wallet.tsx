import { useState } from "react";
import { Activity, CalendarDays, ClipboardList, FolderOpen, HeartPulse, NotebookPen, UserRound, FilePenLine } from "lucide-react";
import { Label, useCopy, useDisplayLocale } from "@/components/ui/language-provider";
import { Button, Card, Input, Select, StatusBadge, Textarea } from "@/components/ui/primitives";
import { documentSamples } from "@/data/mock/medical-documents";
import { download, send } from "@/services/connected/client";
import { historyKinds, historyLabels, vitalKinds, vitalLabels } from "@/services/medical-profile";
import { localInputTime, symptomLabels, symptomOptions } from "@/services/symptom-diary";
import type { SampleId } from "@/types/medical-document";
import type { Command, Entry, RecordKind, Workspace } from "@/types/connected";
import { localDateTime } from "../wallet/controls";
import "../wallet/wallet.css";

const sections = {
  details: ["Patient details","medical",UserRound],
  history: ["Medical history","medical",ClipboardList],
  vitals: ["Vital signs","medical",HeartPulse],
  treatment: ["Cast & Treatment","treatment",Activity],
  document: ["Medical records","records",FolderOpen],
  diary: ["Symptom diary","diary",NotebookPen],
  note: ["Clinical notes","notes",FilePenLine],
} as const;
export type Module = RecordKind | "overview" | "appointments" | "alerts" | "notifications" | "reports";
export type Context = {
  state: Workspace; patient: string; doctor: boolean; busy: boolean; module: Module;
  save: (command:Command)=>void; run:(task:()=>Promise<void>)=>void;
  open:(module:Module)=>void; allowed:(scope:string)=>boolean;
};

function Editor({kind,previous,patient,save,busy}: Context & {kind:RecordKind; previous:Entry|undefined}) {
  const copy = useCopy();
  const [measurement,setMeasurement] = useState("heartRate");
  const [id] = useState(() => crypto.randomUUID());
  const vital = vitalLabels[measurement as keyof typeof vitalLabels];
  const clinician = kind === "note" || kind === "treatment";
  return <Card className="portal-card">
    <form className="review-card" onSubmit={event => {
      event.preventDefault();
      const fields = new FormData(event.currentTarget);
      const text = (name:string) => String(fields.get(name) ?? "").trim();
      const title = text("title");
      const body = text("body");
      if (kind === "document") {
        save({op:"document", patient, id, title:body, sample:title as SampleId, upload:true});
        return;
      }
      const record:Partial<Entry> = {kind,title,body};
      if (previous) record.previous = previous.id;
      if (kind === "note") record.draft = (event.nativeEvent as SubmitEvent).submitter?.getAttribute("value") === "draft";
      if (kind === "vitals") {
        record.value = Number(text("value"));
        if (measurement === "bloodPressure") record.diastolic = Number(text("diastolic"));
      }
      if (kind === "diary") record.pain = text("pain") ? Number(text("pain")) : null;
      if (text("time")) record.observed_at = new Date(text("time")).toISOString();
      save({op:"save",patient,record});
    }}>
      <fieldset className="review-card" disabled={busy}>
        {kind === "details" && <Input name="title" label="Patient name" defaultValue={previous?.title} required maxLength={100} />}
        {kind === "history" && <Select name="title" label="Category">
          {historyKinds.map(key => <option key={key} value={key}>{copy(historyLabels[key])}</option>)}
        </Select>}
        {kind === "vitals" && <>
          <Select name="title" label="Measurement" onChange={event => setMeasurement(event.target.value)}>
            {vitalKinds.map(key => <option key={key} value={key}>{copy(vitalLabels[key].label)}</option>)}
          </Select>
          <Input key={measurement} name="value" label={measurement === "bloodPressure" ? "Systolic (mmHg)" : copy(vital.label) + " (" + vital.unit + ")"}
            type="number" required min="0.01" step="any" max={measurement === "oxygen" ? 100 : undefined} />
          {measurement === "bloodPressure" && <Input type="number" name="diastolic" label="Diastolic (mmHg)" min="0.01" step="any" required />}
        </>}
        {kind === "diary" && <>
          <Input name="pain" label="Pain (0–10)" type="number" min="0" max="10" />
          <Select name="title" label="Symptoms">
            <option value="">{copy("Symptoms not recorded")}</option>
            <option value="none">{copy("No symptoms reported")}</option>
            {symptomOptions.map(key => <option key={key} value={key}>{copy(symptomLabels[key])}</option>)}
          </Select>
        </>}
        {(kind === "diary" || kind === "vitals") && <Input type="datetime-local" name="time" required
          label={kind === "diary" ? "Observation date and time (local)" : "Measurement date and time (local)"}
          defaultValue={localInputTime(new Date())} />}
        {kind === "document" ? <>
          <Select name="title" label="Bundled sample file">
            {Object.entries(documentSamples).map(([key,file]) => <option key={key} value={key}>{file.filename}</option>)}
          </Select>
          <Input name="body" label="Document title" required maxLength={120} />
        </> : <>
          {clinician && <Input name="title" label={kind === "treatment" ? "Cast type" : "Category"}
            defaultValue={previous?.title} maxLength={120} />}
          <Textarea name="body" label={kind === "treatment" ? "Treatment instructions" : clinician || kind === "history" ? "Details" : "Notes (optional)"}
            required={clinician || kind === "history"} defaultValue={previous?.body} maxLength={clinician ? 2000 : 400} rows={3} />
        </>}
        <div className="review-actions">
          {kind === "note" && <Button type="submit" value="draft" variant="outline">Save draft</Button>}
          <Button type="submit">{copy(kind === "note" ? "Finalize note" : kind === "document" ? "Add sample document" : "Save")}</Button>
        </div>
      </fieldset>
    </form>
  </Card>;
}

function RecordCard({row,context}: {row:Entry;context:Context}) {
  const copy = useCopy();
  const locale = useDisplayLocale();
  const {kind,title,body} = row;
  const vital = vitalLabels[title as keyof typeof vitalLabels];
  const sample = documentSamples[title as SampleId];
  const header = kind === "history" ? copy(historyLabels[title as keyof typeof historyLabels]) :
    kind === "vitals" ? copy(vital.label) : kind === "diary" ? copy(title === "none" ? "No symptoms reported" :
      title ? symptomLabels[title as keyof typeof symptomLabels] : "Symptoms not recorded") :
    kind === "document" ? sample.filename : title;
  return <Card className="portal-card">
    <div className="portal-actions">
      <strong>{header}</strong>
      {kind === "note" && <StatusBadge>{row.draft ? "Draft" : "Finalized"}</StatusBadge>}
      <time className="muted" dateTime={row.observed_at}>{localDateTime(row.observed_at,locale)}</time>
    </div>
    {kind === "vitals" && <p>{row.value}{row.diastolic != null && "/" + row.diastolic} {vital.unit}</p>}
    {kind === "diary" && <p>{row.pain === null ? copy("Pain not recorded") : copy("Pain {score}/10",{score:row.pain})}</p>}
    {body && <p className="care-text">{body}</p>}
    {kind === "document" && <Button variant="outline" disabled={context.busy} onClick={() => context.run(async () => {
      const response = await send({op:"document",patient:row.patient,id:row.id,sample:title as SampleId,title:body,upload:false});
      download(await response.blob(),sample.filename);
    })}>Download sample file</Button>}
  </Card>;
}

export function Wallet(context:Context) {
  const {state,module,allowed,doctor,open} = context;
  const [editing,setEditing] = useState<Entry>();
  if (module === "overview") return <>
    <h2 id="module-title" tabIndex={-1}><Label source={doctor ? "Clinical workspace" : "Smart Wallet"} /></h2>
    <div className="wallet-links">
      {(Object.keys(sections) as RecordKind[]).map(key => {
        const [title,scope,Icon] = sections[key];
        if (!allowed(scope) || key === "note" && !doctor) return null;
        return <button type="button" key={key} className="wallet-row card text-start" disabled={context.busy} onClick={() => open(key)}>
          <span className="wallet-icon"><Icon aria-hidden="true" /></span>
          <strong><Label source={title} /></strong>
          <span>{state.records.filter(row => row.kind === key).length}</span>
        </button>;
      })}
      {!doctor && <button type="button" className="wallet-row card text-start" disabled={context.busy}
        onClick={() => open("appointments")}>
        <span className="wallet-icon"><CalendarDays aria-hidden="true" /></span>
        <strong><Label source="Appointments & follow-ups" /></strong>
        <span>{state.cases.filter(item => item.kind === "appointments").length}</span>
      </button>}
    </div>
  </>;
  if (!(module in sections)) return null;
  const kind = module as RecordKind;
  const rows = state.records.filter(row => row.kind === kind);
  const single = kind === "details" || kind === "treatment";
  const previous = single ? rows[0] : rows.some(row => row.previous === editing?.id) ? undefined : editing;
  const writable = doctor ? kind === "treatment" || kind === "note" : kind !== "treatment" && kind !== "note";
  const editable = writable && allowed(sections[kind][1]);
  return <>
    <h2 id="module-title" tabIndex={-1}><Label source={sections[kind][0]} /></h2>
    {editable && <Editor {...context} key={rows.length + ":" + previous?.id} kind={kind} previous={previous} />}
    {!rows.length && <p className="muted"><Label source="No matching records." /></p>}
    {rows.map(row => <div key={row.id} className="grid gap-2">
      <RecordCard row={row} context={context} />
      {kind === "note" && row.author === state.identity.id && !rows.some(item => item.previous === row.id) &&
        <Button variant="outline" disabled={context.busy} onClick={() => {
          setEditing(row);
          document.getElementById("module-title")?.focus();
        }}>{row.draft ? "Edit draft" : "Add amendment"}</Button>}
    </div>)}
  </>;
}
