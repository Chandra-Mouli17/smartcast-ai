"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Button, Card, ErrorState, Select, Spinner, StatusBadge } from "@/components/ui/primitives";
import { patientProfilePath, type CareSection } from "@/constants/clinical-routes";
import { clinicianName, useClinicalDashboard } from "./clinical-workspace";
import { ClinicalNotes } from "./clinical-notes";
import { TreatmentManagement } from "./treatment-management";

export function CareWorkspace({ patientId, section }: { patientId: string; section: CareSection }) {
  const { service } = useClinicalDashboard();
  const [scenario, setScenario] = useState("sample");
  const [loaded, setLoaded] = useState(false);
  const title = useRef<HTMLHeadingElement>(null);
  const overview = service.patientProfile(patientId);
  const permission = section === "clinical-notes" ? "notes.read" : "treatment.read";
  useEffect(() => {
    const timer = setTimeout(() => setLoaded(true), 280);
    return () => clearTimeout(timer);
  }, [scenario]);

  if (!overview || !service.care.can(patientId, permission)) return <Card className="portal-card">
    <ErrorState>Clinical workspace unavailable. An authorized care relationship is required.</ErrorState>
    <Link className="portal-back" href="/doctor/patients">Back to patient directory</Link>
  </Card>;
  function change(next: string) { setLoaded(false); setScenario(next); }
  return <div className="clinical-review care-workspace">
    <Link href={patientProfilePath(patientId)} className="portal-back" prefetch={false}>Back to clinical profile</Link>
    <Link className="patient-jump" href={`/doctor/reports?patient=${patientId}&type=${section === "treatment" ? "treatment" : "recovery"}`} prefetch={false}>Generate report</Link>
    <Card className="review-card">
      <div className="clinical-intro"><div><h2 ref={title} tabIndex={-1}>{overview.patient.name}</h2>
        <p className="muted">{patientId} · Reviewing clinician {clinicianName}</p></div>
        <StatusBadge tone="info">Simulated data · Session only</StatusBadge>
      </div>
    </Card>
    {!loaded ? <Card><Spinner label="Loading clinical workspace" /></Card> : scenario === "error" ?
      <Card className="review-card"><ErrorState>The clinical workspace is temporarily unavailable.</ErrorState>
        <Button variant="outline" onClick={() => { change("sample"); title.current?.focus(); }}>Retry</Button>
      </Card> : section === "clinical-notes" ? <ClinicalNotes patientId={patientId} /> : <TreatmentManagement patientId={patientId} />}
    <details className="clinical-demo"><summary>Clinical workspace demo options</summary>
      <Select label="Workspace scenario" value={scenario} onChange={event => change(event.target.value)}>
        <option value="sample">Session data</option><option value="error">Simulated service failure</option>
      </Select>
    </details>
  </div>;
}
