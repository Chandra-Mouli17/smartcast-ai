"use client";

import { diagnosticsEnabled } from "@/lib/diagnostics";
import { Text, useCopy, Label } from "@/components/ui/language-provider";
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
  return <Card className="portal-card"><h2><Text id="alerts.alert_unavailable" /></h2>
    <p><Text id="alertUI.an_authorized_patient_relationship_and_alert_recipient_are_required" /></p>
    <Link href="/doctor/alerts" className="btn outline"><Text id="alertUI.return_to_alert_center" /></Link>
  </Card>;
}

function AlertList({ data, patient }: { data: DashboardData; patient: string }) {
  const copy = useCopy();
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
      <Card key={label}><dt>{copy(label)}</dt><dd>{value}</dd></Card>)}</dl>
    <Card className="review-card">
      <div className="review-fields">
        <Input type="search" label={copy("Search alerts")} value={filters.search} onChange={update("search")} />
        <Select label={copy("Severity")} value={filters.severity} onChange={update("severity")}>
          <option value=""><Text id="alerts.all_severities" /></option>
          {alertCategories.map(value => <option key={value} value={value}>{copy(categoryName(value))}</option>)}
        </Select>
        <Select label={copy("Workflow status")} value={filters.status} onChange={update("status")}>
          <option value=""><Text id="common.all_statuses" /></option>
          {["New", "Acknowledged", "Under review", "Escalated", "Resolved"].map(item => <option key={item} value={item}><Label source={item} /></option>)}
        </Select>
        {!patient && <Select label={copy("Patient")} value={filters.patient} onChange={update("patient")}>
          <option value=""><Text id="alerts.all_assigned_patients" /></option>
          {data.patients.map(row => <option value={row.patientId} key={row.patientId}>{row.name} · {row.patientId}</option>)}
        </Select>}
        <Select label={copy("Sort alerts")} value={filters.order} onChange={update("order")}>
          <option value="priority"><Text id="alerts.priority_first" /></option><option value="newest"><Text id="alerts.newest_first" /></option><option value="oldest"><Text id="alerts.oldest_first" /></option>
        </Select>
        <Input label={copy("From date")} type="date" value={filters.from} onChange={update("from")} />
        <Input label={copy("Through date")} type="date" value={filters.through} onChange={update("through")} />
      </div>
      <div className="review-actions"><p role="status">{copy("{count} of {total} alerts", {count:rows.length,total:source.length})}</p>
        <Button variant="outline" onClick={() => setFilters({ ...alertFilters, patient })}><Text id="common.clear_filters" /></Button></div>
      {filters.from && filters.through && filters.from > filters.through && <ErrorState><Text id="validation.choose_an_end_date_on_or_after_the_start_date" /></ErrorState>}
    </Card>
    {!rows.length ? <Card><EmptyState title={source.length ? copy("No matching alerts") : copy("No alerts")}>
      {source.length ? copy("Adjust the filters to see more alerts.") : copy("There are no alerts in this view.")}
    </EmptyState></Card> : <ul className="review-records">{rows.map(row => <li key={row.id} className="card review-card">
      <AlertPreview alert={row} patientName={name(row.patientId) + " · " + row.patientId} />
      <p>{copy(phase(row))} · {row.source === "device-service" ? copy("Device service") : copy("Clinician")} · {row.read ? copy("Read") : copy("Unread")}</p>
      {row.observations[0] && <p><Text id="monitoring.occurrence" /> · <ClinicalTime value={row.observations[0].observedAt} precise /></p>}
      <Link className="patient-jump" href={alertPath(row.id)} prefetch={false}><Text id="common.view_details" /></Link>
    </li>)}</ul>}
  </>;
}

export function AlertCenter() {
  const copy = useCopy();
  const { service, state } = useClinicalDashboard();
  const selection = useSearchParams().getAll("patient");
  const patient = selection[0] ?? "";
  const profile = patient ? service.patientProfile(patient) : null;
  if (selection.length > 1 || (selection.length && !profile) || state.status === "denied") return <AlertDenied />;
  return <div className="clinical-review care-workspace">
    {profile && <Link className="portal-back" href={patientProfilePath(patient)} prefetch={false}><Text id="common.back_to_clinical_profile" /></Link>}
    <div className="clinical-intro"><div><h2>{profile ? copy("Patient alert history") : copy("Alert Center")}</h2>
      <p>{profile && `${profile.patient.name} · ${patient} · `}{clinicianName}</p></div>
      <StatusBadge tone="info"><Text id="recordsUI.simulated_data_session_only" /></StatusBadge>
    </div>
    {state.status === "ready" ? <><p>{copy("{count} unread notifications across the workspace", { count: state.data.unread })}</p>
      <AlertList key={patient} data={state.data} patient={patient} /></> :
      state.status === "loading" ? <Card><Spinner label={copy("Loading alerts")} /></Card> :
        <Card className="review-card"><ErrorState><Text id="alerts.alert_service_temporarily_unavailable" /></ErrorState>
          <Button variant="outline" onClick={service.retry}><Text id="common.retry" /></Button></Card>}
    {diagnosticsEnabled && <details className="clinical-demo"><summary><Text id="alerts.alert_demo_options" /></summary>
      <Select label={copy("Alert scenario")} value={state.mode} onChange={event => service.open(event.target.value as DashboardMode)}>
        <option value="sample"><Text id="common.session_data" /></option><option value="empty"><Text id="alertUI.empty_alerts" /></option><option value="error"><Text id="doctor.simulated_error" /></option>
      </Select>
    </details>}
  </div>;
}
