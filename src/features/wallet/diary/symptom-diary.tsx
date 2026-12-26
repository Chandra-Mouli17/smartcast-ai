"use client";

import Link from "next/link";
import { ArrowLeft, ChevronRight } from "lucide-react";
import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { Button, Card, ErrorState, Select, Spinner } from "@/components/ui/primitives";
import { useDemo } from "@/features/auth/session";
import { symptomLabels } from "@/services/symptom-diary";
import type { DiaryMode, DiaryPeriod, DiarySnapshot, SymptomEntry, SymptomReport } from "@/types/symptom-diary";
import { Fields, localDateTime } from "../controls";
import { DiaryForm } from "./diary-form";
import { PainChart } from "./pain-chart";
import "../wallet.css";
import "./symptom-diary.css";

type View = { kind: "history" } | { kind: "add" } | { kind: "detail"; id: string } | { kind: "edit"; id: string };
const initialSnapshot: DiarySnapshot = { status: "loading", mode: "sample" };
const serverSnapshot = () => initialSnapshot;

function symptomsText(report: SymptomReport) {
  if (report.status === "reported") return report.selected.map(symptom => symptomLabels[symptom]).join(", ");
  return report.status === "none" ? "No symptoms reported" : "Symptoms not recorded";
}

function RemoveEntry({ remove }: { remove: () => void }) {
  const modal = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const keep = useRef<HTMLButtonElement>(null);
  const title = useId();
  const description = useId();
  return <>
    <Button ref={trigger} variant="outline" onClick={() => {
      modal.current?.showModal();
      keep.current?.focus();
    }}>Delete entry</Button>
    <dialog ref={modal} aria-labelledby={title} aria-describedby={description} className="diary-dialog"
      onClose={() => trigger.current?.focus()}>
      <h2 id={title}>Delete this entry?</h2>
      <p id={description}>The observation will be removed from this demo diary.</p>
      <div className="wallet-actions">
        <Button ref={keep} variant="outline" onClick={() => modal.current?.close()}>Keep entry</Button>
        <Button onClick={() => { modal.current?.close(); remove(); }}>Confirm deletion</Button>
      </div>
    </dialog>
  </>;
}

function DiaryRow({ entry, view }: { entry: SymptomEntry; view: () => void }) {
  return <li>
    <button id={`entry-${entry.id}`} type="button" className="diary-row" onClick={view}>
      <span>
        <strong><time dateTime={entry.observedAt}>{localDateTime(entry.observedAt)}</time></strong>
        <span>{entry.pain === null ? "Pain not recorded" : `Pain ${entry.pain}/10`} · {symptomsText(entry.symptoms)}</span>
        {entry.notes && <span className="muted diary-notes-preview">{entry.notes}</span>}
      </span>
      <ChevronRight aria-hidden="true" size={18} />
    </button>
  </li>;
}

