"use client";

import { useRef, useState } from "react";
import { Button, Card, Input, Select, Textarea } from "@/components/ui/primitives";
import { localInputTime } from "@/services/symptom-diary";
import { castTypes, treatmentStatuses, type CastEventContent, type TreatmentPlan } from "@/types/clinical-care";
import { CareForm, field, utcInput } from "./care-form";
import { CareAudit, clinicianLabel } from "./care-history";
import { useClinicalDashboard } from "./clinical-workspace";
import { ClinicalTime, missing, PatientDate, PatientDetail } from "./patient-display";

const treatmentFields = [
  ["fractureType", "Fracture type", 120], ["bodyPart", "Affected body location", 120], ["side", "Laterality", 60],
  ["castType", "Cast type", 120], ["doctor", "Treating clinician", 120],
] as const;
const dateFields = [["castDate", "Cast application date"], ["followUp", "Planned review date"],
  ["estimatedRemoval", "Estimated cast removal date"]] as const;

function PlanDetails({ plan }: { plan: TreatmentPlan }) {
  return <>
    <dl className="review-fields">
      {treatmentFields.map(([key, label]) => <PatientDetail key={key} label={label}>{plan[key] || missing}</PatientDetail>)}
      {dateFields.map(([key, label]) => <PatientDetail key={key} label={label}><PatientDate value={plan[key]} /></PatientDetail>)}
      <PatientDetail label="Treatment status">{plan.status}</PatientDetail>
    </dl>
    <dl className="review-card care-text">
      <PatientDetail label="Recorded treatment plan">{plan.plan || missing}</PatientDetail>
      <PatientDetail label="Documented care instructions">{plan.instructions || missing}</PatientDetail>
    </dl>
  </>;
}

