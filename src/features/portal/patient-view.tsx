"use client";

import { Text, useCopy, Label } from "@/components/ui/language-provider";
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
  const copy = useCopy();
  return <Section id="medical-information" title={copy("Medical information")}>
    {medical ? <>
      <div className="patient-fields">
        {historyKinds.map(kind => {
          const section = medical.history[kind];
          return <div key={kind}><h4>{copy(historyLabels[kind])}</h4>
            {section.records.length === 0 ? <p className="muted">{copy(historyStatuses[section.status])}</p> :
              <ul className="clinical-list">{section.records.map(record => <li key={record.id}>
                <strong>{record.name}</strong>
                {record.kind === "allergies" && record.reaction && <p><Text id="medicalHistory.reaction" /> · {record.reaction}</p>}
                {record.kind === "surgeries" && record.when && <p>{record.when}</p>}
                {record.notes && <p>{record.notes}</p>}
                <p className="muted"><Label source={record.source} /></p>
              </li>)}</ul>}
          </div>;
        })}
      </div>
      <div><h4><Text id="medicalHistory.emergency_contact" /></h4>
        <dl className="patient-fields">
          <Detail label={copy("Name")}>{medical.emergency.name || copy(missing)}</Detail>
          <Detail label={copy("Relationship")}>{medical.emergency.relationship || copy(missing)}</Detail>
          <Detail label={copy("Phone")}>{medical.emergency.phone || copy(missing)}</Detail>
        </dl>
      </div>
      <div className="patient-section" id="manual-vitals" tabIndex={-1}><h4><Text id="medicalHistory.manually_recorded_vital_signs" /></h4>
        <dl className="patient-fields">
          {vitalKinds.map(kind => {
            const record = latestVital(medical.vitals, kind);
            return <Detail key={kind} label={vitalLabels[kind].label}>{record ? <div className="patient-value">
              <strong>{record.kind === "bloodPressure" ? `${record.value}/${record.diastolic}` : record.value} {vitalLabels[kind].unit}</strong>
              <span className="muted"><Label source={record.source} /> · <ClinicalTime value={record.takenAt} precise /></span>
              {record.notes && <span>{record.notes}</span>}
            </div> : missing}</Detail>;
          })}
        </dl>
      </div>
    </> : <p><Text id="recordsUI.medical_information_is_unavailable" /></p>}
  </Section>;
}

function CastTreatment({ treatment, nextFollowUp }: Pick<AuthorizedPatientView, "treatment" | "nextFollowUp">) {
  const copy = useCopy();
  const location = [treatment?.side, treatment?.bodyPart].filter(Boolean).join(" ");
  return <Section id="cast-treatment" title={copy("Cast & treatment")}>
    <dl className="patient-fields">
      <Detail label={copy("Injury or treatment")}>{treatment?.injury}</Detail>
      <Detail label={copy("Fracture type")}>{treatment?.fractureType}</Detail>
      <Detail label={copy("Cast type")}>{treatment?.castType}</Detail>
      <Detail label={copy("Cast location")}>{location || copy(missing)}</Detail>
      <Detail label={copy("Injury date")}><DateOnly value={treatment?.injuryDate} /></Detail>
      <Detail label={copy("Application date")}><DateOnly value={treatment?.castDate} /></Detail>
      <Detail label={copy("Cast removal date")}><DateOnly value={treatment?.removal} /></Detail>
      <Detail label={copy("Treating clinician")}>{treatment?.doctor}</Detail>
      <Detail label={copy("Clinic")}>{treatment?.clinic}</Detail>
      <Detail label={copy("Treatment status")}>{copy(missing)}</Detail>
      <Detail label={copy("Treatment instructions")}>{copy(missing)}</Detail>
      <Detail label={copy("Recorded treatment notes")}>{treatment?.notes}</Detail>
    </dl>
    <div className="clinical-section patient-section" id="follow-up-information" tabIndex={-1}>
      <h4><Text id="medicalHistory.follow_up_information" /></h4>
      <dl className="patient-fields">
        <Detail label={copy("Follow-up date in treatment record")}><DateOnly value={treatment?.followUp} /></Detail>
        <Detail label={copy("Next scheduled follow-up")}><div className="patient-value">
          <strong>{nextFollowUp?.type ?? "None scheduled"}</strong>
          {nextFollowUp && <span><Label source={nextFollowUp.status} /> · <ClinicalTime value={nextFollowUp.startsAt} /></span>}
        </div></Detail>
      </dl>
    </div>
  </Section>;
}

