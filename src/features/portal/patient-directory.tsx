"use client";

import Link from "next/link";
import { useRef, useState, type ReactNode } from "react";
import { Button, Card, EmptyState, ErrorState, Input, Select, Spinner, StatusBadge } from "@/components/ui/primitives";
import { patientAnalyticsPath, patientProfilePath } from "@/constants/clinical-routes";
import { connectivityLabels } from "@/services/clinical-dashboard";
import { alertCategories, directoryDefaults, filterDirectory, type DirectoryFilters } from "@/services/clinical-patients";
import type { DashboardMode } from "@/types/clinical-dashboard";
import type { DirectoryPatient } from "@/types/clinical-patient";
import { useClinicalDashboard } from "./clinical-workspace";
import { categoryName, ClinicalTime, DeviceStatus, missing, UnresolvedSummary } from "./patient-display";

function DataCell({ label, children }: { label: string; children: ReactNode }) {
  return <td role="cell"><span className="directory-cell-label" aria-hidden="true">{label}</span><div>{children}</div></td>;
}

function DirectoryTable({ patients, canReadAnalytics }: { patients: readonly DirectoryPatient[]; canReadAnalytics: (patientId: string) => boolean }) {
  return <table role="table" className="directory-table" aria-label="Assigned patient results">
    <thead role="rowgroup"><tr role="row">
      {["Patient", "Cast & treatment", "Connectivity", "Unresolved alerts", "Last activity", "Next follow-up", "Profile"]
        .map(label => <th key={label} role="columnheader" scope="col">{label}</th>)}
    </tr></thead>
    <tbody role="rowgroup">
      {patients.map(patient => <tr key={patient.patientId} role="row">
        <th role="rowheader" scope="row">
          <strong>{patient.name}</strong>
          <span className="muted">{patient.patientId}</span>
          <span className="muted">{patient.age === null ? "Age not recorded" : `Age ${patient.age}`}</span>
        </th>
        <DataCell label="Cast & treatment">{patient.cast ?? missing}</DataCell>
        <DataCell label="Connectivity"><DeviceStatus status={patient.device} /></DataCell>
        <DataCell label="Unresolved alerts"><UnresolvedSummary alerts={patient.unresolved} /></DataCell>
        <DataCell label="Last activity"><ClinicalTime value={patient.lastActivityAt} /></DataCell>
        <DataCell label="Next follow-up">{patient.nextFollowUp ?
          <><ClinicalTime value={patient.nextFollowUp.startsAt} /><span className="muted">{patient.nextFollowUp.type}</span></>
          : "None scheduled"}</DataCell>
        <td role="cell"><Link className="btn outline directory-profile-link" aria-label={`View patient ${patient.name}`}
          href={patientProfilePath(patient.patientId)} prefetch={false}>View patient</Link>
          {canReadAnalytics(patient.patientId) && <Link className="patient-jump" href={patientAnalyticsPath(patient.patientId)}
            aria-label={`Analytics for ${patient.name}`} prefetch={false}>Analytics</Link>}
        </td>
      </tr>)}
    </tbody>
  </table>;
}

export function PatientDirectory() {
  const { state, service } = useClinicalDashboard();
  const [filters, setFilters] = useState(directoryDefaults);
  const resultsHeading = useRef<HTMLHeadingElement>(null);
  const patients = state.status === "ready" ? service.directory() : [];
  const results = filterDirectory(patients, filters);
  const update = (key: keyof DirectoryFilters, value: string) => setFilters(current => ({ ...current, [key]: value }));
  const clear = () => setFilters(directoryDefaults);
  return <div className="clinical-patients">
    <div className="clinical-intro">
      <div><h2>Patient directory</h2><p>Search assigned patients by name or reference and open their clinical profiles.</p></div>
      <StatusBadge tone="info">Simulated data</StatusBadge>
    </div>
    <Card className="directory-controls">
      <Input type="search" label="Search by name or reference ID" value={filters.search}
        onChange={event => update("search", event.target.value)} />
      <details className="directory-options">
        <summary>Filters and sorting{(filters.connectivity || filters.alerts || filters.treatment || filters.sort !== directoryDefaults.sort) && " · Active"}</summary>
        <div className="directory-filters">
          <Select label="Device connectivity" value={filters.connectivity} onChange={event => update("connectivity", event.target.value)}>
            <option value="">All devices</option>
            {connectivityLabels.map(label => <option key={label}>{label}</option>)}
          </Select>
          <Select label="Unresolved alerts" value={filters.alerts} onChange={event => update("alerts", event.target.value)}>
            <option value="">Any status</option><option value="any">Has unresolved alerts</option><option value="none">None unresolved</option>
            {alertCategories.map(category => <option key={category} value={category}>{categoryName(category)}</option>)}
          </Select>
          <Select label="Cast record" value={filters.treatment} onChange={event => update("treatment", event.target.value)}>
            <option value="">All cast records</option><option value="recorded">Cast recorded</option><option value="missing">Not recorded</option>
          </Select>
          <Select label="Sort by" value={filters.sort} onChange={event => update("sort", event.target.value)}>
            <option value="recent">Recent activity</option><option value="name">Patient name</option><option value="follow-up">Upcoming follow-up</option>
          </Select>
        </div>
        <Button variant="outline" onClick={clear}>Clear filters</Button>
      </details>
    </Card>
    <section aria-labelledby="directory-results" className="clinical-section">
      <div className="clinical-section-heading">
        <h2 id="directory-results" ref={resultsHeading} tabIndex={-1}>Patient results</h2>
        {state.status === "ready" && <p className="muted" role="status">{results.length} of {patients.length} assigned patients</p>}
      </div>
      {state.status === "loading" ? <Card><Spinner label="Loading patient directory" /></Card> :
        state.status !== "ready" ? <Card className="directory-controls">
          <ErrorState>The patient directory is unavailable.</ErrorState>
          <Button onClick={() => { resultsHeading.current?.focus(); service.retry(); }}>Retry</Button>
        </Card> : patients.length === 0 ? <Card><EmptyState title="No assigned patients">
          Patients with an active care relationship will appear here.
        </EmptyState></Card> : results.length === 0 ? <Card><EmptyState title="No matching patients">
          Try another name or reference ID, or clear the filters.
        </EmptyState></Card> : <DirectoryTable patients={results} canReadAnalytics={service.canReadAnalytics} />}
    </section>
    <details className="clinical-demo"><summary>Directory demo options</summary>
      <Select label="Directory scenario" value={state.mode} onChange={event => service.open(event.target.value as DashboardMode)}>
        <option value="sample">Sample patients</option><option value="empty">Empty directory</option><option value="error">Simulated error</option>
      </Select>
    </details>
  </div>;
}
