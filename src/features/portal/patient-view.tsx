"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import type { ReactNode } from "react";
import { Card, StatusBadge } from "@/components/ui/primitives";
import { patientProfilePath } from "@/constants/clinical-routes";
import { historyKinds, historyLabels, historyStatuses, latestVital, vitalKinds, vitalLabels } from "@/services/medical-profile";
import type { AuthorizedPatientView } from "@/types/clinical-patient";
import { clinicianDisplayName } from "./care-history";
import { AppointmentInfo } from "./appointment-display";
import { useClinicalDashboard } from "./clinical-workspace";
import { PatientBattery, PatientDeviceStatus, PatientDiary, PatientMonitoring, PatientRecords } from "./patient-view-details";
import { ClinicalTime, missing, PatientDate as DateOnly, PatientDetail as Detail } from "./patient-display";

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
      <div className="patient-section" id="manual-vitals" tabIndex={-1}><h4>Manually recorded vital signs</h4>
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
    </dl>
    <div className="clinical-section patient-section" id="follow-up-information" tabIndex={-1}>
      <h4>Follow-up information</h4>
      <dl className="patient-fields">
        <Detail label="Follow-up date in treatment record"><DateOnly value={treatment?.followUp} /></Detail>
        <Detail label="Next scheduled follow-up"><div className="patient-value">
          <strong>{nextFollowUp?.type ?? "None scheduled"}</strong>
          {nextFollowUp && <span>{nextFollowUp.status} · <ClinicalTime value={nextFollowUp.startsAt} /></span>}
        </div></Detail>
      </dl>
    </div>
  </Section>;
}

export function PatientView() {
  const requested = useSearchParams().getAll("patient");
  const { service } = useClinicalDashboard();
  const view = requested.length === 1 ? service.patientView(requested[0] ?? "") : null;
  if (!view) return <Card className="portal-card">
    <ShieldCheck className="portal-icon" aria-hidden="true" />
    <h2>Access denied</h2><p>An active care relationship is required for this Patient View.</p>
    <Link className="btn outline" href="/doctor/dashboard">Return to clinical home</Link>
  </Card>;
  const reviewer = clinicianDisplayName(view.reviewerId);
  return <div className="clinical-patients read-only-patient">
    <div className="patient-view-banner">
      <ShieldCheck size={20} aria-hidden="true" /><strong>Read-only Patient View</strong>
    </div>
    <Card className="patient-identity">
      <div className="clinical-intro">
        <div><h2>{view.name}</h2><p className="muted">{view.patientId}</p></div>
        <div className="patient-badges"><StatusBadge tone="info">Read-only</StatusBadge><StatusBadge>Simulated data</StatusBadge></div>
      </div>
      <p>Reviewing clinician {reviewer ? <>{reviewer} (<span>{view.reviewerId}</span>)</> : <span>{view.reviewerId}</span>}</p>
      <p className="muted">Fictional patient-facing baseline. Clinical work saved in this doctor session stays in the clinical workspace.</p>
      <div className="patient-links">
        <Link className="portal-back" href={patientProfilePath(view.patientId) + "#patient-overview"} prefetch={false}><ArrowLeft size={18} aria-hidden="true" />Back to patient overview</Link>
        <Link className="portal-back" href="/doctor/dashboard" title="Exit Patient View">Back to clinical home</Link>
      </div>
    </Card>
    <nav aria-label="Patient View sections" className="patient-section-nav">
      {([["patient-home", "Home"], ["patient-monitoring", "Monitoring"], ["patient-battery", "Battery"],
        ["patient-wallet", "Smart Wallet"], ["patient-details", "Profile"]] as const).map(([id, title]) =>
        <a key={id} className="btn outline" href={`#${id}`}>{title}</a>)}
    </nav>
    <Section id="patient-home" title="Patient Home">
      <PatientDeviceStatus device={view.device} />
      <dl className="patient-fields">
        <Detail label="Cast type">{view.treatment?.castType}</Detail>
        <Detail label="Next scheduled follow-up">{view.nextFollowUp ? <ClinicalTime value={view.nextFollowUp.startsAt} /> : "None scheduled"}</Detail>
      </dl>
    </Section>
    <Section id="patient-monitoring" title="Monitoring"><PatientMonitoring device={view.device} /></Section>
    <Section id="patient-battery" title="Battery"><PatientBattery device={view.device} /></Section>
    <Section id="patient-wallet" title="Smart Wallet">
      <nav aria-label="Smart Wallet sections" className="patient-section-nav">
        <a className="btn outline" href="#patient-details">Patient details</a>
        <a className="btn outline" href="#medical-information">Medical information</a>
        <a className="btn outline" href="#manual-vitals">Vital signs</a>
        <a className="btn outline" href="#cast-treatment">Cast &amp; treatment</a>
        <a className="btn outline" href="#patient-records">Medical records</a>
        <a className="btn outline" href="#patient-symptoms">Symptom diary</a>
        <a className="btn outline" href="#follow-up-information">Follow-up information</a>
        <a className="btn outline" href="#patient-appointments">Appointments</a>
      </nav>
    </Section>
    <MedicalInformation medical={view.medical} />
    <CastTreatment treatment={view.treatment} nextFollowUp={view.nextFollowUp} />
    <Section id="patient-appointments" title="Appointments & follow-ups">
      {view.appointments.length ? view.appointments.map(row => <details key={row.id} className="clinical-disclosure">
        <summary>{row.type} · {row.status} · <ClinicalTime value={row.startsAt} /></summary>
        <AppointmentInfo row={row} />
      </details>) : <p>No appointments in the shared baseline.</p>}
    </Section>
    <Section id="patient-records" title="Medical records"><PatientRecords records={view.records} /></Section>
    <Section id="patient-symptoms" title="Symptom diary"><PatientDiary symptoms={view.symptoms} /></Section>
    <Section id="patient-details" title="Patient Profile">
      <dl className="patient-fields">
        <Detail label="Patient name">{view.name}</Detail>
        <Detail label="Patient reference">{view.patientId}</Detail>
        <Detail label="Age">{view.age === null ? missing : `${view.age} years`}</Detail>
        <Detail label="Date of birth"><DateOnly value={view.medical?.personal.birthDate} /></Detail>
        <Detail label="Gender">{view.medical?.personal.gender || missing}</Detail>
        <Detail label="Blood group">{view.medical?.personal.bloodGroup || missing}</Detail>
      </dl>
    </Section>
  </div>;
}
