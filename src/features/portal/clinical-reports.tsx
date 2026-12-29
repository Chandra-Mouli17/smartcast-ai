"use client";

import { diagnosticsEnabled } from "@/lib/diagnostics";
import { Text, useCopy } from "@/components/ui/language-provider";
import { useLocale } from "next-intl";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useRef, useState } from "react";
import { Button, Card, EmptyState, ErrorState, Input, Select, Spinner } from "@/components/ui/primitives";
import { applicable, disclaimer, reportSections, reportTypes } from "@/types/clinical-reports";
import type { Report, ReportRequest, ReportType, Section } from "@/types/clinical-reports";
import { useClinicalDashboard } from "./clinical-workspace";
import { ReportPreview } from "./report-preview";

const reportLabels: Record<ReportType, string> = {
  recovery: "Recovery report",
  sensors: "Sensor report",
  symptoms: "Symptom report",
  treatment: "Cast & Treatment",
  alerts: "Alert report",
  appointments: "Appointment report",
};

const unavailable = "Report unavailable.";
const day = 86400000;
const utcDay = (time: number) => new Date(time).toISOString().slice(0, 10);

export function ClinicalReports() {
  const copy = useCopy();
  const { service, state } = useClinicalDashboard();
  const query = useSearchParams();
  const ids = query.getAll("patient");
  const patient = ids[0] ?? "";
  const type = query.get("type") ?? "recovery";
  const roster = service.directory().filter(row => service.reports.sections(row.patientId).length);
  if (state.status === "loading") return <Spinner label={copy("Loading reports")} />;
  if (state.status === "denied" || ids.length > 1 || (ids.length && !service.reports.sections(patient).length))
    return <Card className="portal-card"><ErrorState>{unavailable}</ErrorState>
      <Link className="btn outline" href="/doctor/reports"><Text id="reports.return_to_reports" /></Link></Card>;
  return <div className="clinical-review reports">
    <div className="clinical-intro"><div><h2><Text id="reports.reports_center" /></h2><p>{copy(disclaimer)}</p></div></div>
    {state.status === "error" ? <Card className="review-card">
      <ErrorState><Text id="reports.report_sources_are_temporarily_unavailable" /></ErrorState><Button onClick={() => service.open("sample")}><Text id="common.retry" /></Button>
    </Card> : !roster.length ? <Card><EmptyState title={copy("No patients available")}><Text id="reports.choose_a_session_with_an_assigned_patient" /></EmptyState></Card> :
      <Workspace key={patient + type} roster={roster} patient={patient}
        initialType={Object.hasOwn(reportTypes, type) ? type as ReportType : "recovery"} />}
    {diagnosticsEnabled && <details className="clinical-demo"><summary><Text id="reports.report_demo_options" /></summary>
      <Select label={copy("Report scenario")} value={state.mode} onChange={event => service.open(event.target.value as typeof state.mode)}>
        <option value="sample"><Text id="common.session_data" /></option><option value="empty"><Text id="reports.empty_roster" /></option>
        <option value="error"><Text id="common.simulated_failure" /></option>
      </Select>
    </details>}
  </div>;
}

