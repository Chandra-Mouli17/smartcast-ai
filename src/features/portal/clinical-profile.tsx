"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import type { ReactNode } from "react";
import { Card, StatusBadge } from "@/components/ui/primitives";
import { historyKinds, historyLabels, historyStatuses, latestVital, vitalKinds, vitalLabels } from "@/services/medical-profile";
import type { ClinicalPatientProfile } from "@/types/clinical-patient";
import type { Vector3 } from "@/types/telemetry";
import { useDemo } from "@/features/auth/session";
import { useClinicalDashboard } from "./clinical-workspace";
import { AlertPreview } from "./dashboard";
import { ClinicalTime, DeviceStatus, missing, UnresolvedSummary } from "./patient-display";
import "./clinical-patients.css";

const sections = [
  ["overview", "Overview"], ["medical-information", "Medical information"], ["cast-treatment", "Cast & treatment"],
  ["device-monitoring", "Monitoring"], ["records-symptoms", "Records & symptoms"], ["clinical-timeline", "Clinical timeline"],
] as const;
const calendarDate = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "UTC" });

function DateOnly({ value }: { value: string | undefined }) {
  return value ? <time dateTime={value}>{calendarDate.format(new Date(value))}</time> : missing;
}

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return <div><dt>{label}</dt><dd>{children ?? missing}</dd></div>;
}

function Section({ id, children }: { id: typeof sections[number][0] | "patient-alerts"; children: ReactNode }) {
  const title = sections.find(section => section[0] === id)?.[1] ?? "Patient-specific alerts";
  return <section id={id} aria-labelledby={id + "-heading"} tabIndex={-1} className="card clinical-section patient-section">
    <h3 id={id + "-heading"}>{title}</h3>
    {children}
  </section>;
}

function FollowUp({ patient }: Pick<ClinicalPatientProfile, "patient">) {
  const next = patient.nextFollowUp;
  return next ? <><strong>{next.type}</strong><span>{next.status} · <ClinicalTime value={next.startsAt} /></span></> : "None scheduled";
}

function Overview({ profile }: { profile: ClinicalPatientProfile }) {
  const { patient, medical, device, treatment, activity } = profile;
  const allergies = medical?.history.allergies;
  return <Section id="overview">
    <div className="patient-overview">
      <div><h4>Medical information</h4>
        <p>Allergies · {allergies ? allergies.records.length ? allergies.records.map(record => record.name).join(", ")
          : historyStatuses[allergies.status] : "Unavailable"}</p></div>
      <div><h4>Current cast and treatment</h4><p>{treatment?.castType ?? missing}</p></div>
      <div><h4>Device connectivity</h4><DeviceStatus status={patient.device} /></div>
      <div><h4>Latest sensor readings</h4>{device?.latest ? <>
        <p className="muted">{device.previous ? "Previous simulated sample" : "Latest available simulated sample"} · <ClinicalTime value={device.latest.recordedAt} /></p>
        <p>Temperature · {measurement(device.latest.environment.temperatureCelsius, "°C")}</p>
        <p>Humidity · {measurement(device.latest.environment.relativeHumidityPercent, "% RH")}</p>
        <a className="patient-jump" href="#device-monitoring">View device readings</a>
      </> : <p>No readings available.</p>}</div>
      <div><h4>Unresolved alerts</h4><UnresolvedSummary alerts={patient.unresolved} />
        {patient.unresolved.length > 0 && <a className="patient-jump" href="#patient-alerts">Review patient alerts</a>}</div>
      <div><h4>Next follow-up</h4><p className="patient-value"><FollowUp patient={patient} /></p></div>
    </div>
    <div><h4>Recent clinical activity</h4>
      {activity.length === 0 ? <p className="muted">No recent activity recorded.</p> :
        <ul className="clinical-list">{activity.slice(0, 3).map(item => <li key={item.id}>
          <strong>{item.description}</strong><p className="muted">{item.source} · <ClinicalTime value={item.at} /></p>
        </li>)}</ul>}
    </div>
  </Section>;
}

function MedicalInformation({ medical }: Pick<ClinicalPatientProfile, "medical">) {
  return <Section id="medical-information">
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
              <span className="muted">{record.source} · <ClinicalTime value={record.takenAt} /></span>
              {record.notes && <span>{record.notes}</span>}
            </div> : missing}</Detail>;
          })}
        </dl>
      </div>
    </> : <p>Medical information is unavailable.</p>}
  </Section>;
}

function CastTreatment({ treatment, patient }: Pick<ClinicalPatientProfile, "treatment" | "patient">) {
  const location = [treatment?.side, treatment?.bodyPart].filter(Boolean).join(" ");
  return <Section id="cast-treatment">
    <dl className="patient-fields">
      <Detail label="Injury or treatment">{treatment?.injury}</Detail>
      <Detail label="Cast type">{treatment?.castType}</Detail>
      <Detail label="Cast location">{location || missing}</Detail>
      <Detail label="Application date"><DateOnly value={treatment?.castDate} /></Detail>
      <Detail label="Treating clinician">{treatment?.doctor}</Detail>
      <Detail label="Clinic">{treatment?.clinic}</Detail>
      <Detail label="Treatment status">{missing}</Detail>
      <Detail label="Treatment instructions">{missing}</Detail>
      <Detail label="Recorded treatment notes">{treatment?.notes}</Detail>
      <Detail label="Follow-up date in treatment record"><DateOnly value={treatment?.followUp} /></Detail>
      <Detail label="Next scheduled follow-up"><div className="patient-value"><FollowUp patient={patient} /></div></Detail>
    </dl>
  </Section>;
}

