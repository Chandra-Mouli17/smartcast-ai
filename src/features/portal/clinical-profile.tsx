"use client";

import { Text, useCopy, Label } from "@/components/ui/language-provider";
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
    <summary><Label source={title} /></summary>
    <div className="clinical-section">{children}</div>
  </details>;
}

function Monitoring({ device, patient }: Pick<ClinicalPatientProfile, "device" | "patient">) {
  const copy = useCopy();
  const sample = device?.latest;
  return <Disclosure id="device-monitoring" title={copy("View device readings")}>
    <p className="muted"><Text id="analyticsUI.simulated_device_status_and_telemetry_fsr_counts_are_uncalibrated_bme280_pressure_measures_the_s" /></p>
    {device ? <dl className="patient-fields">
      <Detail label={copy("Device identifier")}>{device.id}</Detail>
      <Detail label={copy("Connection status")}><DeviceStatus status={patient.device} /></Detail>
      <Detail label={copy("Last received")}><ClinicalTime value={sample?.connectivity.lastSeenAt} precise /></Detail>
    </dl> : <p><Text id="monitoring.device_information_is_unavailable" /></p>}
    <div><h4>{device?.previous ? copy("Previous simulated readings") : copy("Latest available simulated readings")}</h4>
      {sample ? <>
        <p className="muted"><ClinicalTime value={sample.recordedAt} precise /></p>
        <dl className="patient-fields">
          <Detail label={copy("Battery charge")}>{measurement(sample.battery.chargePercent, "%")}</Detail>
          <Detail label={copy("BME280 temperature")}>{measurement(sample.environment.temperatureCelsius, "°C")}</Detail>
          <Detail label={copy("BME280 relative humidity")}>{measurement(sample.environment.relativeHumidityPercent, "% RH")}</Detail>
          <Detail label={copy("BME280 environmental pressure")}>{measurement(sample.environment.atmosphericPressureHpa, "hPa")}</Detail>
          <Detail label={copy("FSR raw ADC")}>{measurement(sample.fsr[0]?.rawAdc, "ADC counts")}</Detail>
          <Detail label={copy("MPU6050 acceleration")}>{vector(sample.motion.accelerationMetersPerSecondSquared, "m/s²")}</Detail>
          <Detail label={copy("MPU6050 angular velocity")}>{vector(sample.motion.angularVelocityRadiansPerSecond, "rad/s")}</Detail>
        </dl>
      </> : <p className="muted"><Text id="analyticsUI.no_readings_available_for_this_patient" /></p>}
    </div>
    {device && <Link className="patient-jump" href={patientAnalyticsPath(patient.patientId)} prefetch={false}><Text id="doctor.advanced_sensor_analytics" /></Link>}
  </Disclosure>;
}

function PatientAlerts({ profile }: { profile: ClinicalPatientProfile }) {
  const copy = useCopy();
  const actorId = useDemo().access?.actor.id;
  const alerts = profile.alerts.filter(alert => !alert.resolved);
  return <Disclosure id="patient-alerts" title={copy("Patient-specific alerts")}>
    <Link className="patient-jump" href={`/doctor/alerts?patient=${encodeURIComponent(profile.patient.patientId)}`} prefetch={false}><Text id="monitoring.patient_alert_history" /></Link>
    {alerts.length ? <ul className="clinical-list">{alerts.map(alert => {
      const delivery = alert.recipients.find(recipient => recipient.accountId === actorId)?.delivery.at(-1)?.status;
      return <li key={alert.id}>
        <AlertPreview alert={alert} patientName={profile.patient.name} headingLevel={4} />
        <Link className="patient-jump" href={alertPath(alert.id)} prefetch={false}><Text id="common.view_details" /></Link>
        <dl className="patient-fields patient-alert-details">
          <Detail label={copy("Resolution")}><Text id="alerts.unresolved" /></Detail>
          <Detail label={copy("Notification preview")}>{alert.read ? copy("Read") : copy("Unread")}</Detail>
          <Detail label={copy("Delivery")}>{copy(delivery ?? "No delivery recorded")}</Detail>
          <Detail label={copy("Escalation")}>{alert.escalations.length ? copy("{count} recorded", { count: alert.escalations.length }) : copy("None recorded")}</Detail>
        </dl>
      </li>;
    })}</ul> : <p className="muted"><Text id="alertUI.no_unresolved_alerts_for_this_patient" /></p>}
  </Disclosure>;
}

