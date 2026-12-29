"use client";

import { diagnosticsEnabled } from "@/lib/diagnostics";
import { Text, useCopy, useDisplayLocale, Label } from "@/components/ui/language-provider";
import Link from "next/link";
import { Activity, CalendarDays, CircleAlert, UsersRound } from "lucide-react";
import { Button, Card, ErrorState, Select, Spinner, StatusBadge } from "@/components/ui/primitives";
import { alertPath, appointmentPath, patientAnalyticsPath, patientProfilePath, patientViewPath } from "@/constants/clinical-routes";
import { samplePatientReference } from "@/data/mock/accounts";
import { connectivityLabels } from "@/services/clinical-dashboard";
import type { DashboardAlert, DashboardData, DashboardMode } from "@/types/clinical-dashboard";
import { clinicianName, useClinicalDashboard } from "./clinical-workspace";



function Timestamp({ value }: { value: string }) {
  const dateTime = new Intl.DateTimeFormat(useDisplayLocale(), { dateStyle: "medium", timeStyle: "short" });
  return <time dateTime={value}>{dateTime.format(new Date(value))}</time>;
}

export function AlertPreview({ alert, patientName, headingLevel = 3 }: {
  alert: DashboardAlert & { resolved: boolean }; patientName: string; headingLevel?: 3 | 4;
}) {
  const copy = useCopy();
  const Heading = headingLevel === 3 ? "h3" : "h4";
  const critical = alert.severity === "critical" && !alert.resolved;
  return <div className="clinical-alert" data-critical={critical || undefined}>
    <div className="clinical-alert-label">
      {critical && <CircleAlert size={18} aria-hidden="true" />}
      <StatusBadge tone={critical ? "danger" : alert.severity === "warning" ? "warning" : "neutral"}>{copy(alert.severity[0]!.toUpperCase() + alert.severity.slice(1))}</StatusBadge>
      {alert.escalations.length > 0 && <span><Text id="alerts.escalated" /></span>}
      {alert.resolved && <span><Text id="alerts.resolved" /></span>}
    </div>
    <Heading tabIndex={-1}>{copy(alert.description)}</Heading>
    <p className="muted">{patientName} · <Timestamp value={alert.createdAt} /></p>
    <p>{alert.acknowledgment.status === "acknowledged" ? copy("Acknowledged") : copy("Not acknowledged")} ·
      {alert.review.status === "in-review" ? " " + copy("In review") : alert.review.status === "reviewed" ? " " + copy("Reviewed") : " " + copy("Awaiting review")}</p>
  </div>;
}

function Metrics({ data }: { data?: DashboardData }) {
  const copy = useCopy();
  const items = [
    { label: "Assigned patients", value: data?.metrics.patients, icon: UsersRound },
    { label: "Active connected devices", value: data?.metrics.connected, icon: Activity },
    { label: "Unresolved critical alerts", value: data?.metrics.critical, icon: CircleAlert },
    { label: "Today’s follow-ups", value: data?.metrics.today, icon: CalendarDays },
  ];
  return <dl className="clinical-metrics">
    {items.map(({ label, value, icon: Icon }) => <Card key={label}>
      <dt><Icon size={18} aria-hidden="true" />{copy(label)}</dt>
      <dd>{value ?? copy("Unavailable")}</dd>
    </Card>)}
  </dl>;
}

