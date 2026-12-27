"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { Button, Card, EmptyState, ErrorState, Input, Select, Spinner, StatusBadge } from "@/components/ui/primitives";
import { alertPath, patientProfilePath } from "@/constants/clinical-routes";
import { alertFilters, filterAlerts, phase } from "@/services/clinical-alerts";
import { alertCategories } from "@/services/clinical-patients";
import type { DashboardData, DashboardMode } from "@/types/clinical-dashboard";
import { clinicianName, useClinicalDashboard } from "./clinical-workspace";
import { AlertPreview } from "./dashboard";
import { categoryName, ClinicalTime } from "./patient-display";

export function AlertDenied() {
  return <Card className="portal-card"><h2>Alert unavailable</h2>
    <p>An authorized patient relationship and alert recipient are required.</p>
    <Link href="/doctor/alerts" className="btn outline">Return to Alert Center</Link>
  </Card>;
}

function AlertList({ data, patient }: { data: DashboardData; patient: string }) {
  const [filters, setFilters] = useState({ ...alertFilters, patient });
  const name = (id: string) => data.patients.find(item => item.patientId === id)?.name ?? "";
  const source = data.alertHistory.filter(row => !patient || row.patientId === patient);
  const rows = filterAlerts(source, filters, name);
  const metrics = [
    ["Unresolved critical alerts", source.filter(row => !row.resolved && row.severity === "critical").length],
    ["Unacknowledged alerts", source.filter(row => row.acknowledgment.status === "unacknowledged").length],
    ["Under review", source.filter(row => phase(row) === "Under review").length],
    ["Escalated", source.filter(row => row.escalations.length).length],
    ["Resolved", source.filter(row => row.resolved).length],
  ] as const;
  const update = (field: keyof typeof filters) => (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setFilters({ ...filters, [field]: event.target.value });
  return <>
    <dl className="clinical-metrics">{metrics.map(([label, value]) =>
      <Card key={label}><dt>{label}</dt><dd>{value}</dd></Card>)}</dl>
    <Card className="review-card">
      <div className="review-fields">
        <Input type="search" label="Search alerts" value={filters.search} onChange={update("search")} />
        <Select label="Severity" value={filters.severity} onChange={update("severity")}>
          <option value="">All severities</option>
          {alertCategories.map(value => <option key={value} value={value}>{categoryName(value)}</option>)}
        </Select>
        <Select label="Workflow status" value={filters.status} onChange={update("status")}>
          <option value="">All statuses</option>
          {["New", "Acknowledged", "Under review", "Escalated", "Resolved"].map(item => <option key={item}>{item}</option>)}
        </Select>
        {!patient && <Select label="Patient" value={filters.patient} onChange={update("patient")}>
          <option value="">All assigned patients</option>
          {data.patients.map(row => <option value={row.patientId} key={row.patientId}>{row.name} · {row.patientId}</option>)}
        </Select>}
        <Select label="Sort alerts" value={filters.order} onChange={update("order")}>
          <option value="priority">Priority first</option><option value="newest">Newest first</option><option value="oldest">Oldest first</option>
        </Select>
        <Input label="From date" type="date" value={filters.from} onChange={update("from")} />
        <Input label="Through date" type="date" value={filters.through} onChange={update("through")} />
      </div>
      <div className="review-actions"><p role="status">{rows.length} of {source.length} alerts</p>
        <Button variant="outline" onClick={() => setFilters({ ...alertFilters, patient })}>Clear filters</Button></div>
      {filters.from && filters.through && filters.from > filters.through && <ErrorState>Choose an end date on or after the start date.</ErrorState>}
    </Card>
    {!rows.length ? <Card><EmptyState title={source.length ? "No matching alerts" : "No alerts"}>
      {source.length ? "Adjust the filters to see more alerts." : "There are no alerts in this view."}
    </EmptyState></Card> : <ul className="review-records">{rows.map(row => <li key={row.id} className="card review-card">
      <AlertPreview alert={row} patientName={name(row.patientId) + " · " + row.patientId} />
      <p>{phase(row)} · {row.source === "device-service" ? "Device service" : "Clinician"} · {row.read ? "Read" : "Unread"}</p>
      {row.observations[0] && <p>Occurrence · <ClinicalTime value={row.observations[0].observedAt} precise /></p>}
      <Link className="patient-jump" href={alertPath(row.id)} prefetch={false}>View details</Link>
    </li>)}</ul>}
  </>;
}

export function AlertCenter() {
  const { service, state } = useClinicalDashboard();
  const selection = useSearchParams().getAll("patient");
  const patient = selection[0] ?? "";
  const profile = patient ? service.patientProfile(patient) : null;
  if (selection.length > 1 || (selection.length && !profile) || state.status === "denied") return <AlertDenied />;
  return <div className="clinical-review care-workspace">
    {profile && <Link className="portal-back" href={patientProfilePath(patient)} prefetch={false}>Back to clinical profile</Link>}
    <div className="clinical-intro"><div><h2>{profile ? "Patient alert history" : "Alert Center"}</h2>
      <p>{profile && `${profile.patient.name} · ${patient} · `}{clinicianName}</p></div>
      <StatusBadge tone="info">Simulated data · Session only</StatusBadge>
    </div>
    {state.status === "ready" ? <><p>{state.data.unread} unread notifications across the workspace</p>
      <AlertList key={patient} data={state.data} patient={patient} /></> :
      state.status === "loading" ? <Card><Spinner label="Loading alerts" /></Card> :
        <Card className="review-card"><ErrorState>Alert service temporarily unavailable.</ErrorState>
          <Button variant="outline" onClick={service.retry}>Retry</Button></Card>}
    <details className="clinical-demo"><summary>Alert demo options</summary>
      <Select label="Alert scenario" value={state.mode} onChange={event => service.open(event.target.value as DashboardMode)}>
        <option value="sample">Session data</option><option value="empty">Empty alerts</option><option value="error">Simulated error</option>
      </Select>
    </details>
  </div>;
}
