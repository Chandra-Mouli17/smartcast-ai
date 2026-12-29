"use client";

import { diagnosticsEnabled } from "@/lib/diagnostics";
import { Text, useCopy, Label } from "@/components/ui/language-provider";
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
  return <td role="cell"><span className="directory-cell-label" aria-hidden="true"><Label source={label} /></span><div>{children}</div></td>;
}

function DirectoryTable({ patients, canReadAnalytics }: { patients: readonly DirectoryPatient[]; canReadAnalytics: (patientId: string) => boolean }) {
  const copy = useCopy();
  return <table role="table" className="directory-table" aria-label={copy("Assigned patient results")}>
    <thead role="rowgroup"><tr role="row">
      {["Patient", "Cast & treatment", "Connectivity", "Unresolved alerts", "Last activity", "Next follow-up", "Profile"]
        .map(label => <th key={label} role="columnheader" scope="col">{copy(label)}</th>)}
    </tr></thead>
    <tbody role="rowgroup">
      {patients.map(patient => <tr key={patient.patientId} role="row">
        <th role="rowheader" scope="row">
          <strong>{patient.name}</strong>
          <span className="muted">{patient.patientId}</span>
          <span className="muted">{patient.age === null ? copy("Age not recorded") : copy("Age {count}", { count: patient.age })}</span>
        </th>
        <DataCell label="Cast & treatment">{patient.cast ?? copy(missing)}</DataCell>
        <DataCell label="Connectivity"><DeviceStatus status={patient.device} /></DataCell>
        <DataCell label={copy("Unresolved alerts")}><UnresolvedSummary alerts={patient.unresolved} /></DataCell>
        <DataCell label="Last activity"><ClinicalTime value={patient.lastActivityAt} /></DataCell>
        <DataCell label="Next follow-up">{patient.nextFollowUp ?
          <><ClinicalTime value={patient.nextFollowUp.startsAt} /><span className="muted"><Label source={patient.nextFollowUp.type} /></span></>
          : copy("None scheduled")}</DataCell>
        <td role="cell"><Link className="btn outline directory-profile-link" aria-label={copy("View patient {name}", { name: patient.name })}
          href={patientProfilePath(patient.patientId)} prefetch={false}><Text id="portalUI.view_patient" /></Link>
          {canReadAnalytics(patient.patientId) && <Link className="patient-jump" href={patientAnalyticsPath(patient.patientId)}
            aria-label={copy("Analytics for {name}", { name: patient.name })} prefetch={false}><Text id="doctor.analytics" /></Link>}
        </td>
      </tr>)}
    </tbody>
  </table>;
}

export function PatientDirectory() {
  const copy = useCopy();
  const { state, service } = useClinicalDashboard();
  const [filters, setFilters] = useState(directoryDefaults);
  const resultsHeading = useRef<HTMLHeadingElement>(null);
  const patients = state.status === "ready" ? service.directory() : [];
  const results = filterDirectory(patients, filters);
  const update = (key: keyof DirectoryFilters, value: string) => setFilters(current => ({ ...current, [key]: value }));
  const clear = () => setFilters(directoryDefaults);
  return <div className="clinical-patients">
    <div className="clinical-intro">
      <div><h2><Text id="doctor.patient_directory" /></h2><p><Text id="portalUI.search_assigned_patients_by_name_or_reference_and_open_their_clinical_profiles" /></p></div>
      <StatusBadge tone="info"><Text id="common.simulated_data" /></StatusBadge>
    </div>
    <Card className="directory-controls">
      <Input type="search" label={copy("Search by name or reference ID")} value={filters.search}
        onChange={event => update("search", event.target.value)} />
      <details className="directory-options">
        <summary><Text id="portalUI.filters_and_sorting" />{(filters.connectivity || filters.alerts || filters.treatment || filters.sort !== directoryDefaults.sort) && " · Active"}</summary>
        <div className="directory-filters">
          <Select label={copy("Device connectivity")} value={filters.connectivity} onChange={event => update("connectivity", event.target.value)}>
            <option value=""><Text id="analyticsUI.all_devices" /></option>
            {connectivityLabels.map(label => <option key={label} value={label}>{copy(label)}</option>)}
          </Select>
          <Select label={copy("Unresolved alerts")} value={filters.alerts} onChange={event => update("alerts", event.target.value)}>
            <option value=""><Text id="portalUI.any_status" /></option><option value="any"><Text id="portalUI.has_unresolved_alerts" /></option><option value="none"><Text id="doctor.none_unresolved" /></option>
            {alertCategories.map(category => <option key={category} value={category}>{copy(categoryName(category))}</option>)}
          </Select>
          <Select label={copy("Cast record")} value={filters.treatment} onChange={event => update("treatment", event.target.value)}>
            <option value=""><Text id="clinicalUI.all_cast_records" /></option><option value="recorded"><Text id="clinicalUI.cast_recorded" /></option><option value="missing"><Text id="common.not_recorded" /></option>
          </Select>
          <Select label={copy("Sort by")} value={filters.sort} onChange={event => update("sort", event.target.value)}>
            <option value="recent"><Text id="portalUI.recent_activity" /></option><option value="name"><Text id="medicalHistory.patient_name" /></option><option value="follow-up"><Text id="monitoring.upcoming_follow_up" /></option>
          </Select>
        </div>
        <Button variant="outline" onClick={clear}><Text id="common.clear_filters" /></Button>
      </details>
    </Card>
    <section aria-labelledby="directory-results" className="clinical-section">
      <div className="clinical-section-heading">
        <h2 id="directory-results" ref={resultsHeading} tabIndex={-1}><Text id="portalUI.patient_results" /></h2>
        {state.status === "ready" && <p className="muted" role="status">{copy("{count} of {total} assigned patients", { count: results.length, total: patients.length })}</p>}
      </div>
      {state.status === "loading" ? <Card><Spinner label={copy("Loading patient directory")} /></Card> :
        state.status !== "ready" ? <Card className="directory-controls">
          <ErrorState><Text id="portalUI.the_patient_directory_is_unavailable" /></ErrorState>
          <Button onClick={() => { resultsHeading.current?.focus(); service.retry(); }}><Text id="common.retry" /></Button>
        </Card> : patients.length === 0 ? <Card><EmptyState title={copy("No assigned patients")}>
          <Text id="portalUI.patients_with_an_active_care_relationship_will_appear_here" />
        </EmptyState></Card> : results.length === 0 ? <Card><EmptyState title={copy("No matching patients")}>
          <Text id="portalUI.try_another_name_or_reference_id_or_clear_the_filters" />
        </EmptyState></Card> : <DirectoryTable patients={results} canReadAnalytics={service.canReadAnalytics} />}
    </section>
    {diagnosticsEnabled && <details className="clinical-demo"><summary><Text id="portalUI.directory_demo_options" /></summary>
      <Select label={copy("Directory scenario")} value={state.mode} onChange={event => service.open(event.target.value as DashboardMode)}>
        <option value="sample"><Text id="portalUI.sample_patients" /></option><option value="empty"><Text id="portalUI.empty_directory" /></option><option value="error"><Text id="doctor.simulated_error" /></option>
      </Select>
    </details>}
  </div>;
}
