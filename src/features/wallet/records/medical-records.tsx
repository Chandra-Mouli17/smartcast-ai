"use client";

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
  const Icon = record.attachment?.format === "JPEG" || record.attachment?.format === "PNG" ? FileImage : FileText;
  return <li>
    <button className="record-row" type="button" onClick={open} id={`record-${record.id}`}>
      <span className="wallet-icon"><Icon aria-hidden="true" /></span>
      <span>
        <strong>{record.title}</strong>
        <span className="record-labels muted">
          <span>{documentCategories[record.category]}</span>
          <time dateTime={record.documentDate}>{dateLabel(record.documentDate)}</time>
          <span>{record.source}</span>
        </span>
      </span>
      <ChevronRight size={18} aria-hidden="true" />
    </button>
  </li>;
}

export function MedicalRecords() {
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
    {view.kind === "list" ? <Link className="wallet-back" href="/patient/wallet"><ArrowLeft aria-hidden="true" />Back to Smart Wallet</Link>
      : <button className="wallet-back" id="record-detail-back" type="button" onClick={() => showList("", view.kind === "detail" ? `record-${view.id}` : "record-add")}>
        <ArrowLeft aria-hidden="true" />Back to medical records</button>}
    {view.kind === "detail" && (selected ? <DocumentDetail key={selected.id} record={selected} service={service}
      removed={() => showList("Record removed.")} /> : <ErrorState>This record is no longer available.</ErrorState>)}
    {view.kind === "add" && <Card className="wallet-section">
      <h2>Add document</h2>
      <p className="muted">Choose a bundled sample to try a simulated upload.</p>
      <DocumentForm service={service} close={() => showList("Add document cancelled.", "record-add")} saved={record => {
        setQuery("");
        setCategory("all");
        showList("Document added.", `record-${record.id}`);
      }} />
    </Card>}
    {view.kind === "list" && <>
      <p className="muted">Browse fictional prescriptions, scans and reports. Use sample information only.</p>
      <h2 id="records-list-heading" className="sr-only" tabIndex={-1}>Document list</h2>
      <p role="status" className="wallet-feedback">{notice}</p>
      {snapshot.status === "loading" && <Spinner label="Loading records" />}
      {snapshot.status === "error" && <div className="wallet-section">
        <ErrorState>The simulated records service is unavailable.</ErrorState>
        <Button onClick={() => {
          focus.current = "records-list-heading";
          service.retry();
        }}>Retry</Button>
      </div>}
      {snapshot.status === "ready" && <>
        <div className="record-toolbar">
          <Input label="Search records" type="search" value={query} placeholder="Title, category or provider"
            onChange={event => setQuery(event.target.value)} />
          <Select label="Category filter" value={category} onChange={event => setCategory(event.target.value as DocumentCategory | "all")}>
            <option value="all">All Records</option><CategoryOptions />
          </Select>
          <Button id="record-add" onClick={() => { setNotice(""); setView({ kind: "add" }); }}>Add Document</Button>
        </div>
        <Card className="record-panel">
          <p role="status" className="record-count muted">{displayed.length} {displayed.length === 1 ? "record" : "records"}</p>
          {displayed.length ? <ul className="record-list" aria-label="Documents">
            {displayed.map(record => <RecordRow key={record.id} record={record} open={() => {
              focus.current = "record-detail-back";
              setView({ kind: "detail", id: record.id });
            }} />)}
          </ul> : <div className="record-empty">
            <h3>{records.length ? "No matching records" : "No medical records yet"}</h3>
            <p className="muted">{records.length ? "Try a different search or category." : "Add a bundled sample to start this demo list."}</p>
            {records.length > 0 && <Button variant="outline" onClick={() => {
              setQuery(""); setCategory("all"); document.getElementById("records-list-heading")?.focus();
            }}>Clear filters</Button>}
          </div>}
        </Card>
      </>}
      <details className="wallet-demo">
        <summary>Records demo options</summary>
        <div className="wallet-section">
          <Select label="Simulated records view" value={snapshot.mode} onChange={event => {
            setNotice(""); setQuery(""); setCategory("all"); service.open(event.target.value as RecordMode);
          }}>
            <option value="records">Default records</option>
            <option value="empty">Empty list</option>
            <option value="error">Simulated service failure</option>
          </Select>
          {snapshot.status === "ready" && <Button variant="outline" onClick={() => {
            service.failNextTransfer();
            setNotice("The next simulated upload will fail once.");
          }}>Fail next simulated upload</Button>}
        </div>
      </details>
    </>}
  </div>;
}