type Identity = Pick<Report, "id" | "patientId">;
function Workspace({ roster, patient, initialType }: {
  roster: readonly { patientId: string; name: string }[];
  patient: string;
  initialType: ReportType;
}) {
  const copy = useCopy();
  const locale = useLocale();
  const { service: { reports, appointments } } = useClinicalDashboard();
  const [request, update] = useState<ReportRequest>(() => {
    const now = appointments.now().getTime();
    return { patientId: patient, type: initialType, from: utcDay(now - 30 * day), through: utcDay(now + 30 * day),
      sections: applicable(initialType).filter(key => reports.sections(patient).includes(key)) };
  });
  const [active, setActive] = useState<Identity | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const previewHeading = useRef<HTMLHeadingElement>(null);
  const configHeading = useRef<HTMLHeadingElement>(null);
  const previous = useRef<HTMLButtonElement | null>(null);
  const options = applicable(request.type).filter(key => reports.sections(request.patientId).includes(key));
  const history = reports.history();
  const snapshot = active && reports.reopen(active.id, active.patientId);

  function configure(patientId: string, type: ReportType) {
    update({ ...request, patientId, type, sections: applicable(type).filter(key => reports.sections(patientId).includes(key)) });
    setError("");
    setActive(null);
  }

  function open(item: Identity, trigger: HTMLButtonElement | null) {
    if (!reports.reopen(item.id, item.patientId)) return setError(unavailable);
    previous.current = trigger;
    setActive({ id: item.id, patientId: item.patientId });
    setError("");
    requestAnimationFrame(() => previewHeading.current?.focus());
  }

  async function download(item: Identity, format: "pdf" | "csv") {
    setBusy(true);
    setError("");
    try {
      const report = reports.reopen(item.id, item.patientId, true);
      if (!report) throw new Error();
      const data = format === "csv" ? reports.csv(item.id, item.patientId) :
        await (await import("@/services/report-pdf")).reportPdf(report, locale, copy);
      if (!data || !reports.reopen(item.id, item.patientId, true)) throw new Error();
      const url = URL.createObjectURL(new Blob([typeof data === "string" ? data : new Uint8Array(data)], {
        type: format === "pdf" ? "application/pdf" : "text/csv;charset=utf-8",
      }));
      const link = document.createElement("a");
      link.href = url;
      link.download = "SmartCast-AI-" + report.id + "." + format;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setError("Export unavailable. Check access and try again.");
    } finally {
      setBusy(false);
    }
  }

  function actions(item: Identity, csv: boolean) {
    const allowed = !!reports.reopen(item.id, item.patientId, true);
    return <>
      <Button variant="outline" disabled={busy || !allowed} onClick={() => download(item, "pdf")}>
        {copy("Download PDF")}
      </Button>
      <Button variant="outline" disabled={busy || !allowed || !csv} onClick={() => download(item, "csv")}><Text id="common.download_csv" /></Button>
    </>;
  }

  function toggle(key: Section, checked: boolean) {
    update({ ...request, sections: checked ? [...request.sections, key] : request.sections.filter(item => item !== key) });
    setError("");
  }

  return <>
    <Card className="review-card">
      <h3 ref={configHeading} tabIndex={-1}><Text id="reports.report_configuration" /></h3>
      <form className="review-card" noValidate onSubmit={event => {
        event.preventDefault();
        try {
          const report = reports.generate(request);
          open(report, (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement);
        } catch (failure) {
          setError(failure instanceof Error ? failure.message : unavailable);
          configHeading.current?.focus();
        }
      }}>
        <div className="review-fields">
          <Select label={copy("Patient")} value={request.patientId} onChange={event => configure(event.target.value, request.type)}>
            <option value=""><Text id="common.select_patient" /></option>
            {roster.map(row => <option key={row.patientId} value={row.patientId}>{row.name} · {row.patientId}</option>)}
          </Select>
          <Select label={copy("Report type")} value={request.type} onChange={event => configure(request.patientId, event.target.value as ReportType)}>
            {Object.entries(reportLabels).map(([key, title]) => <option key={key} value={key}>{copy(title)}</option>)}
          </Select>
        </div>
        <div className="review-fields">
          <Input label={copy("Start date (UTC)")} type="date" value={request.from} onChange={event => {
            update({ ...request, from: event.target.value }); setError("");
          }} />
          <Input label={copy("End date (UTC)")} type="date" value={request.through} onChange={event => {
            update({ ...request, through: event.target.value }); setError("");
          }} />
        </div>
        <p className="muted"><Text id="reports.dates_include_both_utc_days_the_patient_profile_reflects_generation_time_treatment_uses_the_plan" /></p>
        {request.patientId && <fieldset><legend><Text id="reports.report_sections" /></legend>
          <div className="report-options">{options.map(key => <label key={key}>
            <input type="checkbox" checked={request.sections.includes(key)} onChange={event => toggle(key, event.target.checked)} />
            {copy(reportSections[key].label)}
          </label>)}</div>
        </fieldset>}
        {error && <ErrorState>{error}</ErrorState>}
        <div className="review-actions"><Button type="submit" disabled={!request.patientId || busy}><Text id="reports.generate_report" /></Button>
          {busy && <Spinner label={copy("Preparing download")} />}</div>
      </form>
    </Card>
    {snapshot && <Card className="review-card">
      <h3 ref={previewHeading} tabIndex={-1}><Text id="reports.report_preview" /></h3>
      <div className="review-actions">
        {actions(snapshot, history.some(row => row.id === snapshot.id && row.csv))}
        <Button variant="outline" onClick={() => {
          setActive(null);
          previous.current?.focus();
        }}><Text id="reports.close_preview" /></Button>
      </div>
      <ReportPreview report={snapshot} />
    </Card>}
    <Card className="review-card">
      <h3><Text id="reports.report_history" /></h3>
      <p className="muted"><Text id="reports.session_only_reports_and_exports_are_separate_from_patient_medical_records" /></p>
      {!history.length ? <p><Text id="reports.no_reports_generated_in_this_session" /></p> : <ul className="clinical-list">
        {history.map(row => <li key={row.id}>
          <strong>{copy(reportTypes[row.type])}</strong>
          <p>{row.patientId} · {row.id}</p>
          <p>{row.generatedAt} · {row.clinician}</p>
          <p>{copy("{start} through {end} (UTC)", {start:row.from,end:row.through})}</p>
          <div className="review-actions">
            <Button variant="outline" onClick={event => open(row, event.currentTarget)}><Text id="reports.reopen_report" /></Button>
            {actions(row, row.csv)}
          </div>
        </li>)}
      </ul>}
    </Card>
  </>;
}
