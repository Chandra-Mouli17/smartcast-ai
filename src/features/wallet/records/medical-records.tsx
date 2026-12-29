"use client";

import { diagnosticsEnabled } from "@/lib/diagnostics";
import { Text, useCopy, Label, useDisplayLocale } from "@/components/ui/language-provider";
import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { ArrowLeft, ChevronRight, FileImage, FileText } from "lucide-react";
import { Button, Card, ErrorState, Input, Select, Spinner } from "@/components/ui/primitives";
import { useDemo } from "@/features/auth/session";
import { documentCategories, searchDocuments } from "@/services/medical-records";
import type { DocumentCategory, MedicalDocument, RecordMode } from "@/types/medical-document";
import { dateLabel } from "../controls";
import { DocumentDetail } from "./document-detail";
import { CategoryOptions, DocumentForm } from "./document-form";
import "../wallet.css";
import "./medical-records.css";

type View = { kind: "list" | "add" } | { kind: "detail"; id: string };

function RecordRow({ record, open }: { record: MedicalDocument; open: () => void }) {
  const locale = useDisplayLocale();
  const Icon = record.attachment?.format === "JPEG" || record.attachment?.format === "PNG" ? FileImage : FileText;
  return <li>
    <button className="record-row" type="button" onClick={open} id={`record-${record.id}`}>
      <span className="wallet-icon"><Icon aria-hidden="true" /></span>
      <span>
        <strong>{record.title}</strong>
        <span className="record-labels muted">
          <span><Label source={documentCategories[record.category]} /></span>
          <time dateTime={record.documentDate}>{dateLabel(record.documentDate, locale)}</time>
          <span><Label source={record.source} /></span>
        </span>
      </span>
      <ChevronRight size={18} aria-hidden="true" />
    </button>
  </li>;
}

export function MedicalRecords() {
  const copy = useCopy();
  const { medicalRecords: service } = useDemo();
  const snapshot = useSyncExternalStore(service.subscribe, service.getSnapshot, service.getSnapshot);
  const [view, setView] = useState<View>({ kind: "list" });
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<DocumentCategory | "all">("all");
  const [notice, setNotice] = useState("");
  const focus = useRef<string | null>(null);
  const records = snapshot.status === "ready" ? snapshot.records : [];
  const displayed = searchDocuments(records, query, category);
  const selected = view.kind === "detail" ? records.find(record => record.id === view.id) : undefined;

  useEffect(() => {
    if (focus.current && snapshot.status !== "loading") {
      const target = document.getElementById(focus.current) ?? document.getElementById("records-list-heading");
      target?.focus();
      focus.current = null;
    }
  }, [view, snapshot.status]);

  function showList(message = "", target = "records-list-heading") {
    setNotice(message);
    focus.current = target;
    setView({ kind: "list" });
  }

  return <div className="wallet records">
    {view.kind === "list" ? <Link className="wallet-back" href="/patient/wallet"><ArrowLeft aria-hidden="true" /><Text id="common.back_to_smart_wallet" /></Link>
      : <button className="wallet-back" id="record-detail-back" type="button" onClick={() => showList("", view.kind === "detail" ? `record-${view.id}` : "record-add")}>
        <ArrowLeft aria-hidden="true" /><Text id="wallet.back_to_medical_records" /></button>}
    {view.kind === "detail" && (selected ? <DocumentDetail key={selected.id} record={selected} service={service}
      removed={() => showList("Record removed.")} /> : <ErrorState><Text id="medicalRecords.this_record_is_no_longer_available" /></ErrorState>)}
    {view.kind === "add" && <Card className="wallet-section">
      <h2><Text id="wallet.add_document" /></h2>
      <p className="muted"><Text id="medicalRecords.choose_a_bundled_sample_to_try_a_simulated_upload" /></p>
      <DocumentForm service={service} close={() => showList("Add document cancelled.", "record-add")} saved={record => {
        setQuery("");
        setCategory("all");
        showList("Document added.", `record-${record.id}`);
      }} />
    </Card>}
    {view.kind === "list" && <>
      <p className="muted"><Text id="medicalRecords.browse_fictional_prescriptions_scans_and_reports_use_sample_information_only" /></p>
      <h2 id="records-list-heading" className="sr-only" tabIndex={-1}><Text id="medicalRecords.document_list" /></h2>
      <p role="status" className="wallet-feedback"><Label source={notice} /></p>
      {snapshot.status === "loading" && <Spinner label={copy("Loading records")} />}
      {snapshot.status === "error" && <div className="wallet-section">
        <ErrorState><Text id="medicalRecords.the_simulated_records_service_is_unavailable" /></ErrorState>
        <Button onClick={() => {
          focus.current = "records-list-heading";
          service.retry();
        }}><Text id="common.retry" /></Button>
      </div>}
      {snapshot.status === "ready" && <>
        <div className="record-toolbar">
          <Input label={copy("Search records")} type="search" value={query} placeholder={copy("Title, category or provider")}
            onChange={event => setQuery(event.target.value)} />
          <Select label={copy("Category filter")} value={category} onChange={event => setCategory(event.target.value as DocumentCategory | "all")}>
            <option value="all"><Text id="medicalRecords.all_records" /></option><CategoryOptions />
          </Select>
          <Button id="record-add" onClick={() => { setNotice(""); setView({ kind: "add" }); }}><Text id="medicalRecords.add_document" /></Button>
        </div>
        <Card className="record-panel">
          <p role="status" className="record-count muted">{copy("{count, plural, one {# record} other {# records}}", { count: displayed.length })}</p>
          {displayed.length ? <ul className="record-list" aria-label={copy("Documents")}>
            {displayed.map(record => <RecordRow key={record.id} record={record} open={() => {
              focus.current = "record-detail-back";
              setView({ kind: "detail", id: record.id });
            }} />)}
          </ul> : <div className="record-empty">
            <h3>{records.length ? copy("No matching records") : copy("No medical records yet")}</h3>
            <p className="muted">{records.length ? copy("Try a different search or category.") : copy("Add a sample document to get started.")}</p>
            {records.length > 0 && <Button variant="outline" onClick={() => {
              setQuery(""); setCategory("all"); document.getElementById("records-list-heading")?.focus();
            }}><Text id="common.clear_filters" /></Button>}
          </div>}
        </Card>
      </>}
      {diagnosticsEnabled && <details className="wallet-demo">
        <summary><Text id="medicalRecords.records_demo_options" /></summary>
        <div className="wallet-section">
          <Select label={copy("Simulated records view")} value={snapshot.mode} onChange={event => {
            setNotice(""); setQuery(""); setCategory("all"); service.open(event.target.value as RecordMode);
          }}>
            <option value="records"><Text id="medicalRecords.default_records" /></option>
            <option value="empty"><Text id="medicalRecords.empty_list" /></option>
            <option value="error"><Text id="recordsUI.simulated_service_failure" /></option>
          </Select>
          {snapshot.status === "ready" && <Button variant="outline" onClick={() => {
            service.failNextTransfer();
            setNotice("The next simulated upload will fail once.");
          }}><Text id="medicalRecords.fail_next_simulated_upload" /></Button>}
        </div>
      </details>}
    </>}
  </div>;
}
