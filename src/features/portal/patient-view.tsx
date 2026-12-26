"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import type { ReactNode } from "react";
import { Card, StatusBadge } from "@/components/ui/primitives";
import { patientProfilePath } from "@/constants/clinical-routes";
import { useDemo } from "@/features/auth/session";
import { historyKinds, historyLabels, historyStatuses, latestVital, vitalKinds, vitalLabels } from "@/services/medical-profile";
import type { AuthorizedPatientView } from "@/types/clinical-patient";
import { useClinicalDashboard } from "./clinical-workspace";
import { ClinicalTime, missing, PatientDate as DateOnly, PatientDetail as Detail } from "./patient-display";
import "./clinical-patients.css";

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return <section id={id} aria-labelledby={id + "-heading"} tabIndex={-1} className="card clinical-section patient-section">
    <h3 id={id + "-heading"}>{title}</h3>
    {children}
  </section>;
}

function MedicalInformation({ medical }: Pick<AuthorizedPatientView, "medical">) {
  return <Section id="medical-information" title="Medical information">
    {medical ? <>
      <div className="patient-fields">
        {historyKinds.map(kind => {
          const section = medical.history[kind];
          return <div key={kind}><h4>{historyLabels[kind]}</h4>
            {section.records.length === 0 ? <p className="muted">{historyStatuses[section.status]}</p> :
              <ul className="clinical-list">{section.records.map(record => <li key={record.id}>
                <strong>{record.name}</strong>
                {record.kind === "allergies" && record.reaction && <p>Reaction · {record.reaction}</p>}
                {record.kind === "surgeries" && record.when && <p>{record.when}</p>}
                {record.notes && <p>{record.notes}</p>}
                <p className="muted">{record.source}</p>
              </li>)}</ul>}
          </div>;
        })}
      </div>
      <div><h4>Emergency contact</h4>
        <dl className="patient-fields">
          <Detail label="Name">{medical.emergency.name || missing}</Detail>
          <Detail label="Relationship">{medical.emergency.relationship || missing}</Detail>
          <Detail label="Phone">{medical.emergency.phone || missing}</Detail>
        </dl>
      </div>
      <div><h4>Manually recorded vital signs</h4>
        <dl className="patient-fields">
          {vitalKinds.map(kind => {
            const record = latestVital(medical.vitals, kind);
            return <Detail key={kind} label={vitalLabels[kind].label}>{record ? <div className="patient-value">
              <strong>{record.kind === "bloodPressure" ? `${record.value}/${record.diastolic}` : record.value} {vitalLabels[kind].unit}</strong>
              <span className="muted">{record.source} · <ClinicalTime value={record.takenAt} precise /></span>
              {record.notes && <span>{record.notes}</span>}
            </div> : missing}</Detail>;
          })}
        </dl>
      </div>
    </> : <p>Medical information is unavailable.</p>}
  </Section>;
}

function CastTreatment({ treatment, nextFollowUp }: Pick<AuthorizedPatientView, "treatment" | "nextFollowUp">) {
  const location = [treatment?.side, treatment?.bodyPart].filter(Boolean).join(" ");
  return <Section id="cast-treatment" title="Cast & treatment">
    <dl className="patient-fields">
      <Detail label="Injury or treatment">{treatment?.injury}</Detail>
      <Detail label="Fracture type">{treatment?.fractureType}</Detail>
      <Detail label="Cast type">{treatment?.castType}</Detail>
      <Detail label="Cast location">{location || missing}</Detail>
      <Detail label="Injury date"><DateOnly value={treatment?.injuryDate} /></Detail>
      <Detail label="Application date"><DateOnly value={treatment?.castDate} /></Detail>
      <Detail label="Cast removal date"><DateOnly value={treatment?.removal} /></Detail>
      <Detail label="Treating clinician">{treatment?.doctor}</Detail>
      <Detail label="Clinic">{treatment?.clinic}</Detail>
      <Detail label="Treatment status">{missing}</Detail>
      <Detail label="Treatment instructions">{missing}</Detail>
      <Detail label="Recorded treatment notes">{treatment?.notes}</Detail>
      <Detail label="Follow-up date in treatment record"><DateOnly value={treatment?.followUp} /></Detail>
      <Detail label="Next scheduled follow-up"><div className="patient-value">
        <strong>{nextFollowUp?.type ?? "None scheduled"}</strong>
        {nextFollowUp && <span>{nextFollowUp.status} · <ClinicalTime value={nextFollowUp.startsAt} /></span>}
      </div></Detail>
    </dl>
  </Section>;
}

export function PatientView() {
  const requested = useSearchParams().getAll("patient");
  const { access } = useDemo();
  const { service } = useClinicalDashboard();
  const view = requested.length === 1 ? service.patientView(requested[0] ?? "") : null;
  if (!view) return <Card className="portal-card">
    <ShieldCheck className="portal-icon" aria-hidden="true" />
    <h2>Access denied</h2><p>An active care relationship is required for this Patient View.</p>
    <Link className="btn outline" href="/doctor/dashboard">Return to clinical home</Link>
  </Card>;
  return <div className="clinical-patients">
    <div className="patient-links">
      <Link className="portal-back" href={patientProfilePath(view.patientId) + "#patient-overview"} prefetch={false}><ArrowLeft size={18} aria-hidden="true" />Back to patient overview</Link>
      <Link className="portal-back" href="/doctor/dashboard">Back to clinical home</Link>
    </div>
    <Card className="patient-identity">
      <div className="clinical-intro">
        <div><h2>{view.name}</h2><p className="muted">{view.patientId}</p></div>
        <div className="patient-badges"><StatusBadge tone="info">Read-only</StatusBadge><StatusBadge>Simulated data</StatusBadge></div>
      </div>
      <dl className="patient-fields">
        <Detail label="Signed-in clinician">{access?.actor.id}</Detail>
        <Detail label="Age">{view.age === null ? missing : `${view.age} years`}</Detail>
        <Detail label="Date of birth"><DateOnly value={view.medical?.personal.birthDate} /></Detail>
        <Detail label="Gender">{view.medical?.personal.gender || missing}</Detail>
        <Detail label="Blood group">{view.medical?.personal.bloodGroup || missing}</Detail>
      </dl>
    </Card>
    <nav aria-label="Patient information sections" className="patient-section-nav">
      <a className="btn outline" href="#medical-information">Medical information</a>
      <a className="btn outline" href="#cast-treatment">Cast &amp; treatment</a>
    </nav>
    <MedicalInformation medical={view.medical} />
    <CastTreatment treatment={view.treatment} nextFollowUp={view.nextFollowUp} />
  </div>;
}
