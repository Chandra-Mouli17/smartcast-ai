import { Text, Label, useCopy, useDisplayLocale } from "@/components/ui/language-provider";
import { useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { Button, Card, Input, Select, Textarea } from "@/components/ui/primitives";
import { calculateBmi, latestVital, vitalKinds, vitalLabels, type MedicalProfileService } from "@/services/medical-profile";
import type { PatientMedicalProfile, VitalKind, VitalMeasurement } from "@/types/medical-profile";
import { EditForm, field, localDateTime, missing } from "./controls";

function RecordedTime({ reading, today }: { reading: VitalMeasurement; today: Date | null }) {
  const locale = useDisplayLocale();
  return <time dateTime={reading.takenAt}>{today ? localDateTime(reading.takenAt, locale) : reading.takenAt.replace("T", " ").replace(/Z$/, " UTC")}</time>;
}

function Measurement({ kind, reading, today }: {
  kind: VitalKind; reading: VitalMeasurement | undefined; today: Date | null;
}) {
  const { label, unit } = vitalLabels[kind];
  return <div>
    <dt><Label source={label} /></dt>
    <dd>{reading ? <>
      <strong>{reading.value}{reading.kind === "bloodPressure" && `/${reading.diastolic}`} {unit}</strong>
      <span className="muted"><Label source={reading.source} /> · <RecordedTime reading={reading} today={today} /></span>
      {reading.notes && <span>{reading.notes}</span>}
    </> : missing}</dd>
  </div>;
}

function VitalEntry({ save, cancel }: { save: (kind: VitalKind, form: FormData) => void; cancel: () => void }) {
  const copy = useCopy();
  const [kind, setKind] = useState<VitalKind>("heartRate");
  const { label, unit } = vitalLabels[kind];
  return <EditForm title="Add a vital sign" cancel={cancel} save={form => save(kind, form)}>
    <Select label="Measurement" value={kind} onChange={event => setKind(event.target.value as VitalKind)}>
      {vitalKinds.map(value => <option key={value} value={value}>{copy(vitalLabels[value].label)}</option>)}
    </Select>
    <Input key={kind} name="value" label={kind === "bloodPressure" ? "Systolic (mmHg)" : `${copy(label)} (${unit})`}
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
    <p className="muted"><Text id="medicalHistory.fictional_measurements_recorded_by_a_patient_or_clinician_cast_sensors_do_not_supply_these_value" /></p>
    <Card className="wallet-section">
      <h2 ref={heading} tabIndex={-1}><Text id="medicalHistory.latest_measurements" /></h2>
      <p className="wallet-feedback" role="status"><Label source={notice} /></p>
      {!profile.vitals.length && <p className="wallet-empty"><Text id="medicalHistory.no_vital_signs_have_been_recorded" /></p>}
      {editing ? <VitalEntry cancel={() => close("Entry cancelled.")} save={(kind, form) => {
        service.addVital(kind, field(form, "value"), field(form, "diastolic"), field(form, "takenAt"), field(form, "notes"));
        close("Measurement saved.");
      }} /> : <Button variant="outline" onClick={() => { setNotice(""); setEditing(true); }}><Text id="wallet.add_a_vital_sign" /></Button>}
      <dl className="wallet-fields">
        {vitalKinds.filter(kind => kind !== "height" && kind !== "weight").map(kind =>
          <Measurement key={kind} kind={kind} reading={latestVital(profile.vitals, kind)} today={today} />)}
      </dl>
    </Card>
    <details className="wallet-section card wallet-disclosure">
      <summary><strong><Text id="medicalHistory.height_weight_and_bmi" /></strong><ChevronDown aria-hidden="true" /></summary>
      <div className="wallet-disclosed">
        <dl className="wallet-fields">
          {(["height", "weight"] as const).map(kind =>
            <Measurement key={kind} kind={kind} reading={latestVital(profile.vitals, kind)} today={today} />)}
          <div><dt>BMI</dt><dd>{bmi ? <>
            <strong>{bmi.value.toFixed(1)} kg/m²</strong>
            <span className="muted"><Text id="medicalHistory.calculated_from_the_latest_recorded_height_and_weight_for_this_adult_demo_patient" /></span>
          </> : "Unavailable. An adult date of birth, height and weight are required."}</dd></div>
        </dl>
      </div>
    </details>
  </>;
}
