"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useRef, useState } from "react";
import { Button, Card, EmptyState, ErrorState, Input, Select, Spinner } from "@/components/ui/primitives";
import { applicable, disclaimer, reportSections, reportTypes } from "@/types/clinical-reports";
import type { Report, ReportRequest, ReportType, Section } from "@/types/clinical-reports";
import { useClinicalDashboard } from "./clinical-workspace";
import { ReportPreview } from "./report-preview";

const unavailable = "Report unavailable.";
const day = 86400000;
const utcDay = (time: number) => new Date(time).toISOString().slice(0, 10);

export function ClinicalReports() {
  const { service, state } = useClinicalDashboard();
  const query = useSearchParams();
  const ids = query.getAll("patient");
  const patient = ids[0] ?? "";
  const type = query.get("type") ?? "recovery";
  const roster = service.directory().filter(row => service.reports.sections(row.patientId).length);
  if (state.status === "loading") return <Spinner label="Loading reports" />;
  if (state.status === "denied" || ids.length > 1 || (ids.length && !service.reports.sections(patient).length))
    return <Card className="portal-card"><ErrorState>{unavailable}</ErrorState>
      <Link className="btn outline" href="/doctor/reports">Return to Reports</Link></Card>;
  return <div className="clinical-review reports">
    <div className="clinical-intro"><div><h2>Reports Center</h2><p>{disclaimer}</p></div></div>
    {state.status === "error" ? <Card className="review-card">
      <ErrorState>Report sources are temporarily unavailable.</ErrorState><Button onClick={() => service.open("sample")}>Retry</Button>
    </Card> : !roster.length ? <Card><EmptyState title="No patients available">Choose a session with an assigned patient.</EmptyState></Card> :
      <Workspace key={patient + type} roster={roster} patient={patient}
        initialType={Object.hasOwn(reportTypes, type) ? type as ReportType : "recovery"} />}
    <details className="clinical-demo"><summary>Report demo options</summary>
      <Select label="Report scenario" value={state.mode} onChange={event => service.open(event.target.value as typeof state.mode)}>
        <option value="sample">Session data</option><option value="empty">Empty roster</option>
        <option value="error">Simulated failure</option>
      </Select>
    </details>
  </div>;
}

type Identity = Pick<Report, "id" | "patientId">;
function Workspace({ roster, patient, initialType }: {
  roster: readonly { patientId: string; name: string }[];
  patient: string;
  initialType: ReportType;
}) {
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
        await (await import("@/services/report-pdf")).reportPdf(report);
      if (!data || !reports.reopen(item.id, item.patientId, true)) throw new Error();
      const url = URL.createObjectURL(new Blob([typeof data === "string" ? data : new Uint8Array(data)], {
        type: format === "pdf" ? "application/pdf" : "text/csv;charset=utf-8",
      }));
      const link = document.createElement("a");
      link.href = url;
      link.download = "SmartCast-" + report.id + "." + format;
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
      <Button variant="outline" disabled={busy || !allowed} onClick={() => download(item, "pdf")}>Download PDF</Button>
      <Button variant="outline" disabled={busy || !allowed || !csv} onClick={() => download(item, "csv")}>Download CSV</Button>
    </>;
  }

  function toggle(key: Section, checked: boolean) {
    update({ ...request, sections: checked ? [...request.sections, key] : request.sections.filter(item => item !== key) });
    setError("");
  }

  return <>
    <Card className="review-card">
      <h3 ref={configHeading} tabIndex={-1}>Report configuration</h3>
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
          <Select label="Patient" value={request.patientId} onChange={event => configure(event.target.value, request.type)}>
            <option value="">Select patient</option>
            {roster.map(row => <option key={row.patientId} value={row.patientId}>{row.name} · {row.patientId}</option>)}
          </Select>
          <Select label="Report type" value={request.type} onChange={event => configure(request.patientId, event.target.value as ReportType)}>
            {Object.entries(reportTypes).map(([key, title]) => <option key={key} value={key}>{title}</option>)}
          </Select>
        </div>
        <div className="review-fields">
          <Input label="Start date (UTC)" type="date" value={request.from} onChange={event => {
            update({ ...request, from: event.target.value }); setError("");
          }} />
          <Input label="End date (UTC)" type="date" value={request.through} onChange={event => {
            update({ ...request, through: event.target.value }); setError("");
          }} />
        </div>
        <p className="muted">Dates include both UTC days. The patient profile reflects generation time. Treatment uses the plan at period end.</p>
        {request.patientId && <fieldset><legend>Report sections</legend>
          <div className="report-options">{options.map(key => <label key={key}>
            <input type="checkbox" checked={request.sections.includes(key)} onChange={event => toggle(key, event.target.checked)} />
            {reportSections[key].label}
          </label>)}</div>
        </fieldset>}
        {error && <ErrorState>{error}</ErrorState>}
        <div className="review-actions"><Button type="submit" disabled={!request.patientId || busy}>Generate report</Button>
          {busy && <Spinner label="Preparing download" />}</div>
      </form>
    </Card>
    {snapshot && <Card className="review-card">
      <h3 ref={previewHeading} tabIndex={-1}>Report preview</h3>
      <div className="review-actions">
        {actions(snapshot, history.some(row => row.id === snapshot.id && row.csv))}
        <Button variant="outline" onClick={() => {
          setActive(null);
          previous.current?.focus();
        }}>Close preview</Button>
      </div>
      <ReportPreview report={snapshot} />
    </Card>}
    <Card className="review-card">
      <h3>Report history</h3>
      <p className="muted">Session only. Reports and exports are separate from patient Medical Records.</p>
      {!history.length ? <p>No reports generated in this session.</p> : <ul className="clinical-list">
        {history.map(row => <li key={row.id}>
          <strong>{reportTypes[row.type]}</strong>
          <p>{row.patientId} · {row.id}</p>
          <p>{row.generatedAt} · {row.clinician}</p>
          <p>{row.from} through {row.through} (UTC)</p>
          <div className="review-actions">
            <Button variant="outline" onClick={event => open(row, event.currentTarget)}>Reopen report</Button>
            {actions(row, row.csv)}
          </div>
        </li>)}
      </ul>}
    </Card>
  </>;
}
