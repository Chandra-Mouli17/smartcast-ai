"use client";

import Link from "next/link";
import { Bell, CalendarDays, Clipboard, FileText, HeartPulse, NotebookPen, WrapText } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button, Card, EmptyState, ErrorState, Input, Select, Spinner, StatusBadge } from "@/components/ui/primitives";
import { alertPath, appointmentPath, patientCarePath, patientProfilePath, patientReviewPath } from "@/constants/clinical-routes";
import { filterTimeline, timelineDefaults } from "@/services/clinical-timeline";
import { timelineCategories, type TimelineCategory, type TimelineEvent, type TimelineSource } from "@/types/clinical-timeline";
import { clinicianLabel } from "./care-history";
import { useClinicalDashboard } from "./clinical-workspace";
import { ClinicalTime, PatientDate, PatientDetail } from "./patient-display";

const icons = { notes: NotebookPen, treatment: Clipboard, cast: WrapText, symptoms: HeartPulse,
  records: FileText, alerts: Bell, followups: CalendarDays };
const sources: Record<TimelineSource, string> = {
  note: "Finalized clinical note", amendment: "Clinical note amendment", "treatment-revision": "Treatment revision",
  "cast-event": "Cast documentation", symptom: "Symptom diary", "medical-record": "Medical record metadata",
  "treatment-baseline": "Treatment baseline", alert: "Clinical alert fixture", "follow-up": "Follow-up schedule",
};

function sourceLink({ source, patientId, alertId, appointmentId }: TimelineEvent) {
  switch (source) {
    case "note": case "amendment":
      return { href: patientCarePath(patientId, "clinical-notes"), label: "Open Clinical Notes" };
    case "treatment-revision": case "cast-event": case "treatment-baseline":
      return { href: patientCarePath(patientId, "treatment"), label: "Open Treatment Management" };
    case "symptom":
      return { href: patientReviewPath(patientId, "symptoms"), label: "Open Symptom Review" };
    case "medical-record":
      return { href: patientReviewPath(patientId, "medical-records"), label: "Open Medical Records Review" };
    case "follow-up":
      if (appointmentId) return { href: appointmentPath(appointmentId), label: "Open appointment" };
      return { href: patientProfilePath(patientId) + "#patient-overview", label: "Open clinical profile" };
    case "alert":
      return alertId ? { href: alertPath(alertId), label: "Open alert detail" } : null;
  }
}

function TimelineItem({ event }: { event: TimelineEvent }) {
  const Icon = icons[event.category];
  const link = sourceLink(event);
  const { occurrence } = event;
  return <li>
    <details className="timeline-item">
      <summary><Icon aria-hidden="true" size={20} />
        <span><strong>{event.title}</strong><span className="muted">{timelineCategories[event.category]} · {event.origin}</span></span>
      </summary>
      <div className="review-card">
        <p>{event.summary}</p>
        <dl className="review-fields">
          <PatientDetail label="Occurrence">{occurrence?.precision === "instant" ? <ClinicalTime value={occurrence.value} precise /> :
            occurrence ? <><PatientDate value={occurrence.value} /> · Time not recorded</> : "Date not recorded"}</PatientDetail>
          <PatientDetail label="Recorded"><ClinicalTime value={event.recordedAt} precise /></PatientDetail>
          <PatientDetail label="Source">{sources[event.source]} · {event.scope}</PatientDetail>
          {event.actorId && <PatientDetail label="Clinician">{clinicianLabel(event.actorId)}</PatientDetail>}
        </dl>
        {link && <Link className="portal-back" href={link.href} prefetch={false}>{link.label}</Link>}
      </div>
    </details>
  </li>;
}

