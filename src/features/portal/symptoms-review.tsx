"use client";

import { Text, useCopy } from "@/components/ui/language-provider";
import Link from "next/link";
import { useState } from "react";
import { Button, Card, EmptyState, Select } from "@/components/ui/primitives";
import { patientAnalyticsPath } from "@/constants/clinical-routes";
import { PainChart } from "@/features/wallet/diary/pain-chart";
import { compareSymptoms, comparisonWindow, reviewSensors, reviewSymptoms, type ReviewSensor, type SymptomFilter } from "@/services/clinical-review";
import { sensorInfo } from "@/services/doctor-analytics";
import { symptomLabels } from "@/services/symptom-diary";
import type { DiaryPeriod, SymptomEntry } from "@/types/symptom-diary";
import { AnalyticsChart, RawReadings } from "./analytics-chart";
import { useClinicalDashboard } from "./clinical-workspace";
import { ClinicalTime, missing, PatientDetail } from "./patient-display";

function symptomsLabel(entry: SymptomEntry, copy: ReturnType<typeof useCopy>) {
  if (entry.symptoms.status === "none") return copy("No symptoms reported");
  if (entry.symptoms.status !== "reported") return copy(missing);
  return entry.symptoms.selected.map(value => value === "other" && entry.other ? `${copy("Other")} · ${entry.other}` : copy(symptomLabels[value])).join(", ");
}

function painLabel(entry: SymptomEntry) {
  return entry.pain === null ? missing : `${entry.pain}/10`;
}

function ObservationTable({ entries }: { entries: readonly SymptomEntry[] }) {
  const copy = useCopy();
  return <div role="region" aria-label={copy("Chronological observations")} tabIndex={0} className="table-wrap">
    <table><caption><Text id="symptomDiary.patient_reported_observations_in_chronological_order" /></caption>
      <thead><tr><th scope="col"><Text id="reportPrint.observed" /></th><th scope="col"><Text id="wallet.pain_score" /></th><th scope="col"><Text id="reports.symptoms" /></th></tr></thead>
      <tbody>{[...entries].reverse().map(entry => <tr key={entry.id}>
        <th scope="row"><ClinicalTime value={entry.observedAt} precise /></th>
        <td>{painLabel(entry)}</td><td>{symptomsLabel(entry, copy)}</td>
      </tr>)}</tbody>
    </table>
  </div>;
}

function Comparison({ patientId, entries, window }: {
  patientId: string; entries: readonly SymptomEntry[]; window: { start: number; end: number };
}) {
  const copy = useCopy();
  const [sensor, setSensor] = useState<ReviewSensor>("temperature");
  const { service } = useClinicalDashboard();
  const source = service.reviewTelemetry(patientId);
  if (source.status !== "ready") return <p><Text id="symptomDiary.patient_telemetry_unavailable" /></p>;
  const { result, observations, overlaps } = compareSymptoms(source.device, entries, sensor, window);
  return <div className="review-card review-content">
    <p><Text id="symptomDiary.temporal_association_does_not_establish_clinical_causation" /></p>
    <p className="muted"><Text id="symptomDiary.shared_window_local_time" /> · <ClinicalTime value={new Date(window.start).toISOString()} precise /> – <ClinicalTime value={new Date(window.end).toISOString()} precise /></p>
    <Select label={copy("Comparison sensor")} value={sensor} onChange={event => setSensor(event.target.value as ReviewSensor)}>
      {reviewSensors.map(id => <option key={id} value={id}>{copy(sensorInfo[id].label)}{id === "acceleration" && ` ${copy("Magnitude")}`}</option>)}
    </Select>
    {!result.rows.length ? <p><Text id="analyticsUI.no_sensor_history_in_the_selected_window" /></p> : !result.series.some(series => series.stats.valid) ?
      <p><Text id="analyticsUI.sensor_readings_are_unavailable_in_the_selected_window" /></p> :
      !overlaps && <p><Text id="symptomDiary.no_temporal_overlap_between_valid_sensor_readings_and_observations_in_this_window" /></p>}
    <PainChart entries={observations} timeWindow={window} title={copy("Patient-reported pain in comparison window")} />
    <section aria-label={copy("Simulated sensor history")} className="review-card">
      <h3>{copy(result.label)}{sensor === "acceleration" && ` ${copy("Magnitude")}`} · {result.unit}</h3>
      <p className="muted"><Text id="analyticsUI.simulated_device_history" />{sensor === "fsr" && " · Uncalibrated"}</p>
      <AnalyticsChart result={result} />
      {result.rows.length > 0 && <details><summary><Text id="analyticsUI.view_sensor_data_table" /></summary><RawReadings key={sensor + window.start} result={result} /></details>}
    </section>
    {observations.length > 0 && <details><summary><Text id="symptomDiary.view_comparison_observation_timestamps" /></summary><ObservationTable entries={observations} /></details>}
    <Link href={patientAnalyticsPath(patientId)} className="patient-jump" prefetch={false}><Text id="analyticsUI.open_advanced_sensor_analytics" /></Link>
  </div>;
}