export function PatientView() {
  const copy = useCopy();
  const requested = useSearchParams().getAll("patient");
  const { service } = useClinicalDashboard();
  const view = requested.length === 1 ? service.patientView(requested[0] ?? "") : null;
  if (!view) return <Card className="portal-card">
    <ShieldCheck className="portal-icon" aria-hidden="true" />
    <h2><Text id="authentication.access_denied" /></h2><p><Text id="recordsUI.an_active_care_relationship_is_required_for_this_patient_view" /></p>
    <Link className="btn outline" href="/doctor/dashboard"><Text id="recordsUI.return_to_clinical_home" /></Link>
  </Card>;
  const reviewer = clinicianDisplayName(view.reviewerId);
  return <div className="clinical-patients read-only-patient">
    <div className="patient-view-banner">
      <ShieldCheck size={20} aria-hidden="true" /><strong><Text id="recordsUI.read_only_patient_view" /></strong>
    </div>
    <Card className="patient-identity">
      <div className="clinical-intro">
        <div><h2>{view.name}</h2><p className="muted">{view.patientId}</p></div>
        <div className="patient-badges"><StatusBadge tone="info"><Text id="recordsUI.read_only" /></StatusBadge><StatusBadge><Text id="common.simulated_data" /></StatusBadge></div>
      </div>
      <p><Text id="alertUI.reviewing_clinician" /> {reviewer ? <>{reviewer} (<span>{view.reviewerId}</span>)</> : <span>{view.reviewerId}</span>}</p>
      <p className="muted"><Text id="portalUI.fictional_patient_facing_baseline_clinical_work_saved_in_this_doctor_session_stays_in_the_clinic" /></p>
      <div className="patient-links">
        <Link className="portal-back" href={patientProfilePath(view.patientId) + "#patient-overview"} prefetch={false}><ArrowLeft size={18} aria-hidden="true" /><Text id="recordsUI.back_to_patient_overview" /></Link>
        <Link className="portal-back" href="/doctor/dashboard" title={copy("Exit Patient View")}><Text id="recordsUI.back_to_clinical_home" /></Link>
      </div>
    </Card>
    <nav aria-label={copy("Patient View sections")} className="patient-section-nav">
      {([["patient-home", "Home"], ["patient-monitoring", "Monitoring"], ["patient-battery", "Battery"],
        ["patient-wallet", "Smart Wallet"], ["patient-details", "Profile"]] as const).map(([id, title]) =>
        <a key={id} className="btn outline" href={`#${id}`}>{copy(title)}</a>)}
    </nav>
    <Section id="patient-home" title={copy("Patient Home")}>
      <PatientDeviceStatus device={view.device} />
      <dl className="patient-fields">
        <Detail label={copy("Cast type")}>{view.treatment?.castType}</Detail>
        <Detail label={copy("Next scheduled follow-up")}>{view.nextFollowUp ? <ClinicalTime value={view.nextFollowUp.startsAt} /> : copy("None scheduled")}</Detail>
      </dl>
    </Section>
    <Section id="patient-monitoring" title={copy("Monitoring")}><PatientMonitoring device={view.device} /></Section>
    <Section id="patient-battery" title={copy("Battery")}><PatientBattery device={view.device} /></Section>
    <Section id="patient-wallet" title={copy("Smart Wallet")}>
      <nav aria-label={copy("Smart Wallet sections")} className="patient-section-nav">
        <a className="btn outline" href="#patient-details"><Text id="wallet.patient_details" /></a>
        <a className="btn outline" href="#medical-information"><Text id="recordsUI.medical_information" /></a>
        <a className="btn outline" href="#manual-vitals"><Text id="wallet.vital_signs" /></a>
        <a className="btn outline" href="#cast-treatment"><Text id="medicalHistory.cast_treatment" /></a>
        <a className="btn outline" href="#patient-records"><Text id="wallet.medical_records" /></a>
        <a className="btn outline" href="#patient-symptoms"><Text id="reports.symptom_diary" /></a>
        <a className="btn outline" href="#follow-up-information"><Text id="medicalHistory.follow_up_information" /></a>
        <a className="btn outline" href="#patient-appointments"><Text id="doctor.appointments" /></a>
      </nav>
    </Section>
    <MedicalInformation medical={view.medical} />
    <CastTreatment treatment={view.treatment} nextFollowUp={view.nextFollowUp} />
    <Section id="patient-appointments" title={copy("Appointments & follow-ups")}>
      {view.appointments.length ? view.appointments.map(row => <details key={row.id} className="clinical-disclosure">
        <summary><Label source={row.type} /> · <Label source={row.status} /> · <ClinicalTime value={row.startsAt} /></summary>
        <AppointmentInfo row={row} />
      </details>) : <p><Text id="portalUI.no_appointments_in_the_shared_baseline" /></p>}
    </Section>
    <Section id="patient-records" title={copy("Medical records")}><PatientRecords records={view.records} /></Section>
    <Section id="patient-symptoms" title={copy("Symptom diary")}><PatientDiary symptoms={view.symptoms} /></Section>
    <Section id="patient-details" title={copy("Patient Profile")}>
      <dl className="patient-fields">
        <Detail label={copy("Patient name")}>{view.name}</Detail>
        <Detail label={copy("Patient reference")}>{view.patientId}</Detail>
        <Detail label={copy("Age")}>{view.age === null ? copy(missing) : copy("{age} years", { age: view.age })}</Detail>
        <Detail label={copy("Date of birth")}><DateOnly value={view.medical?.personal.birthDate} /></Detail>
        <Detail label={copy("Gender")}>{view.medical?.personal.gender || copy(missing)}</Detail>
        <Detail label={copy("Blood group")}>{view.medical?.personal.bloodGroup || copy(missing)}</Detail>
      </dl>
    </Section>
  </div>;
}
