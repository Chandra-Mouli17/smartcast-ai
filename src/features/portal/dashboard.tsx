"use client";

import Link from "next/link";
import { Activity, CalendarDays, CircleAlert, UsersRound } from "lucide-react";
import { Button, Card, ErrorState, Select, Spinner, StatusBadge } from "@/components/ui/primitives";
import { alertPath, appointmentPath, patientAnalyticsPath, patientProfilePath, patientViewPath } from "@/constants/clinical-routes";
import { samplePatientReference } from "@/data/mock/accounts";
import { connectivityLabels } from "@/services/clinical-dashboard";
import type { DashboardAlert, DashboardData, DashboardMode } from "@/types/clinical-dashboard";
import { clinicianName, useClinicalDashboard } from "./clinical-workspace";

const date = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium" });
const dateTime = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short" });

function Timestamp({ value }: { value: string }) {
  return <time dateTime={value}>{dateTime.format(new Date(value))}</time>;
}

export function AlertPreview({ alert, patientName, headingLevel = 3 }: {
  alert: DashboardAlert & { resolved: boolean }; patientName: string; headingLevel?: 3 | 4;
}) {
  const Heading = headingLevel === 3 ? "h3" : "h4";
  const critical = alert.severity === "critical" && !alert.resolved;
  return <div className="clinical-alert" data-critical={critical || undefined}>
    <div className="clinical-alert-label">
      {critical && <CircleAlert size={18} aria-hidden="true" />}
      <StatusBadge tone={critical ? "danger" : alert.severity === "warning" ? "warning" : "neutral"}>{alert.severity[0]?.toUpperCase()}{alert.severity.slice(1)}</StatusBadge>
      {alert.escalations.length > 0 && <span>Escalated</span>}
      {alert.resolved && <span>Resolved</span>}
    </div>
    <Heading tabIndex={-1}>{alert.description}</Heading>
    <p className="muted">{patientName} · <Timestamp value={alert.createdAt} /></p>
    <p>{alert.acknowledgment.status === "acknowledged" ? "Acknowledged" : "Not acknowledged"} ·
      {alert.review.status === "in-review" ? " In review" : alert.review.status === "reviewed" ? " Reviewed" : " Awaiting review"}</p>
  </div>;
}

function Metrics({ data }: { data?: DashboardData }) {
  const items = [
    { label: "Assigned patients", value: data?.metrics.patients, icon: UsersRound },
    { label: "Active connected devices", value: data?.metrics.connected, icon: Activity },
    { label: "Unresolved critical alerts", value: data?.metrics.critical, icon: CircleAlert },
    { label: "Today’s follow-ups", value: data?.metrics.today, icon: CalendarDays },
  ];
  return <dl className="clinical-metrics">
    {items.map(({ label, value, icon: Icon }) => <Card key={label}>
      <dt><Icon size={18} aria-hidden="true" />{label}</dt>
      <dd>{value ?? "Unavailable"}</dd>
    </Card>)}
  </dl>;
}