function DashboardSections({ data, canReadAnalytics }: { data: DashboardData; canReadAnalytics: (patientId: string) => boolean }) {
  const copy = useCopy();
  const name = (id: string) => data.patients.find(patient => patient.patientId === id)?.name ?? id;
  const priorities = data.alerts.filter(alert => !alert.resolved).sort((a, b) =>
    ["critical", "warning", "technical", "informational"].indexOf(a.severity)
      - ["critical", "warning", "technical", "informational"].indexOf(b.severity));
  const upcoming = data.followUps.filter(item => item.status === "Confirmed" && Date.parse(item.startsAt) >= Date.parse(data.asOf));
  const past = data.followUps.filter(item => item.status !== "Confirmed" || Date.parse(item.startsAt) < Date.parse(data.asOf));
  return <>
    <Card className="clinical-section" id="priority-alerts">
      <div className="clinical-section-heading"><h2><Text id="doctor.priority_alerts" /></h2>
        <Link href="/doctor/alerts"><Text id="doctor.alert_center" /> · {copy("{count} unread", {count:data.unread})}</Link></div>
      {priorities.length ? <ul className="clinical-list clinical-priorities">{priorities.slice(0, 3).map(alert => (
        <li key={alert.id}><AlertPreview alert={alert} patientName={name(alert.patientId)} />
          <Link className="patient-jump" href={alertPath(alert.id)} prefetch={false}><Text id="common.view_details" /></Link></li>
      ))}</ul> : <p className="muted"><Text id="doctor.no_unresolved_alerts_in_this_view" /></p>}
    </Card>
    <Card className="clinical-section" id="recent-patients">
      <div className="clinical-section-heading"><h2><Text id="doctor.recent_patients" /></h2><Link href="/doctor/patients"><Text id="doctor.patient_directory" /></Link></div>
      {data.patients.length ? <div className="clinical-table" role="region" aria-label={copy("Recent patient overview")} tabIndex={0}>
        <table>
          <thead><tr><th scope="col"><Text id="common.patient" /></th><th scope="col"><Text id="doctor.treatment" /></th><th scope="col"><Text id="doctor.device" /></th><th scope="col"><Text id="doctor.latest_observation" /></th><th scope="col"><Text id="landing.review" /></th></tr></thead>
          <tbody>{data.patients.map(patient => <tr key={patient.patientId}>
            <th scope="row"><Link href={patientProfilePath(patient.patientId)} prefetch={false}>{patient.name}</Link>
              <span className="muted">{patient.patientId}</span></th>
            <td>{copy(patient.cast ?? "Unavailable")}</td><td>{copy(patient.device)}
              {canReadAnalytics(patient.patientId) && <div><Link className="patient-jump" href={patientAnalyticsPath(patient.patientId)}
                aria-label={copy("Analytics for {name}", {name:patient.name})} prefetch={false}><Text id="doctor.analytics" /></Link></div>}
            </td>
            <td>{patient.observedAt ? <Timestamp value={patient.observedAt} /> : copy("Unavailable")}</td>
            <td>{copy(patient.review)}</td>
          </tr>)}</tbody>
        </table>
      </div> : <p className="muted"><Text id="doctor.no_assigned_patients_in_this_view" /></p>}
      {data.patients.some(patient => patient.patientId === samplePatientReference) &&
        <div className="clinical-section-heading"><p className="muted"><Text id="doctor.patient_view_preview" /></p>
          <Link href={patientViewPath(samplePatientReference)} prefetch={false}><Text id="doctor.open_assigned_sample" /></Link>
        </div>}
    </Card>
    <div className="clinical-columns">
      <Card className="clinical-section">
        <div className="clinical-section-heading"><h2><Text id="doctor.upcoming_follow_ups" /></h2><Link href="/doctor/appointments" prefetch={false}><Text id="doctor.appointment_center" /></Link></div>
        {upcoming.length ? <ul className="clinical-list">{upcoming.slice(0, 4).map(item => <li key={item.id}>
          <strong>{name(item.patientId)}</strong><p>{copy(item.type)} · {copy(item.status)}</p><Timestamp value={item.startsAt} />
          <Link className="patient-jump" href={appointmentPath(item.id)} prefetch={false}><Text id="doctor.appointment_details" /></Link>
        </li>)}</ul> : <p className="muted"><Text id="doctor.no_upcoming_follow_ups" /></p>}
        <details className="clinical-demo"><summary><Text id="doctor.past_appointments" /></summary>
          {past.length ? <ul className="clinical-list">{past.slice(-4).reverse().map(item => <li key={item.id}>
            <strong>{name(item.patientId)}</strong><p>{copy(item.type)} · {copy(item.status)}</p><Timestamp value={item.startsAt} />
          </li>)}</ul> : <p className="muted"><Text id="doctor.no_past_appointments_in_this_view" /></p>}
        </details>
      </Card>
      <Card className="clinical-section">
        <h2><Text id="doctor.device_connectivity" /></h2><p className="muted"><Text id="analyticsUI.technical_device_status" /></p>
        <dl className="clinical-connectivity">{connectivityLabels.map(label => <div key={label}>
          <dt>{copy(label)}</dt><dd>{data.connectivity[label]}</dd>
        </div>)}</dl>
      </Card>
    </div>
    <Card className="clinical-section">
      <h2><Text id="doctor.recent_clinical_activity" /></h2>
      {data.activity.length ? <ul className="clinical-list">{data.activity.slice(0, 5).map(item => <li key={item.id}>
        <strong>{copy(item.description)}</strong><p className="muted">{name(item.patientId)} · <Label source={item.source} /> · <Timestamp value={item.at} /></p>
      </li>)}</ul> : <p className="muted"><Text id="doctor.no_recent_activity" /></p>}
    </Card>
  </>;
}

export function DoctorDashboard() {
  const copy = useCopy();
  const date = new Intl.DateTimeFormat(useDisplayLocale(), { dateStyle: "medium" });
  const { service, state } = useClinicalDashboard();
  return <div className="clinical-dashboard">
    <div className="clinical-intro">
      <div><p className="muted">{state.status === "ready" ? date.format(new Date(state.data.asOf)) : copy("Clinical workspace")}</p>
        <h2>{copy("Welcome, {name}", {name:clinicianName})}</h2>
        <p><Text id="doctor.review_assigned_patients_alerts_and_upcoming_care" /></p>
      </div>
      <StatusBadge tone="info"><Text id="common.simulated_data" /></StatusBadge>
    </div>
    {state.status === "loading" ? <Card><Spinner label={copy("Loading clinical dashboard")} /></Card> :
      state.status === "ready" ? <><Metrics data={state.data} /><DashboardSections data={state.data} canReadAnalytics={service.canReadAnalytics} /></> :
        <><ErrorState><Text id="doctor.clinical_dashboard_data_is_unavailable" /></ErrorState><Button onClick={service.retry}><Text id="common.retry" /></Button><Metrics /></>}
    {diagnosticsEnabled && <details className="clinical-demo"><summary><Text id="doctor.dashboard_demo_options" /></summary>
      <Select label={copy("Dashboard scenario")} value={state.mode} onChange={event => service.open(event.target.value as DashboardMode)}>
        <option value="sample"><Text id="doctor.sample_dashboard" /></option><option value="empty"><Text id="doctor.empty_dashboard" /></option><option value="error"><Text id="doctor.simulated_error" /></option>
      </Select>
    </details>}
  </div>;
}
