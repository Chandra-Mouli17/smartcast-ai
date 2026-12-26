"use client";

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

function symptomsLabel(entry: SymptomEntry) {
  if (entry.symptoms.status === "none") return "No symptoms reported";
  if (entry.symptoms.status !== "reported") return missing;
  return entry.symptoms.selected.map(value => value === "other" && entry.other ? `Other · ${entry.other}` : symptomLabels[value]).join(", ");
}

function painLabel(entry: SymptomEntry) {
  return entry.pain === null ? missing : `${entry.pain}/10`;
}

function ObservationTable({ entries }: { entries: readonly SymptomEntry[] }) {
  return <div role="region" aria-label="Chronological observations" tabIndex={0} className="table-wrap">
    <table><caption>Patient-reported observations in chronological order</caption>
      <thead><tr><th scope="col">Observed</th><th scope="col">Pain score</th><th scope="col">Symptoms</th></tr></thead>
      <tbody>{[...entries].reverse().map(entry => <tr key={entry.id}>
        <th scope="row"><ClinicalTime value={entry.observedAt} precise /></th>
        <td>{painLabel(entry)}</td><td>{symptomsLabel(entry)}</td>
      </tr>)}</tbody>
    </table>
  </div>;
}

function Comparison({ patientId, entries, window }: {
  patientId: string; entries: readonly SymptomEntry[]; window: { start: number; end: number };
}) {
  const [sensor, setSensor] = useState<ReviewSensor>("temperature");
  const { service } = useClinicalDashboard();
  const source = service.reviewTelemetry(patientId);
  if (source.status !== "ready") return <p>Patient telemetry unavailable.</p>;
  const { result, observations, overlaps } = compareSymptoms(source.device, entries, sensor, window);
  return <div className="review-card review-content">
    <p>Temporal association does not establish clinical causation.</p>
    <p className="muted">Shared window, local time · <ClinicalTime value={new Date(window.start).toISOString()} precise /> to <ClinicalTime value={new Date(window.end).toISOString()} precise /></p>
    <Select label="Comparison sensor" value={sensor} onChange={event => setSensor(event.target.value as ReviewSensor)}>
      {reviewSensors.map(id => <option key={id} value={id}>{sensorInfo[id].label}{id === "acceleration" && " magnitude"}</option>)}
    </Select>
    {!result.rows.length ? <p>No sensor history in the selected window.</p> : !result.series.some(series => series.stats.valid) ?
      <p>Sensor readings are unavailable in the selected window.</p> :
      !overlaps && <p>No temporal overlap between valid sensor readings and observations in this window.</p>}
    <PainChart entries={observations} timeWindow={window} title="Patient-reported pain in comparison window" />
    <section aria-label="Simulated sensor history" className="review-card">
      <h3>{result.label}{sensor === "acceleration" && " magnitude"} · {result.unit}</h3>
      <p className="muted">Simulated device history{sensor === "fsr" && " · Uncalibrated"}</p>
      <AnalyticsChart result={result} />
      {result.rows.length > 0 && <details><summary>View sensor data table</summary><RawReadings key={sensor + window.start} result={result} /></details>}
    </section>
    {observations.length > 0 && <details><summary>View comparison observation timestamps</summary><ObservationTable entries={observations} /></details>}
    <Link href={patientAnalyticsPath(patientId)} className="patient-jump" prefetch={false}>Open advanced sensor analytics</Link>
  </div>;
}

export function SymptomsReview({ patientId, entries }: { patientId: string; entries: readonly SymptomEntry[] }) {
  const [period, setPeriod] = useState<DiaryPeriod>("30");
  const [filter, setFilter] = useState<SymptomFilter>("all");
  const [compare, setCompare] = useState(false);
  const [now] = useState(() => new Date());
  const filtered = reviewSymptoms(entries, period, now, filter);
  const latest = reviewSymptoms(entries, "all", now, "all")[0];
  const window = comparisonWindow(entries, period, now);

  return <>
    {latest && <Card className="review-card">
      <h3>Latest observation</h3>
      <dl className="review-fields">
        <PatientDetail label="Observed"><ClinicalTime value={latest.observedAt} precise /></PatientDetail>
        <PatientDetail label="Pain score">{painLabel(latest)}</PatientDetail>
        <PatientDetail label="Symptoms">{symptomsLabel(latest)}</PatientDetail>
        <PatientDetail label="Source">Patient-reported · Fictional diary</PatientDetail>
      </dl>
    </Card>}
    <Card className="review-card">
      <h3>Observation filters</h3>
      <div className="review-fields">
        <Select label="Observation period" value={period} onChange={event => setPeriod(event.target.value as DiaryPeriod)}>
          <option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="all">All available observations</option>
        </Select>
        <Select label="Symptom category" value={filter} onChange={event => setFilter(event.target.value as SymptomFilter)}>
          <option value="all">All symptoms</option><option value="none">No symptoms reported</option>
          <option value="unrecorded">Symptoms not recorded</option>
          {Object.entries(symptomLabels).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </Select>
      </div>
      <div className="review-actions"><Button variant="outline" onClick={() => { setPeriod("30"); setFilter("all"); }}>Clear symptom filters</Button>
        <span role="status">{filtered.length} {filtered.length === 1 ? "observation" : "observations"}</span></div>
    </Card>
    <PainChart entries={filtered} />
    <Card className="review-card">
      <h3>Symptom history</h3>
      {filtered.length ? <ul className="clinical-list">{filtered.map(entry => <li key={entry.id}>
        <details><summary><ClinicalTime value={entry.observedAt} precise /> · {symptomsLabel(entry)} · Pain {painLabel(entry)}</summary>
          <dl className="review-fields">
            <PatientDetail label="Notes">{entry.notes || missing}</PatientDetail>
            <PatientDetail label="Source">Patient-reported · Fictional diary</PatientDetail>
          </dl>
        </details>
      </li>)}</ul> : <EmptyState title="No matching observations">Try another category or observation period.</EmptyState>}
      {filtered.length > 0 && <details><summary>View chronological observations</summary><ObservationTable entries={filtered} /></details>}
    </Card>
    <details className="card" onToggle={event => setCompare(event.currentTarget.open)}>
      <summary>Compare symptoms with sensor history</summary>
      {compare && <Comparison patientId={patientId} entries={filtered} window={window} />}
    </details>
  </>;
}
