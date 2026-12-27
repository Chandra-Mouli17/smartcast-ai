"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import { Card, StatusBadge } from "@/components/ui/primitives";
import { alertPath, patientAnalyticsPath, patientCarePath, patientReviewPath, patientTimelinePath, patientViewPath } from "@/constants/clinical-routes";
import { useDemo } from "@/features/auth/session";
import type { ClinicalPatientProfile } from "@/types/clinical-patient";
import { useClinicalDashboard } from "./clinical-workspace";
import { AlertPreview } from "./dashboard";
import { ClinicalTime, DeviceStatus, FreshnessStatus, measurement, missing, PatientDate, PatientDetail as Detail, UnresolvedSummary, vector } from "./patient-display";

function Disclosure({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return <details id={id} className="card clinical-disclosure">
    <summary>{title}</summary>
    <div className="clinical-section">{children}</div>
  </details>;
}

function Monitoring({ device, patient }: Pick<ClinicalPatientProfile, "device" | "patient">) {
  const sample = device?.latest;
  return <Disclosure id="device-monitoring" title="View device readings">
    <p className="muted">Simulated device status and telemetry. FSR counts are uncalibrated. BME280 pressure measures the surrounding air.</p>
    {device ? <dl className="patient-fields">
      <Detail label="Device identifier">{device.id}</Detail>
      <Detail label="Connection status"><DeviceStatus status={patient.device} /></Detail>
      <Detail label="Last received"><ClinicalTime value={sample?.connectivity.lastSeenAt} precise /></Detail>
    </dl> : <p>Device information is unavailable.</p>}
    <div><h4>{device?.previous ? "Previous simulated readings" : "Latest available simulated readings"}</h4>
      {sample ? <>
        <p className="muted"><ClinicalTime value={sample.recordedAt} precise /></p>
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
    {device && <Link className="patient-jump" href={patientAnalyticsPath(patient.patientId)} prefetch={false}>Advanced sensor analytics</Link>}
  </Disclosure>;
}

function PatientAlerts({ profile }: { profile: ClinicalPatientProfile }) {
  const actorId = useDemo().access?.actor.id;
  const alerts = profile.alerts.filter(alert => !alert.resolved);
  return <Disclosure id="patient-alerts" title="Patient-specific alerts">
    <Link className="patient-jump" href={`/doctor/alerts?patient=${encodeURIComponent(profile.patient.patientId)}`} prefetch={false}>Patient alert history</Link>
    {alerts.length ? <ul className="clinical-list">{alerts.map(alert => {
      const delivery = alert.recipients.find(recipient => recipient.accountId === actorId)?.delivery.at(-1)?.status;
      return <li key={alert.id}>
        <AlertPreview alert={alert} patientName={profile.patient.name} headingLevel={4} />
        <Link className="patient-jump" href={alertPath(alert.id)} prefetch={false}>View details</Link>
        <dl className="patient-fields patient-alert-details">
          <Detail label="Resolution">Unresolved</Detail>
          <Detail label="Notification preview">{alert.read ? "Read" : "Unread"}</Detail>
          <Detail label="Delivery">{delivery ?? "No delivery recorded"}</Detail>
          <Detail label="Escalation">{alert.escalations.length ? `${alert.escalations.length} recorded` : "None recorded"}</Detail>
        </dl>
      </li>;
    })}</ul> : <p className="muted">No unresolved alerts for this patient.</p>}
  </Disclosure>;
}

export function ClinicalProfile({ patientId }: { patientId: string }) {
  const { service } = useClinicalDashboard();
  const profile = service.patientProfile(patientId);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (window.location.hash === "#patient-overview") heading.current?.focus({ preventScroll: true });
  }, [patientId]);
  const back = <Link href="/doctor/patients" className="portal-back"><ArrowLeft size={18} aria-hidden="true" />Back to patient directory</Link>;
  if (!profile) return <Card className="portal-card">
    {back}<h2>Patient profile unavailable</h2><p>An active care relationship is required to open a clinical patient profile.</p>
  </Card>;
  const { patient, device, treatment, activity } = profile;
  const location = [treatment?.side, treatment?.bodyPart].filter(Boolean).join(" ");
  const followUp = patient.nextFollowUp;
  return <div className="clinical-patients">
    {back}
    <Card className="patient-identity">
      <div className="clinical-intro">
        <div><h2 id="patient-overview" ref={heading} tabIndex={-1}>{patient.name}</h2><p className="muted">{patient.patientId} · {profile.relationship}</p></div>
        <StatusBadge tone="info">Simulated data</StatusBadge>
      </div>
      <dl className="patient-fields overview-fields">
        <Detail label="Age">{patient.age === null ? missing : `${patient.age} years`}</Detail>
        <Detail label="Gender">{profile.gender || missing}</Detail>
        <Detail label="Fracture type">{treatment?.fractureType || missing}</Detail>
        <Detail label="Cast applied date"><PatientDate value={treatment?.castDate} /></Detail>
        <Detail label="Cast location">{location || missing}</Detail>
        <Detail label="Latest sensor update"><ClinicalTime value={device?.latest?.recordedAt} /></Detail>
        <Detail label="Device connectivity"><DeviceStatus status={patient.device} /></Detail>
        <Detail label="Telemetry freshness"><FreshnessStatus freshness={device?.freshness ?? "unavailable"} /></Detail>
        <Detail label="Unresolved alerts"><UnresolvedSummary alerts={patient.unresolved} /></Detail>
        <Detail label="Upcoming follow-up">{followUp ? <div className="patient-value">
          <strong>{followUp.type}</strong><span>{followUp.status} · <ClinicalTime value={followUp.startsAt} /></span>
        </div> : "None scheduled"}</Detail>
      </dl>
      <Link className="btn primary patient-information-link" href={patientViewPath(patient.patientId)} prefetch={false}>View complete patient information</Link>
    </Card>
    <div className="profile-disclosures">
      <Monitoring device={device} patient={patient} />
      <PatientAlerts profile={profile} />
      <Disclosure id="clinical-activity" title="Recent clinical activity">
        {activity.length === 0 ? <p className="muted">No recent activity recorded.</p> :
          <ul className="clinical-list">{activity.slice(0, 3).map(item => <li key={item.id}>
            <strong>{item.description}</strong><p className="muted">{item.source} · <ClinicalTime value={item.at} /></p>
          </li>)}</ul>}
      </Disclosure>
      <Disclosure id="clinical-previews" title="More clinical tools">
        <div className="patient-links">
          <Link className="patient-jump" href={`/doctor/appointments?patient=${patientId}`} prefetch={false}>Appointments &amp; follow-ups</Link>
          <Link className="patient-jump" href={`/doctor/reports?patient=${patientId}`} prefetch={false}>Reports &amp; exports</Link>
        </div>
        <div className="patient-links" id="records-symptoms">
          {service.review.canReviewRecords(patientId) &&
            <Link className="patient-jump" href={patientReviewPath(patientId, "medical-records")} prefetch={false}>Medical records</Link>}
          {service.review.canReviewSymptoms(patientId) &&
            <Link className="patient-jump" href={patientReviewPath(patientId, "symptoms")} prefetch={false}>Symptom review</Link>}
        </div>
        <div className="patient-links">
          {service.care.can(patientId, "notes.read") &&
            <Link className="patient-jump" href={patientCarePath(patientId, "clinical-notes")} prefetch={false}>Clinical notes</Link>}
          {service.care.can(patientId, "treatment.read") &&
            <Link className="patient-jump" href={patientCarePath(patientId, "treatment")} prefetch={false}>Treatment management</Link>}
        </div>
        {service.canReadTimeline(patientId) &&
          <Link className="patient-jump" href={patientTimelinePath(patientId)} prefetch={false}>Clinical timeline</Link>}
      </Disclosure>
    </div>
  </div>;
}