export function ClinicalProfile({ patientId }: { patientId: string }) {
  const copy = useCopy();
  const { service } = useClinicalDashboard();
  const profile = service.patientProfile(patientId);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (window.location.hash === "#patient-overview") heading.current?.focus({ preventScroll: true });
  }, [patientId]);
  const back = <Link href="/doctor/patients" className="portal-back"><ArrowLeft size={18} aria-hidden="true" /><Text id="common.back_to_patient_directory" /></Link>;
  if (!profile) return <Card className="portal-card">
    {back}<h2><Text id="doctor.patient_profile_unavailable" /></h2><p><Text id="doctor.an_active_care_relationship_is_required_to_open_a_clinical_patient_profile" /></p>
  </Card>;
  const { patient, device, treatment, activity } = profile;
  const location = [treatment?.side, treatment?.bodyPart].filter(Boolean).join(" ");
  const followUp = patient.nextFollowUp;
  return <div className="clinical-patients">
    {back}
    <Card className="patient-identity">
      <div className="clinical-intro">
        <div><h2 id="patient-overview" ref={heading} tabIndex={-1}>{patient.name}</h2><p className="muted">{patient.patientId} · {copy(profile.relationship)}</p></div>
        <StatusBadge tone="info"><Text id="common.simulated_data" /></StatusBadge>
      </div>
      <dl className="patient-fields overview-fields">
        <Detail label={copy("Age")}>{patient.age === null ? copy(missing) : copy("{age} years", {age:patient.age})}</Detail>
        <Detail label={copy("Gender")}>{profile.gender || missing}</Detail>
        <Detail label={copy("Fracture type")}>{copy(treatment?.fractureType || missing)}</Detail>
        <Detail label={copy("Cast applied date")}><PatientDate value={treatment?.castDate} /></Detail>
        <Detail label={copy("Cast location")}>{copy(location || missing)}</Detail>
        <Detail label={copy("Latest sensor update")}><ClinicalTime value={device?.latest?.recordedAt} /></Detail>
        <Detail label={copy("Device connectivity")}><DeviceStatus status={patient.device} /></Detail>
        <Detail label={copy("Telemetry freshness")}><FreshnessStatus freshness={device?.freshness ?? "unavailable"} /></Detail>
        <Detail label={copy("Unresolved alerts")}><UnresolvedSummary alerts={patient.unresolved} /></Detail>
        <Detail label={copy("Upcoming follow-up")}>{followUp ? <div className="patient-value">
          <strong><Label source={followUp.type} /></strong><span><Label source={followUp.status} /> · <ClinicalTime value={followUp.startsAt} /></span>
        </div> : copy("None scheduled")}</Detail>
      </dl>
      <Link className="btn primary patient-information-link" href={patientViewPath(patient.patientId)} prefetch={false}><Text id="doctor.view_complete_patient_information" /></Link>
    </Card>
    <div className="profile-disclosures">
      <Monitoring device={device} patient={patient} />
      <PatientAlerts profile={profile} />
      <Disclosure id="clinical-activity" title={copy("Recent clinical activity")}>
        {activity.length === 0 ? <p className="muted"><Text id="portalUI.no_recent_activity_recorded" /></p> :
          <ul className="clinical-list">{activity.slice(0, 3).map(item => <li key={item.id}>
            <strong>{copy(item.description)}</strong><p className="muted"><Label source={item.source} /> · <ClinicalTime value={item.at} /></p>
          </li>)}</ul>}
      </Disclosure>
      <Disclosure id="clinical-previews" title={copy("More clinical tools")}>
        <div className="patient-links">
          <Link className="patient-jump" href={`/doctor/appointments?patient=${patientId}`} prefetch={false}><Text id="appointments.appointments_follow_ups" /></Link>
          <Link className="patient-jump" href={`/doctor/reports?patient=${patientId}`} prefetch={false}><Text id="doctor.reports_exports" /></Link>
        </div>
        <div className="patient-links" id="records-symptoms">
          {service.review.canReviewRecords(patientId) &&
            <Link className="patient-jump" href={patientReviewPath(patientId, "medical-records")} prefetch={false}><Text id="wallet.medical_records" /></Link>}
          {service.review.canReviewSymptoms(patientId) &&
            <Link className="patient-jump" href={patientReviewPath(patientId, "symptoms")} prefetch={false}><Text id="doctor.symptom_review" /></Link>}
        </div>
        <div className="patient-links">
          {service.care.can(patientId, "notes.read") &&
            <Link className="patient-jump" href={patientCarePath(patientId, "clinical-notes")} prefetch={false}><Text id="doctor.clinical_notes" /></Link>}
          {service.care.can(patientId, "treatment.read") &&
            <Link className="patient-jump" href={patientCarePath(patientId, "treatment")} prefetch={false}><Text id="doctor.treatment_management" /></Link>}
        </div>
        {service.canReadTimeline(patientId) &&
          <Link className="patient-jump" href={patientTimelinePath(patientId)} prefetch={false}><Text id="doctor.clinical_timeline" /></Link>}
      </Disclosure>
    </div>
  </div>;
}