export function ClinicalTimeline({ patientId }: { patientId: string }) {
  const { service } = useClinicalDashboard();
  const timeline = service.timeline(patientId);
  const [filters, setFilters] = useState(timelineDefaults);
  const [scenario, setScenario] = useState("sample");
  const [loaded, setLoaded] = useState(false);
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    const timer = setTimeout(() => setLoaded(true), 280);
    return () => clearTimeout(timer);
  }, [scenario]);
  if (!timeline) return <Card className="portal-card">
    <ErrorState>Clinical timeline unavailable. An authorized care relationship is required.</ErrorState>
    <Link className="portal-back" href="/doctor/patients">Back to patient directory</Link>
  </Card>;

  function change(next: string) { setLoaded(false); setScenario(next); }
  const events = timeline.events;
  const rows = filterTimeline(events, filters);
  const groups = new Map<string, TimelineEvent[]>();
  for (const { event, day } of rows) {
    if (!groups.has(day)) groups.set(day, []);
    groups.get(day)!.push(event);
  }
  const invalidRange = !!filters.start && !!filters.end && filters.start > filters.end;
  return <div className="clinical-review care-workspace">
    <Link href={patientProfilePath(patientId) + "#patient-overview"} className="portal-back" prefetch={false}>Back to clinical profile</Link>
    <Link className="patient-jump" href={`/doctor/reports?patient=${patientId}`} prefetch={false}>Recovery report</Link>
    <Card className="review-card">
      <div className="clinical-intro"><div><h2 ref={title} tabIndex={-1}>{timeline.name}</h2>
        <p className="muted">{patientId} · Reviewing clinician {clinicianLabel(timeline.authorId)}</p></div>
        <StatusBadge tone="info">Simulated data · Session only</StatusBadge>
      </div>
    </Card>
    {!loaded ? <Card><Spinner label="Loading clinical timeline" /></Card> : scenario === "error" ?
      <Card className="review-card"><ErrorState>The clinical timeline is temporarily unavailable.</ErrorState>
        <Button variant="outline" onClick={() => { change("sample"); title.current?.focus(); }}>Retry</Button>
      </Card> : <>
        <Card className="review-card">
          <div className="review-fields">
            <Input label="Search events" type="search" value={filters.query}
              onChange={event => setFilters({ ...filters, query: event.target.value })} />
            <Select label="Event category" value={filters.category}
              onChange={event => setFilters({ ...filters, category: event.target.value as TimelineCategory | "all" })}>
              <option value="all">All events</option>
              {Object.entries(timelineCategories).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
            </Select>
            <Select label="Event order" value={filters.order}
              onChange={event => setFilters({ ...filters, order: event.target.value })}>
              <option value="newest">Newest first</option><option value="oldest">Oldest first</option>
            </Select>
            <Input label="From date" type="date" value={filters.start}
              onChange={event => setFilters({ ...filters, start: event.target.value })} />
            <Input label="Through date" type="date" value={filters.end}
              onChange={event => setFilters({ ...filters, end: event.target.value })} />
          </div>
          <div className="review-actions"><p role="status">{rows.length} of {events.length} events</p>
            <Button variant="outline" onClick={() => setFilters(timelineDefaults)}>Clear filters</Button></div>
          {invalidRange && <ErrorState>Choose an end date on or after the start date.</ErrorState>}
        </Card>
        {!events.length || !rows.length ? <Card><EmptyState title={events.length ? "No matching events" : "No clinical events"}>
          {events.length ? "Adjust the search or filters to see more events." : "Recorded events for this patient will appear here."}
        </EmptyState></Card> : [...groups].map(([day, entries]) =>
          <section key={day} className="timeline-group">
            <h3>{day ? <PatientDate value={day} /> : "Date not recorded"}</h3>
            <ol>{entries.map(event => <TimelineItem key={event.id} event={event} />)}</ol>
          </section>)}
      </>}
    <details className="clinical-demo"><summary>Timeline demo options</summary>
      <Select label="Timeline scenario" value={scenario} onChange={event => change(event.target.value)}>
        <option value="sample">Session and baseline data</option><option value="error">Simulated service failure</option>
      </Select>
    </details>
  </div>;
}