export function SymptomsReview({ patientId, entries }: { patientId: string; entries: readonly SymptomEntry[] }) {
  const copy = useCopy();
  const [period, setPeriod] = useState<DiaryPeriod>("30");
  const [filter, setFilter] = useState<SymptomFilter>("all");
  const [compare, setCompare] = useState(false);
  const [now] = useState(() => new Date());
  const filtered = reviewSymptoms(entries, period, now, filter);
  const latest = reviewSymptoms(entries, "all", now, "all")[0];
  const window = comparisonWindow(entries, period, now);

  return <>
    {latest && <Card className="review-card">
      <h3><Text id="doctor.latest_observation" /></h3>
      <dl className="review-fields">
        <PatientDetail label={copy("Observed")}><ClinicalTime value={latest.observedAt} precise /></PatientDetail>
        <PatientDetail label={copy("Pain score")}>{painLabel(latest)}</PatientDetail>
        <PatientDetail label={copy("Symptoms")}>{symptomsLabel(latest, copy)}</PatientDetail>
        <PatientDetail label={copy("Source")}><Text id="symptomDiary.patient_reported_fictional_diary" /></PatientDetail>
      </dl>
    </Card>}
    <Card className="review-card">
      <h3><Text id="symptomDiary.observation_filters" /></h3>
      <div className="review-fields">
        <Select label={copy("Observation period")} value={period} onChange={event => setPeriod(event.target.value as DiaryPeriod)}>
          <option value="7"><Text id="symptomDiary.last_7_days" /></option><option value="30"><Text id="symptomDiary.last_30_days" /></option><option value="all"><Text id="symptomDiary.all_available_observations" /></option>
        </Select>
        <Select label={copy("Symptom category")} value={filter} onChange={event => setFilter(event.target.value as SymptomFilter)}>
          <option value="all"><Text id="symptomDiary.all_symptoms" /></option><option value="none"><Text id="common.no_symptoms_reported" /></option>
          <option value="unrecorded"><Text id="symptomDiary.symptoms_not_recorded" /></option>
          {Object.entries(symptomLabels).map(([id, label]) => <option key={id} value={id}>{copy(label)}</option>)}
        </Select>
      </div>
      <div className="review-actions"><Button variant="outline" onClick={() => { setPeriod("30"); setFilter("all"); }}><Text id="symptomDiary.clear_symptom_filters" /></Button>
        <span role="status">{copy("{count, plural, one {# observation} other {# observations}}", { count: filtered.length })}</span></div>
    </Card>
    <PainChart entries={filtered} />
    <Card className="review-card">
      <h3><Text id="symptomDiary.symptom_history" /></h3>
      {filtered.length ? <ul className="clinical-list">{filtered.map(entry => <li key={entry.id}>
        <details><summary><ClinicalTime value={entry.observedAt} precise /> · {symptomsLabel(entry, copy)} · <Text id="symptomDiary.pain" /> {painLabel(entry)}</summary>
          <dl className="review-fields">
            <PatientDetail label={copy("Notes")}>{entry.notes || missing}</PatientDetail>
            <PatientDetail label="Source"><Text id="symptomDiary.patient_reported_fictional_diary" /></PatientDetail>
          </dl>
        </details>
      </li>)}</ul> : <EmptyState title={copy("No matching observations")}><Text id="symptomDiary.try_another_category_or_observation_period" /></EmptyState>}
      {filtered.length > 0 && <details><summary><Text id="symptomDiary.view_chronological_observations" /></summary><ObservationTable entries={filtered} /></details>}
    </Card>
    <details className="card" onToggle={event => setCompare(event.currentTarget.open)}>
      <summary><Text id="symptomDiary.compare_symptoms_with_sensor_history" /></summary>
      {compare && <Comparison patientId={patientId} entries={filtered} window={window} />}
    </details>
  </>;
}