export function TreatmentManagement({ patientId }: { patientId: string }) {
  const { service } = useClinicalDashboard();
  const [editor, setEditor] = useState<"revision" | "cast" | null>(null);
  const [pinned, setPinned] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const mainHeading = useRef<HTMLHeadingElement>(null);
  const formHeading = useRef<HTMLHeadingElement>(null);
  const result = service.care.treatment(patientId);
  if (!result) return null;
  const latest = result.history[0];
  const plan = latest?.content ?? result.baseline;

  function open(mode: "revision" | "cast") {
    setEditor(mode);
    setPinned(latest?.id ?? null);
    setNotice("");
    requestAnimationFrame(() => formHeading.current?.focus());
  }
  function finish(message: string) {
    setNotice(message);
    setEditor(null);
    requestAnimationFrame(() => mainHeading.current?.focus());
  }
  function save(key: string, data: FormData) {
    if (editor === "cast") {
      service.care.documentCast(patientId, key, { type: field(data, "type") as CastEventContent["type"],
        eventAt: utcInput(data, "eventAt"), details: field(data, "details"), observations: field(data, "observations") });
      finish("Cast event recorded.");
    } else {
      const content: TreatmentPlan = { fractureType: field(data, "fractureType"), bodyPart: field(data, "bodyPart"), side: field(data, "side"),
        castType: field(data, "castType"), doctor: field(data, "doctor"), castDate: field(data, "castDate"),
        followUp: field(data, "followUp"), estimatedRemoval: field(data, "estimatedRemoval"), status: field(data, "status") as TreatmentPlan["status"],
        plan: field(data, "plan"), instructions: field(data, "instructions") };
      service.care.saveTreatment(patientId, key, content, field(data, "reason"), pinned, true);
      finish("Treatment revision saved.");
    }
  }

  return <>
    <Card className="review-card">
      <div className="clinical-section-heading"><h3 ref={mainHeading} tabIndex={-1}>Current treatment plan</h3>
        {!editor && service.care.can(patientId, "treatment.manage") &&
          <Button onClick={() => open("revision")}>{plan ? "Revise treatment plan" : "Create treatment plan"}</Button>}
      </div>
      {notice && <p role="status">{notice}</p>}
      {plan ? <PlanDetails plan={plan} /> : <p>No treatment plan recorded.</p>}
      <dl className="review-fields">
        <PatientDetail label="Last treatment update"><ClinicalTime value={latest?.recordedAt} precise /></PatientDetail>
      </dl>
    </Card>
    {editor && <Card className="review-card">
      <h3 ref={formHeading} tabIndex={-1}>{editor === "revision" ? "Treatment plan editor" : "Document cast event"}</h3>
      <CareForm label={editor === "revision" ? "Review treatment revision" : "Save cast event"}
        {...(editor === "revision" ? { confirmation: "Save this treatment revision and retain the previous version?" } : {})}
        onSave={save} cancel={() => finish("Editor closed.")}>
        {editor === "revision" ? <>
          <div className="review-fields">
            {treatmentFields.map(([key, label, max]) => <Input key={key} name={key} label={label} defaultValue={plan?.[key]} maxLength={max} />)}
            {dateFields.map(([key, label]) => <Input key={key} name={key} label={label} type="date" defaultValue={plan?.[key]} />)}
            <Select label="Treatment status" name="status" defaultValue={plan?.status}>
              {treatmentStatuses.map(item => <option key={item}>{item}</option>)}
            </Select>
          </div>
          <Textarea name="plan" label="Recorded treatment plan" aria-label="Recorded treatment plan" defaultValue={plan?.plan} maxLength={2000} rows={3} />
          <Textarea name="instructions" label="Documented care instructions" aria-label="Documented care instructions"
            defaultValue={plan?.instructions} maxLength={2000} rows={3} />
          <Input name="reason" label="Revision reason (required)" maxLength={240} required />
        </> : <>
          <div className="review-fields">
            <Select name="type" label="Cast event type (required)" defaultValue="" required>
              <option value="" disabled>Select an event type</option>
              {castTypes.map(item => <option key={item}>{item}</option>)}
            </Select>
            <Input name="eventAt" label="Event date and time (required)" type="datetime-local" defaultValue={localInputTime(new Date())} required />
          </div>
          <Textarea name="details" label="Cast details (required)" maxLength={500} rows={3} required />
          <Textarea name="observations" label="Optional observations" maxLength={1000} rows={3} />
        </>}
      </CareForm>
    </Card>}
    <details className="card care-disclosure">
      <summary>Treatment revision history</summary>
      <div className="review-card">
        {result.history.length === 0 && <p>No treatment revisions recorded in this session.</p>}
        {result.history.map((revision, index) => <details key={revision.id}>
          <summary>Revision {result.history.length - index} · {revision.reason}</summary>
          <p className="muted">{clinicianLabel(revision.authorId)} · <ClinicalTime value={revision.recordedAt} precise /></p>
          <PlanDetails plan={revision.content} />
        </details>)}
        {result.baseline && <details><summary>Shared fictional baseline</summary><PlanDetails plan={result.baseline} /></details>}
      </div>
    </details>
    <Card className="review-card">
      <div className="clinical-section-heading"><h3>Cast event history</h3>
        {!editor && service.care.can(patientId, "cast-events.create") &&
          <Button variant="outline" onClick={() => open("cast")}>Document cast event</Button>}
      </div>
      {result.events.length ? <ul className="clinical-list">{[...result.events].sort((a, b) => b.eventAt.localeCompare(a.eventAt)).map(event =>
        <li key={event.id}><details><summary>{event.type} · <ClinicalTime value={event.eventAt} precise /></summary>
          <dl className="review-fields care-text">
            <PatientDetail label="Clinician">{clinicianLabel(event.authorId)}</PatientDetail>
            <PatientDetail label="Recorded"><ClinicalTime value={event.recordedAt} precise /></PatientDetail>
            <PatientDetail label="Cast details">{event.details}</PatientDetail>
            <PatientDetail label="Observations">{event.observations || missing}</PatientDetail>
          </dl>
        </details></li>)}</ul> : <p>No cast events documented.</p>}
    </Card>
    <CareAudit events={result.audit} />
  </>;
}