export function SymptomDiary() {
  const { symptomDiary: service } = useDemo();
  const snapshot = useSyncExternalStore(service.subscribe, service.getSnapshot, serverSnapshot);
  const [period, setPeriod] = useState<DiaryPeriod>("7");
  const [view, setView] = useState<View>({ kind: "history" });
  const [notice, setNotice] = useState("");
  const focus = useRef<string | null>(null);
  const detail = "id" in view ? service.retrieve(view.id) : undefined;
  const entries = snapshot.status === "ready" ? service.list(period) : [];
  const latest = snapshot.status === "ready" ? service.list("all").find(entry => entry.pain !== null) : undefined;

  useEffect(() => {
    if (!focus.current || snapshot.status === "loading") return;
    const target = document.getElementById(focus.current) ?? document.getElementById("diary-history");
    target?.focus();
    focus.current = null;
  }, [view, snapshot.status]);

  function navigate(next: View, target: string | null, message = "") {
    setNotice(message);
    focus.current = target;
    setView(next);
  }

  function closeHistory(message = "", target = "diary-history") {
    navigate({ kind: "history" }, target, message);
  }

  return <div className="wallet diary">
    {view.kind === "history" ? <Link className="wallet-back" href="/patient/wallet" prefetch={false}>
      <ArrowLeft aria-hidden="true" />Back to Smart Wallet</Link> : <button className="wallet-back" type="button"
      onClick={() => closeHistory("", view.kind === "add" ? "diary-add" : `entry-${view.id}`)}>
      <ArrowLeft aria-hidden="true" />Back to diary history</button>}
    <p className="muted">Use this fictional diary to record symptoms and discomfort. A clinician does not monitor it, and it does not provide a diagnosis.</p>
    <p className="wallet-feedback" role="status">{notice}</p>
    {snapshot.status === "loading" && <Spinner label="Loading symptom diary" />}
    {snapshot.status === "error" && <div className="wallet-section">
      <ErrorState>The simulated diary could not load.</ErrorState>
      <Button onClick={() => { focus.current = "diary-history"; service.retry(); }}>Retry</Button>
    </div>}
    {snapshot.status === "ready" && view.kind === "history" && <>
      <div className="diary-summary">
        <Button id="diary-add" onClick={() => navigate({ kind: "add" }, null)}>Add symptom entry</Button>
        {latest && <p className="muted">Latest patient-reported pain score{' '}<strong className="diary-score">{latest.pain}/10</strong>
          {' '}<time dateTime={latest.observedAt}>{localDateTime(latest.observedAt)}</time></p>}
        <Select label="History period" value={period} onChange={event => setPeriod(event.target.value as DiaryPeriod)}>
          <option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="all">All entries</option>
        </Select>
      </div>
      <PainChart entries={entries} />
      <Card className="wallet-section">
        <h2 id="diary-history" tabIndex={-1}>Diary history</h2>
        <p className="muted" role="status">{entries.length} {entries.length === 1 ? "entry" : "entries"} in this period</p>
        {entries.length ? <ul className="diary-list" aria-label="Diary entries">
          {entries.map(entry => <DiaryRow key={entry.id} entry={entry}
            view={() => navigate({ kind: "detail", id: entry.id }, "diary-entry-title")} />)}
        </ul> : <p>{snapshot.entries.length ? "No entries in this period." : "No diary entries yet. Add a sample observation to start."}</p>}
      </Card>
    </>}
    {snapshot.status === "ready" && view.kind === "add" && <Card className="wallet-section">
      <h2>Add symptom entry</h2>
      <DiaryForm close={() => closeHistory("Entry cancelled.", "diary-add")} save={draft => {
        const entry = service.create(draft);
        if (!service.list(period).some(item => item.id === entry.id)) setPeriod("all");
        closeHistory("Entry saved.", `entry-${entry.id}`);
      }} />
    </Card>}
    {snapshot.status === "ready" && view.kind === "detail" && detail && <Card className="wallet-section">
      <h2 id="diary-entry-title" tabIndex={-1}>Symptom entry</h2>
      <p><time dateTime={detail.observedAt}>{localDateTime(detail.observedAt)}</time> · Patient-reported</p>
      <Fields items={[
        ["Pain score", detail.pain === null ? "" : `${detail.pain}/10`], ["Symptoms", symptomsText(detail.symptoms)],
        ...(detail.other ? [["Other symptoms", detail.other] as [string, string]] : []), ["Notes", detail.notes],
      ]} />
      <div className="wallet-actions">
        <Button onClick={() => navigate({ kind: "edit", id: detail.id }, null)}>Edit entry</Button>
        <RemoveEntry remove={() => { service.remove(detail.id); closeHistory("Entry deleted."); }} />
      </div>
    </Card>}
    {snapshot.status === "ready" && view.kind === "edit" && detail && <Card className="wallet-section">
      <h2>Edit symptom entry</h2>
      <DiaryForm entry={detail} close={() => navigate({ kind: "detail", id: detail.id }, "diary-entry-title", "Edit cancelled.")}
        save={draft => {
          service.edit(detail.id, draft);
          if (!service.list(period).some(item => item.id === detail.id)) setPeriod("all");
          navigate({ kind: "detail", id: detail.id }, "diary-entry-title", "Changes saved.");
        }} />
    </Card>}
    {view.kind === "history" && <details className="wallet-demo">
      <summary>Diary demo options</summary>
      <Select label="Simulated diary view" value={snapshot.mode} onChange={event => {
        setNotice("");
        service.open(event.target.value as DiaryMode);
      }}>
        <option value="sample">Default diary</option><option value="empty">Empty diary</option><option value="error">Simulated service failure</option>
      </Select>
    </details>}
  </div>;
}
