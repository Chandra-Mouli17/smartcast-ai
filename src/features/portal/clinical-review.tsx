"use client";

import { diagnosticsEnabled } from "@/lib/diagnostics";
import { Text, useCopy } from "@/components/ui/language-provider";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Button, Card, EmptyState, ErrorState, Select, Spinner, StatusBadge } from "@/components/ui/primitives";
import { patientProfilePath, type ReviewSection } from "@/constants/clinical-routes";
import { clinicianName, useClinicalDashboard } from "./clinical-workspace";
import { RecordsReview } from "./records-review";
import { SymptomsReview } from "./symptoms-review";

export function ClinicalReview({ patientId, section }: { patientId: string; section: ReviewSection }) {
  const copy = useCopy();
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
    <ErrorState><Text id="portalUI.patient_review_unavailable_an_authorized_care_relationship_is_required" /></ErrorState>
    <Link className="portal-back" href="/doctor/patients"><Text id="common.back_to_patient_directory" /></Link>
  </Card>;

  function changeScenario(next: string) {
    setLoaded(false);
    setScenario(next);
  }

  return <div className="clinical-review">
    <Link href={patientProfilePath(patientId)} className="portal-back" prefetch={false}><Text id="common.back_to_clinical_profile" /></Link>
    {diary && <Link href={`/doctor/reports?patient=${patientId}&type=symptoms`} className="patient-jump" prefetch={false}><Text id="alerts.symptom_report" /></Link>}
    <Card className="review-card">
      <div className="clinical-intro"><div><h2 ref={heading} tabIndex={-1}>{patient.name}</h2>
        <p className="muted">{patient.patientId} · <Text id="alertUI.reviewing_clinician" /> {clinicianName}</p></div>
        <StatusBadge tone="info"><Text id="recordsUI.simulated_data_read_only" /></StatusBadge>
      </div>
    </Card>
    {!loaded ? <Card><Spinner label={copy("Loading patient review")} /></Card> : scenario === "error" ?
      <Card className="review-card"><ErrorState><Text id="portalUI.the_review_service_is_unavailable" /></ErrorState>
        <Button variant="outline" onClick={() => { changeScenario("sample"); heading.current?.focus(); }}><Text id="common.retry" /></Button>
      </Card> : records?.status === "ready" ? records.rows.length ?
        <RecordsReview patientId={patientId} records={records.rows} /> :
        <Card><EmptyState title={copy("No medical records")}><Text id="medicalRecords.this_patient_has_no_documents_in_the_fictional_record" /></EmptyState></Card>
      : diary?.status === "ready" && (diary.rows.length ? <SymptomsReview patientId={patientId} entries={diary.rows} /> :
        <Card><EmptyState title={copy("No symptom observations")}><Text id="symptomDiary.this_patient_has_no_observations_in_the_fictional_diary" /></EmptyState></Card>)}
    {diagnosticsEnabled && <details className="clinical-demo"><summary><Text id="portalUI.review_demo_options" /></summary>
      <Select label={copy("Review scenario")} value={scenario} onChange={event => changeScenario(event.target.value)}>
        <option value="sample"><Text id="portalUI.fictional_review_data" /></option><option value="error"><Text id="recordsUI.simulated_service_failure" /></option>
      </Select>
    </details>}
  </div>;
}
