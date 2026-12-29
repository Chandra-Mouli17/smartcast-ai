"use client";

import { diagnosticsEnabled } from "@/lib/diagnostics";
import { Text, useCopy, useDisplayLocale, Label } from "@/components/ui/language-provider";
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

function symptomsText(report: SymptomReport, copy: ReturnType<typeof useCopy>) {
  if (report.status === "reported") return report.selected.map(symptom => copy(symptomLabels[symptom])).join(", ");
  return copy(report.status === "none" ? "No symptoms reported" : "Symptoms not recorded");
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
    }}><Text id="symptomDiary.delete_entry" /></Button>
    <dialog ref={modal} aria-labelledby={title} aria-describedby={description} className="diary-dialog"
      onClose={() => trigger.current?.focus()}>
      <h2 id={title}><Text id="symptomDiary.delete_this_entry" /></h2>
      <p id={description}><Text id="symptomDiary.the_observation_will_be_removed_from_this_demo_diary" /></p>
      <div className="wallet-actions">
        <Button ref={keep} variant="outline" onClick={() => modal.current?.close()}><Text id="symptomDiary.keep_entry" /></Button>
        <Button onClick={() => { modal.current?.close(); remove(); }}><Text id="medicalHistory.confirm_deletion" /></Button>
      </div>
    </dialog>
  </>;
}

function DiaryRow({ entry, view }: { entry: SymptomEntry; view: () => void }) {
  const locale = useDisplayLocale();
  const copy = useCopy();
  return <li>
    <button id={`entry-${entry.id}`} type="button" className="diary-row" onClick={view}>
      <span>
        <strong><time dateTime={entry.observedAt}>{localDateTime(entry.observedAt, locale)}</time></strong>
        <span>{entry.pain === null ? copy("Pain not recorded") : copy("Pain {score}/10", { score: entry.pain })} · {symptomsText(entry.symptoms, copy)}</span>
        {entry.notes && <span className="muted diary-notes-preview">{entry.notes}</span>}
      </span>
      <ChevronRight aria-hidden="true" size={18} />
    </button>
  </li>;
}

export function SymptomDiary() {
  const locale = useDisplayLocale();
  const copy = useCopy();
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
      <ArrowLeft aria-hidden="true" /><Text id="common.back_to_smart_wallet" /></Link> : <button className="wallet-back" type="button"
      onClick={() => closeHistory("", view.kind === "add" ? "diary-add" : `entry-${view.id}`)}>
      <ArrowLeft aria-hidden="true" /><Text id="symptomDiary.back_to_diary_history" /></button>}
    <p className="muted"><Text id="symptomDiary.use_this_fictional_diary_to_record_symptoms_and_discomfort_a_clinician_does_not_monitor_it_and_i" /></p>
    <p className="wallet-feedback" role="status"><Label source={notice} /></p>
    {snapshot.status === "loading" && <Spinner label={copy("Loading symptom diary")} />}
    {snapshot.status === "error" && <div className="wallet-section">
      <ErrorState><Text id="symptomDiary.the_simulated_diary_could_not_load" /></ErrorState>
      <Button onClick={() => { focus.current = "diary-history"; service.retry(); }}><Text id="common.retry" /></Button>
    </div>}
    {snapshot.status === "ready" && view.kind === "history" && <>
      <div className="diary-summary">
        <Button id="diary-add" onClick={() => navigate({ kind: "add" }, null)}><Text id="wallet.add_symptom_entry" /></Button>
        {latest && <p className="muted"><Text id="symptomDiary.latest_patient_reported_pain_score" />{' '}<strong className="diary-score">{latest.pain}/10</strong>
          {' '}<time dateTime={latest.observedAt}>{localDateTime(latest.observedAt, locale)}</time></p>}
        <Select label={copy("History period")} value={period} onChange={event => setPeriod(event.target.value as DiaryPeriod)}>
          <option value="7"><Text id="symptomDiary.last_7_days" /></option><option value="30"><Text id="symptomDiary.last_30_days" /></option><option value="all"><Text id="symptomDiary.all_entries" /></option>
        </Select>
      </div>
      <PainChart entries={entries} />
      <Card className="wallet-section">
        <h2 id="diary-history" tabIndex={-1}><Text id="symptomDiary.diary_history" /></h2>
        <p className="muted" role="status">{copy("{count, plural, one {# entry} other {# entries}} in this period", { count: entries.length })}</p>
        {entries.length ? <ul className="diary-list" aria-label={copy("Diary entries")}>
          {entries.map(entry => <DiaryRow key={entry.id} entry={entry}
            view={() => navigate({ kind: "detail", id: entry.id }, "diary-entry-title")} />)}
        </ul> : <p>{snapshot.entries.length ? copy("No entries in this period.") : copy("No diary entries yet. Add a sample observation to start.")}</p>}
      </Card>
    </>}
    {snapshot.status === "ready" && view.kind === "add" && <Card className="wallet-section">
      <h2><Text id="wallet.add_symptom_entry" /></h2>
      <DiaryForm close={() => closeHistory("Entry cancelled.", "diary-add")} save={draft => {
        const entry = service.create(draft);
        if (!service.list(period).some(item => item.id === entry.id)) setPeriod("all");
        closeHistory("Entry saved.", `entry-${entry.id}`);
      }} />
    </Card>}
    {snapshot.status === "ready" && view.kind === "detail" && detail && <Card className="wallet-section">
      <h2 id="diary-entry-title" tabIndex={-1}><Text id="symptomDiary.symptom_entry" /></h2>
      <p><time dateTime={detail.observedAt}>{localDateTime(detail.observedAt, locale)}</time> · <Text id="wallet.patient_reported" /></p>
      <Fields items={[
        ["Pain score", detail.pain === null ? "" : `${detail.pain}/10`], ["Symptoms", symptomsText(detail.symptoms, copy)],
        ...(detail.other ? [["Other symptoms", detail.other] as [string, string]] : []), ["Notes", detail.notes],
      ]} />
      <div className="wallet-actions">
        <Button onClick={() => navigate({ kind: "edit", id: detail.id }, null)}><Text id="symptomDiary.edit_entry" /></Button>
        <RemoveEntry remove={() => { service.remove(detail.id); closeHistory("Entry deleted."); }} />
      </div>
    </Card>}
    {snapshot.status === "ready" && view.kind === "edit" && detail && <Card className="wallet-section">
      <h2><Text id="symptomDiary.edit_symptom_entry" /></h2>
      <DiaryForm entry={detail} close={() => navigate({ kind: "detail", id: detail.id }, "diary-entry-title", "Edit cancelled.")}
        save={draft => {
          service.edit(detail.id, draft);
          if (!service.list(period).some(item => item.id === detail.id)) setPeriod("all");
          navigate({ kind: "detail", id: detail.id }, "diary-entry-title", "Changes saved.");
        }} />
    </Card>}
    {view.kind === "history" && diagnosticsEnabled && <details className="wallet-demo">
      <summary><Text id="symptomDiary.diary_demo_options" /></summary>
      <Select label={copy("Simulated diary view")} value={snapshot.mode} onChange={event => {
        setNotice("");
        service.open(event.target.value as DiaryMode);
      }}>
        <option value="sample"><Text id="symptomDiary.default_diary" /></option><option value="empty"><Text id="symptomDiary.empty_diary" /></option><option value="error"><Text id="recordsUI.simulated_service_failure" /></option>
      </Select>
    </details>}
  </div>;
}