function measurement(value: number | null | undefined, unit: string) {
  return value == null ? missing : `${value} ${unit}`;
}

function vector(value: Vector3 | null | undefined, unit: string) {
  return value ? `X ${value.x}, Y ${value.y}, Z ${value.z} ${unit}` : missing;
}

function Monitoring({ device, patient }: Pick<ClinicalPatientProfile, "device" | "patient">) {
  const sample = device?.latest;
  return <Section id="device-monitoring">
    <p className="muted">Simulated device status and telemetry. FSR counts are uncalibrated. BME280 pressure measures the surrounding air.</p>
    {device ? <dl className="patient-fields">
      <Detail label="Device identifier">{device.id}</Detail>
      <Detail label="Connection status"><DeviceStatus status={patient.device} /></Detail>
      <Detail label="Last received"><ClinicalTime value={sample?.connectivity.lastSeenAt} /></Detail>
    </dl> : <p>Device information is unavailable.</p>}
    <div><h4>{device?.previous ? "Previous simulated readings" : "Latest available simulated readings"}</h4>
      {sample ? <>
        <p className="muted"><ClinicalTime value={sample.recordedAt} /></p>
        <dl className="patient-fields">
          <Detail label="Battery charge">{measurement(sample.battery.chargePercent, "%")}</Detail>
          <Detail label="BME280 temperature">{measurement(sample.environment.temperatureCelsius, "°C")}</Detail>
          <Detail label="BME280 relative humidity">{measurement(sample.environment.relativeHumidityPercent, "% RH")}</Detail>
          <Detail label="BME280 environmental pressure">{measurement(sample.environment.atmosphericPressureHpa, "hPa")}</Detail>
          <Detail label="FSR raw ADC">{measurement(sample.fsr[0]?.rawAdc, "ADC counts")}</Detail>
          <Detail label="MPU6050 acceleration">{vector(sample.motion.accelerationMetersPerSecondSquared, "m/s²")}</Detail>
          <Detail label="MPU6050 angular velocity">{vector(sample.motion.angularVelocityRadiansPerSecond, "rad/s")}</Detail>
        </dl>
      </> : <p className="muted">No readings available for this patient.</p>}
    </div>
  </Section>;
}

function PatientAlerts({ profile }: { profile: ClinicalPatientProfile }) {
  const actorId = useDemo().access?.actor.id;
  const alerts = profile.alerts.filter(alert => !alert.resolved);
  return <Section id="patient-alerts">
    {alerts.length ? <ul className="clinical-list">{alerts.map(alert => {
      const delivery = alert.recipients.find(recipient => recipient.accountId === actorId)?.delivery.at(-1)?.status;
      return <li key={alert.id}>
        <AlertPreview alert={alert} patientName={profile.patient.name} headingLevel={4} />
        <dl className="patient-fields patient-alert-details">
          <Detail label="Resolution">Unresolved</Detail>
          <Detail label="Notification preview">{alert.read ? "Read" : "Unread"}</Detail>
          <Detail label="Delivery">{delivery ?? "No delivery recorded"}</Detail>
          <Detail label="Escalation">{alert.escalations.length ? `${alert.escalations.length} recorded` : "None recorded"}</Detail>
        </dl>
      </li>;
    })}</ul> : <p className="muted">No unresolved alerts for this patient.</p>}
  </Section>;
}

export function ClinicalProfile({ patientId }: { patientId: string }) {
  const { service } = useClinicalDashboard();
  const profile = service.patientProfile(patientId);
  const back = <Link href="/doctor/patients" className="portal-back"><ArrowLeft size={18} aria-hidden="true" />Back to patient directory</Link>;
  if (!profile) return <Card className="portal-card">
    {back}<h2>Patient profile unavailable</h2><p>An active care relationship is required to open a clinical patient profile.</p>
  </Card>;
  const { patient } = profile;
  return <div className="clinical-patients">
    {back}
    <div className="card patient-identity">
      <div className="clinical-intro">
        <div><h2>{patient.name}</h2><p className="muted">{patient.patientId}</p></div>
        <StatusBadge tone="info">Simulated data · Read-only</StatusBadge>
      </div>
      <dl className="patient-fields">
        <Detail label="Age">{patient.age === null ? missing : `${patient.age} years`}</Detail>
        <Detail label="Blood group">{profile.bloodGroup || missing}</Detail>
        <Detail label="Care relationship">{profile.relationship}</Detail>
        <Detail label="Device connectivity"><DeviceStatus status={patient.device} /></Detail>
        <Detail label="Unresolved alerts"><UnresolvedSummary alerts={patient.unresolved} /></Detail>
      </dl>
    </div>
    <nav aria-label="Patient profile sections" className="patient-section-nav">
      {sections.map(([id, label]) => <a className="btn outline" key={id} href={`#${id}`}>{label}</a>)}
    </nav>
    <Overview profile={profile} />
    <MedicalInformation medical={profile.medical} />
    <CastTreatment treatment={profile.treatment} patient={patient} />
    <Monitoring device={profile.device} patient={patient} />
    <PatientAlerts profile={profile} />
    <div className="clinical-columns">
      <Section id="records-symptoms"><p className="muted">Future-phase preview. Clinical review of records and symptoms is planned.</p></Section>
      <Section id="clinical-timeline"><p className="muted">Future-phase preview. The full clinical timeline is planned.</p></Section>
    </div>
  </div>;
}
