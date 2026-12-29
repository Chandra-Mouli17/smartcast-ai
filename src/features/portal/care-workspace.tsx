"use client";

import { diagnosticsEnabled } from "@/lib/diagnostics";
import { Text, useCopy } from "@/components/ui/language-provider";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Button, Card, ErrorState, Select, Spinner, StatusBadge } from "@/components/ui/primitives";
import { patientProfilePath, type CareSection } from "@/constants/clinical-routes";
import { clinicianName, useClinicalDashboard } from "./clinical-workspace";
import { ClinicalNotes } from "./clinical-notes";
import { TreatmentManagement } from "./treatment-management";

export function CareWorkspace({ patientId, section }: { patientId: string; section: CareSection }) {
  const copy = useCopy();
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
    <ErrorState><Text id="clinicalUI.clinical_workspace_unavailable_an_authorized_care_relationship_is_required" /></ErrorState>
    <Link className="portal-back" href="/doctor/patients"><Text id="common.back_to_patient_directory" /></Link>
  </Card>;
  function change(next: string) { setLoaded(false); setScenario(next); }
  return <div className="clinical-review care-workspace">
    <Link href={patientProfilePath(patientId)} className="portal-back" prefetch={false}><Text id="common.back_to_clinical_profile" /></Link>
    <Link className="patient-jump" href={`/doctor/reports?patient=${patientId}&type=${section === "treatment" ? "treatment" : "recovery"}`} prefetch={false}><Text id="reports.generate_report" /></Link>
    <Card className="review-card">
      <div className="clinical-intro"><div><h2 ref={title} tabIndex={-1}>{overview.patient.name}</h2>
        <p className="muted">{patientId} · <Text id="alertUI.reviewing_clinician" /> {clinicianName}</p></div>
        <StatusBadge tone="info"><Text id="recordsUI.simulated_data_session_only" /></StatusBadge>
      </div>
    </Card>
    {!loaded ? <Card><Spinner label={copy("Loading clinical workspace")} /></Card> : scenario === "error" ?
      <Card className="review-card"><ErrorState><Text id="clinicalUI.the_clinical_workspace_is_temporarily_unavailable" /></ErrorState>
        <Button variant="outline" onClick={() => { change("sample"); title.current?.focus(); }}><Text id="common.retry" /></Button>
      </Card> : section === "clinical-notes" ? <ClinicalNotes patientId={patientId} /> : <TreatmentManagement patientId={patientId} />}
    {diagnosticsEnabled && <details className="clinical-demo"><summary><Text id="clinicalUI.clinical_workspace_demo_options" /></summary>
      <Select label={copy("Workspace scenario")} value={scenario} onChange={event => change(event.target.value)}>
        <option value="sample"><Text id="common.session_data" /></option><option value="error"><Text id="recordsUI.simulated_service_failure" /></option>
      </Select>
    </details>}
  </div>;
}