function DashboardSections({ data, canReadAnalytics }: { data: DashboardData; canReadAnalytics: (patientId: string) => boolean }) {
  const name = (id: string) => data.patients.find(patient => patient.patientId === id)?.name ?? id;
  const priorities = data.alerts.filter(alert => !alert.resolved).sort((a, b) =>
    ["critical", "warning", "technical", "informational"].indexOf(a.severity)
      - ["critical", "warning", "technical", "informational"].indexOf(b.severity));
  const upcoming = data.followUps.filter(item => item.status === "Confirmed" && Date.parse(item.startsAt) >= Date.parse(data.asOf));
  const past = data.followUps.filter(item => item.status !== "Confirmed" || Date.parse(item.startsAt) < Date.parse(data.asOf));
  return <>
    <Card className="clinical-section" id="priority-alerts">
      <div className="clinical-section-heading"><h2>Priority alerts</h2>
        <Link href="/doctor/alerts">Alert Center · {data.unread} unread</Link></div>
      {priorities.length ? <ul className="clinical-list clinical-priorities">{priorities.slice(0, 3).map(alert => (
        <li key={alert.id}><AlertPreview alert={alert} patientName={name(alert.patientId)} />
          <Link className="patient-jump" href={alertPath(alert.id)} prefetch={false}>View details</Link></li>
      ))}</ul> : <p className="muted">No unresolved alerts in this view.</p>}
    </Card>
    <Card className="clinical-section" id="recent-patients">
      <div className="clinical-section-heading"><h2>Recent patients</h2><Link href="/doctor/patients">Patient directory</Link></div>
      {data.patients.length ? <div className="clinical-table" role="region" aria-label="Recent patient overview" tabIndex={0}>
        <table>
          <thead><tr><th scope="col">Patient</th><th scope="col">Treatment</th><th scope="col">Device</th><th scope="col">Latest observation</th><th scope="col">Review</th></tr></thead>
          <tbody>{data.patients.map(patient => <tr key={patient.patientId}>
            <th scope="row"><Link href={patientProfilePath(patient.patientId)} prefetch={false}>{patient.name}</Link>
              <span className="muted">{patient.patientId}</span></th>
            <td>{patient.cast ?? "Unavailable"}</td><td>{patient.device}
              {canReadAnalytics(patient.patientId) && <div><Link className="patient-jump" href={patientAnalyticsPath(patient.patientId)}
                aria-label={`Analytics for ${patient.name}`} prefetch={false}>Analytics</Link></div>}
            </td>
            <td>{patient.observedAt ? <Timestamp value={patient.observedAt} /> : "Unavailable"}</td>
            <td>{patient.review}</td>
          </tr>)}</tbody>
        </table>
      </div> : <p className="muted">No assigned patients in this view.</p>}
      {data.patients.some(patient => patient.patientId === samplePatientReference) &&
        <div className="clinical-section-heading"><p className="muted">Patient View preview</p>
          <Link href={patientViewPath(samplePatientReference)} prefetch={false}>Open assigned sample</Link>
        </div>}
    </Card>
    <div className="clinical-columns">
      <Card className="clinical-section">
        <div className="clinical-section-heading"><h2>Upcoming follow-ups</h2><Link href="/doctor/appointments" prefetch={false}>Appointment Center</Link></div>
        {upcoming.length ? <ul className="clinical-list">{upcoming.slice(0, 4).map(item => <li key={item.id}>
          <strong>{name(item.patientId)}</strong><p>{item.type} · {item.status}</p><Timestamp value={item.startsAt} />
          <Link className="patient-jump" href={appointmentPath(item.id)} prefetch={false}>Appointment details</Link>
        </li>)}</ul> : <p className="muted">No upcoming follow-ups.</p>}
        <details className="clinical-demo"><summary>Past appointments</summary>
          {past.length ? <ul className="clinical-list">{past.slice(-4).reverse().map(item => <li key={item.id}>
            <strong>{name(item.patientId)}</strong><p>{item.type} · {item.status}</p><Timestamp value={item.startsAt} />
          </li>)}</ul> : <p className="muted">No past appointments in this view.</p>}
        </details>
      </Card>
      <Card className="clinical-section">
        <h2>Device connectivity</h2><p className="muted">Technical device status</p>
        <dl className="clinical-connectivity">{connectivityLabels.map(label => <div key={label}>
          <dt>{label}</dt><dd>{data.connectivity[label]}</dd>
        </div>)}</dl>
      </Card>
    </div>
    <Card className="clinical-section">
      <h2>Recent clinical activity</h2>
      {data.activity.length ? <ul className="clinical-list">{data.activity.slice(0, 5).map(item => <li key={item.id}>
        <strong>{item.description}</strong><p className="muted">{name(item.patientId)} · {item.source} · <Timestamp value={item.at} /></p>
      </li>)}</ul> : <p className="muted">No recent activity.</p>}
    </Card>
  </>;
}

export function DoctorDashboard() {
  const { service, state } = useClinicalDashboard();
  return <div className="clinical-dashboard">
    <div className="clinical-intro">
      <div><p className="muted">{state.status === "ready" ? date.format(new Date(state.data.asOf)) : "Clinical workspace"}</p>
        <h2>Welcome, {clinicianName}</h2>
        <p>Review assigned patients, alerts and upcoming care.</p>
      </div>
      <StatusBadge tone="info">Simulated data</StatusBadge>
    </div>
    {state.status === "loading" ? <Card><Spinner label="Loading clinical dashboard" /></Card> :
      state.status === "ready" ? <><Metrics data={state.data} /><DashboardSections data={state.data} canReadAnalytics={service.canReadAnalytics} /></> :
        <><ErrorState>Clinical dashboard data is unavailable.</ErrorState><Button onClick={service.retry}>Retry</Button><Metrics /></>}
    <details className="clinical-demo"><summary>Dashboard demo options</summary>
      <Select label="Dashboard scenario" value={state.mode} onChange={event => service.open(event.target.value as DashboardMode)}>
        <option value="sample">Sample dashboard</option><option value="empty">Empty dashboard</option><option value="error">Simulated error</option>
      </Select>
    </details>
  </div>;
}
