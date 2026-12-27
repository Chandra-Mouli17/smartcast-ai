"use client";

import { useCopy, Label, Text } from "@/components/ui/language-provider";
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
  const copy = useCopy();
  return <>
    <dl className="review-fields">
      {treatmentFields.map(([key, label]) => <PatientDetail key={key} label={label}>{plan[key] || missing}</PatientDetail>)}
      {dateFields.map(([key, label]) => <PatientDetail key={key} label={label}><PatientDate value={plan[key]} /></PatientDetail>)}
      <PatientDetail label={copy("Treatment status")}><Label source={plan.status} /></PatientDetail>
    </dl>
    <dl className="review-card care-text">
      <PatientDetail label={copy("Recorded treatment plan")}>{plan.plan || missing}</PatientDetail>
      <PatientDetail label={copy("Documented care instructions")}>{plan.instructions || missing}</PatientDetail>
    </dl>
  </>;
}

export function TreatmentManagement({ patientId }: { patientId: string }) {
  const copy = useCopy();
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
      <div className="clinical-section-heading"><h3 ref={mainHeading} tabIndex={-1}><Text id="clinicalUI.current_treatment_plan" /></h3>
        {!editor && service.care.can(patientId, "treatment.manage") &&
          <Button onClick={() => open("revision")}>{plan ? copy("Revise treatment plan") : copy("Create treatment plan")}</Button>}
      </div>
      {notice && <p role="status"><Label source={notice} /></p>}
      {plan ? <PlanDetails plan={plan} /> : <p><Text id="clinicalUI.no_treatment_plan_recorded" /></p>}
      <dl className="review-fields">
        <PatientDetail label={copy("Last treatment update")}><ClinicalTime value={latest?.recordedAt} precise /></PatientDetail>
      </dl>
    </Card>
    {editor && <Card className="review-card">
      <h3 ref={formHeading} tabIndex={-1}>{editor === "revision" ? copy("Treatment plan editor") : copy("Document cast event")}</h3>
      <CareForm label={editor === "revision" ? copy("Review treatment revision") : copy("Save cast event")}
        {...(editor === "revision" ? { confirmation: "Save this treatment revision and retain the previous version?" } : {})}
        onSave={save} cancel={() => finish("Editor closed.")}>
        {editor === "revision" ? <>
          <div className="review-fields">
            {treatmentFields.map(([key, label, max]) => <Input key={key} name={key} label={label} defaultValue={plan?.[key]} maxLength={max} />)}
            {dateFields.map(([key, label]) => <Input key={key} name={key} label={label} type="date" defaultValue={plan?.[key]} />)}
            <Select label={copy("Treatment status")} name="status" defaultValue={plan?.status}>
              {treatmentStatuses.map(item => <option key={item} value={item}><Label source={item} /></option>)}
            </Select>
          </div>
          <Textarea name="plan" label={copy("Recorded treatment plan")} aria-label={copy("Recorded treatment plan")} defaultValue={plan?.plan} maxLength={2000} rows={3} />
          <Textarea name="instructions" label={copy("Documented care instructions")} aria-label={copy("Documented care instructions")}
            defaultValue={plan?.instructions} maxLength={2000} rows={3} />
          <Input name="reason" label={copy("Revision reason (required)")} maxLength={240} required />
        </> : <>
          <div className="review-fields">
            <Select name="type" label={copy("Cast event type (required)")} defaultValue="" required>
              <option value="" disabled><Text id="clinicalUI.select_an_event_type" /></option>
              {castTypes.map(item => <option key={item} value={item}><Label source={item} /></option>)}
            </Select>
            <Input name="eventAt" label={copy("Event date and time (required)")} type="datetime-local" defaultValue={localInputTime(new Date())} required />
          </div>
          <Textarea name="details" label={copy("Cast details (required)")} maxLength={500} rows={3} required />
          <Textarea name="observations" label={copy("Optional observations")} maxLength={1000} rows={3} />
        </>}
      </CareForm>
    </Card>}
    <details className="card care-disclosure">
      <summary><Text id="clinicalUI.treatment_revision_history" /></summary>
      <div className="review-card">
        {result.history.length === 0 && <p><Text id="clinicalUI.no_treatment_revisions_recorded_in_this_session" /></p>}
        {result.history.map((revision, index) => <details key={revision.id}>
          <summary><Text id="clinicalUI.revision" /> {result.history.length - index} · {revision.reason}</summary>
          <p className="muted">{clinicianLabel(revision.authorId)} · <ClinicalTime value={revision.recordedAt} precise /></p>
          <PlanDetails plan={revision.content} />
        </details>)}
        {result.baseline && <details><summary><Text id="clinicalUI.shared_fictional_baseline" /></summary><PlanDetails plan={result.baseline} /></details>}
      </div>
    </details>
    <Card className="review-card">
      <div className="clinical-section-heading"><h3><Text id="clinicalUI.cast_event_history" /></h3>
        {!editor && service.care.can(patientId, "cast-events.create") &&
          <Button variant="outline" onClick={() => open("cast")}><Text id="clinicalUI.document_cast_event" /></Button>}
      </div>
      {result.events.length ? <ul className="clinical-list">{[...result.events].sort((a, b) => b.eventAt.localeCompare(a.eventAt)).map(event =>
        <li key={event.id}><details><summary><Label source={event.type} /> · <ClinicalTime value={event.eventAt} precise /></summary>
          <dl className="review-fields care-text">
            <PatientDetail label={copy("Clinician")}>{clinicianLabel(event.authorId)}</PatientDetail>
            <PatientDetail label="Recorded"><ClinicalTime value={event.recordedAt} precise /></PatientDetail>
            <PatientDetail label="Cast details">{event.details}</PatientDetail>
            <PatientDetail label={copy("Observations")}>{event.observations || missing}</PatientDetail>
          </dl>
        </details></li>)}</ul> : <p><Text id="clinicalUI.no_cast_events_documented" /></p>}
    </Card>
    <CareAudit events={result.audit} />
  </>;
}
