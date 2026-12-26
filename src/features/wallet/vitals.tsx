import { useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { Button, Card, Input, Select, Textarea } from "@/components/ui/primitives";
import { calculateBmi, latestVital, vitalKinds, vitalLabels, type MedicalProfileService } from "@/services/medical-profile";
import type { PatientMedicalProfile, VitalKind, VitalMeasurement } from "@/types/medical-profile";
import { EditForm, field, localDateTime, missing } from "./controls";

function RecordedTime({ reading, today }: { reading: VitalMeasurement; today: Date | null }) {
  return <time dateTime={reading.takenAt}>{today ? localDateTime(reading.takenAt) : reading.takenAt.replace("T", " ").replace(/Z$/, " UTC")}</time>;
}

function Measurement({ kind, reading, today }: {
  kind: VitalKind; reading: VitalMeasurement | undefined; today: Date | null;
}) {
  const { label, unit } = vitalLabels[kind];
  return <div>
    <dt>{label}</dt>
    <dd>{reading ? <>
      <strong>{reading.value}{reading.kind === "bloodPressure" && `/${reading.diastolic}`} {unit}</strong>
      <span className="muted">{reading.source} · <RecordedTime reading={reading} today={today} /></span>
      {reading.notes && <span>{reading.notes}</span>}
    </> : missing}</dd>
  </div>;
}

function VitalEntry({ save, cancel }: { save: (kind: VitalKind, form: FormData) => void; cancel: () => void }) {
  const [kind, setKind] = useState<VitalKind>("heartRate");
  const { label, unit } = vitalLabels[kind];
  return <EditForm title="Add a vital sign" cancel={cancel} save={form => save(kind, form)}>
    <Select label="Measurement" value={kind} onChange={event => setKind(event.target.value as VitalKind)}>
      {vitalKinds.map(value => <option key={value} value={value}>{vitalLabels[value].label}</option>)}
    </Select>
    <Input key={kind} name="value" label={kind === "bloodPressure" ? "Systolic (mmHg)" : `${label} (${unit})`}
      type="number" inputMode="decimal" step="any" required />
    {kind === "bloodPressure" && <Input name="diastolic" label="Diastolic (mmHg)" type="number" inputMode="decimal" step="any" required />}
    <Input name="takenAt" label="Measurement date and time (local)" type="datetime-local" required />
    <Textarea name="notes" label="Notes (optional)" maxLength={500} rows={2} />
  </EditForm>;
}

export function VitalSigns({ profile, service, today }: {
  profile: PatientMedicalProfile; service: MedicalProfileService; today: Date | null;
}) {
  const [editing, setEditing] = useState(false);
  const [notice, setNotice] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const bmi = today ? calculateBmi(profile, today) : null;
  function close(message: string) {
    setEditing(false);
    setNotice(message);
    heading.current?.focus();
  }
  return <>
    <p className="muted">Fictional measurements recorded by a patient or clinician. Cast sensors do not supply these values.</p>
    <Card className="wallet-section">
      <h2 ref={heading} tabIndex={-1}>Latest measurements</h2>
      <p className="wallet-feedback" role="status">{notice}</p>
      {!profile.vitals.length && <p className="wallet-empty">No vital signs have been recorded.</p>}
      {editing ? <VitalEntry cancel={() => close("Entry cancelled.")} save={(kind, form) => {
        service.addVital(kind, field(form, "value"), field(form, "diastolic"), field(form, "takenAt"), field(form, "notes"));
        close("Measurement saved.");
      }} /> : <Button variant="outline" onClick={() => { setNotice(""); setEditing(true); }}>Add a vital sign</Button>}
      <dl className="wallet-fields">
        {vitalKinds.filter(kind => kind !== "height" && kind !== "weight").map(kind =>
          <Measurement key={kind} kind={kind} reading={latestVital(profile.vitals, kind)} today={today} />)}
      </dl>
    </Card>
    <details className="wallet-section card wallet-disclosure">
      <summary><strong>Height, weight and BMI</strong><ChevronDown aria-hidden="true" /></summary>
      <div className="wallet-disclosed">
        <dl className="wallet-fields">
          {(["height", "weight"] as const).map(kind =>
            <Measurement key={kind} kind={kind} reading={latestVital(profile.vitals, kind)} today={today} />)}
          <div><dt>BMI</dt><dd>{bmi ? <>
            <strong>{bmi.value.toFixed(1)} kg/m²</strong>
            <span className="muted">Calculated from the latest recorded height and weight for this adult demo patient.</span>
          </> : "Unavailable. An adult date of birth, height and weight are required."}</dd></div>
        </dl>
      </div>
    </details>
  </>;
}
