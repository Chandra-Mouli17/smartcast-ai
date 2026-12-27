"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Button, Card, EmptyState, ErrorState, Select, Spinner, StatusBadge } from "@/components/ui/primitives";
import { patientProfilePath, type ReviewSection } from "@/constants/clinical-routes";
import { clinicianName, useClinicalDashboard } from "./clinical-workspace";
import { RecordsReview } from "./records-review";
import { SymptomsReview } from "./symptoms-review";

export function ClinicalReview({ patientId, section }: { patientId: string; section: ReviewSection }) {
  const { service } = useClinicalDashboard();
  const [scenario, setScenario] = useState("sample");
  const [loaded, setLoaded] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    const timer = setTimeout(() => setLoaded(true), 280);
    return () => clearTimeout(timer);
  }, [scenario]);

  const records = section === "medical-records" ? service.review.records(patientId) : null;
  const diary = section === "symptoms" ? service.review.symptoms(patientId) : null;
  const patient = records?.status === "ready" ? records.patient : diary?.status === "ready" ? diary.patient : null;
  if (!patient) return <Card className="portal-card">
    <ErrorState>Patient review unavailable. An authorized care relationship is required.</ErrorState>
    <Link className="portal-back" href="/doctor/patients">Back to patient directory</Link>
  </Card>;

  function changeScenario(next: string) {
    setLoaded(false);
    setScenario(next);
  }

  return <div className="clinical-review">
    <Link href={patientProfilePath(patientId)} className="portal-back" prefetch={false}>Back to clinical profile</Link>
    {diary && <Link href={`/doctor/reports?patient=${patientId}&type=symptoms`} className="patient-jump" prefetch={false}>Symptom report</Link>}
    <Card className="review-card">
      <div className="clinical-intro"><div><h2 ref={heading} tabIndex={-1}>{patient.name}</h2>
        <p className="muted">{patient.patientId} · Reviewing clinician {clinicianName}</p></div>
        <StatusBadge tone="info">Simulated data · Read-only</StatusBadge>
      </div>
    </Card>
    {!loaded ? <Card><Spinner label="Loading patient review" /></Card> : scenario === "error" ?
      <Card className="review-card"><ErrorState>The review service is unavailable.</ErrorState>
        <Button variant="outline" onClick={() => { changeScenario("sample"); heading.current?.focus(); }}>Retry</Button>
      </Card> : records?.status === "ready" ? records.rows.length ?
        <RecordsReview patientId={patientId} records={records.rows} /> :
        <Card><EmptyState title="No medical records">This patient has no documents in the fictional record.</EmptyState></Card>
      : diary?.status === "ready" && (diary.rows.length ? <SymptomsReview patientId={patientId} entries={diary.rows} /> :
        <Card><EmptyState title="No symptom observations">This patient has no observations in the fictional diary.</EmptyState></Card>)}
    <details className="clinical-demo"><summary>Review demo options</summary>
      <Select label="Review scenario" value={scenario} onChange={event => changeScenario(event.target.value)}>
        <option value="sample">Fictional review data</option><option value="error">Simulated service failure</option>
      </Select>
    </details>
  </div>;
}
