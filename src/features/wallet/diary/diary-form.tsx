import { useRef, useState } from "react";
import { Checkbox, Input, Textarea } from "@/components/ui/primitives";
import { localInputTime, notesLimit, otherLimit, symptomLabels, symptomOptions } from "@/services/symptom-diary";
import type { Symptom, SymptomDraft, SymptomEntry } from "@/types/symptom-diary";
import { EditForm, field } from "../controls";

export function DiaryForm({ entry, close, save }: {
  entry?: SymptomEntry; close: () => void; save: (draft: SymptomDraft) => void;
}) {
  const submitted = useRef(false);
  const [includePain, setIncludePain] = useState(entry?.pain != null);
  const [score, setScore] = useState(entry?.pain ?? 0);
  const [selected, setSelected] = useState<readonly Symptom[]>(entry?.symptoms.status === "reported" ? entry.symptoms.selected : []);
  const [none, setNone] = useState(entry?.symptoms.status === "none");
  const [localDefault] = useState(() => localInputTime(entry ? new Date(entry.observedAt) : new Date()));

  return <EditForm title={entry ? "Edit symptom entry" : "Add symptom entry"} submitLabel="Save entry" cancel={close} save={data => {
    if (submitted.current) return;
    const other = selected.includes("other") ? field(data, "other") : "";
    save({
      localTime: field(data, "observedAt"), pain: includePain ? score : null, other, notes: field(data, "notes"),
      symptoms: none ? { status: "none" } : selected.length ? { status: "reported", selected } : { status: "unrecorded" },
    });
    submitted.current = true;
  }}>
    <Input type="datetime-local" name="observedAt" label="Observation date and time (local)" defaultValue={localDefault} required />
    <fieldset className="diary-fieldset">
      <legend>Pain</legend>
      <Checkbox label="Record a pain score" checked={includePain} onChange={event => setIncludePain(event.target.checked)} />
      {includePain && <>
        <label className="field">
          <span>Pain score <strong aria-hidden="true">{score}/10</strong></span>
          <input type="range" min={0} max={10} step={1} value={score}
            aria-describedby="diary-pain-scale" aria-valuetext={score === 0 ? "0 out of 10, no pain"
              : score === 10 ? "10 out of 10, worst imaginable pain" : `${score} out of 10`}
            onChange={event => setScore(event.target.valueAsNumber)} />
        </label>
        <p id="diary-pain-scale" className="muted">0 means no pain. 10 means worst imaginable pain.</p>
      </>}
    </fieldset>
    <fieldset className="diary-fieldset">
      <legend>Symptoms</legend>
      <p className="muted">Choose all that apply. Leave blank if you did not record symptoms.</p>
      <div className="diary-symptoms">
        {symptomOptions.map(symptom => <Checkbox key={symptom} label={symptomLabels[symptom]}
          checked={selected.includes(symptom)} onChange={event => {
            setNone(false);
            setSelected(event.target.checked ? [...selected, symptom] : selected.filter(item => item !== symptom));
          }} />)}
      </div>
      <Checkbox label="No symptoms reported" checked={none} onChange={event => {
        setNone(event.target.checked);
        if (event.target.checked) setSelected([]);
      }} />
      {selected.includes("other") && <Input name="other" label="Describe other symptoms (optional)" maxLength={otherLimit} defaultValue={entry?.other} />}
    </fieldset>
    <Textarea name="notes" label="Notes (optional)" maxLength={notesLimit} defaultValue={entry?.notes} rows={3} />
  </EditForm>;
}
