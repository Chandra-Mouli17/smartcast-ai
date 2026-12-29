"use client";

import { diagnosticsEnabled } from "@/lib/diagnostics";
import { Text, useCopy, Label } from "@/components/ui/language-provider";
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
  "treatment-baseline": "Treatment baseline", alert: "Clinical alert entry", "follow-up": "Follow-up schedule",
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
  const copy = useCopy();
  const Icon = icons[event.category];
  const link = sourceLink(event);
  const { occurrence } = event;
  return <li>
    <details className="timeline-item">
      <summary><Icon aria-hidden="true" size={20} />
        <span><strong>{event.source === "note" || event.source === "medical-record" ? event.title : copy(event.title)}</strong><span className="muted"><Label source={timelineCategories[event.category]} /> · <Label source={event.origin} /></span></span>
      </summary>
      <div className="review-card">
        <p>{event.source === "amendment" && event.summary.startsWith("Amendment to ")
          ? copy("Amendment to {title}", { title: event.summary.slice(13) })
          : event.source === "note" || event.source === "cast-event" ? event.summary : copy(event.summary)}</p>
        <dl className="review-fields">
          <PatientDetail label={copy("Occurrence")}>{occurrence?.precision === "instant" ? <ClinicalTime value={occurrence.value} precise /> :
            occurrence ? <><PatientDate value={occurrence.value} /> · <Text id="recordsUI.time_not_recorded" /></> : copy("Date not recorded")}</PatientDetail>
          <PatientDetail label={copy("Recorded")}><ClinicalTime value={event.recordedAt} precise /></PatientDetail>
          <PatientDetail label={copy("Source")}><Label source={sources[event.source]} /> · <Label source={event.scope} /></PatientDetail>
          {event.actorId && <PatientDetail label={copy("Clinician")}>{clinicianLabel(event.actorId)}</PatientDetail>}
        </dl>
        {link && <Link className="portal-back" href={link.href} prefetch={false}><Label source={link.label} /></Link>}
      </div>
    </details>
  </li>;
}

export function ClinicalTimeline({ patientId }: { patientId: string }) {
  const copy = useCopy();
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
    <ErrorState><Text id="portalUI.clinical_timeline_unavailable_an_authorized_care_relationship_is_required" /></ErrorState>
    <Link className="portal-back" href="/doctor/patients"><Text id="common.back_to_patient_directory" /></Link>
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
    <Link href={patientProfilePath(patientId) + "#patient-overview"} className="portal-back" prefetch={false}><Text id="common.back_to_clinical_profile" /></Link>
    <Link className="patient-jump" href={`/doctor/reports?patient=${patientId}`} prefetch={false}><Text id="alerts.recovery_report" /></Link>
    <Card className="review-card">
      <div className="clinical-intro"><div><h2 ref={title} tabIndex={-1}>{timeline.name}</h2>
        <p className="muted">{patientId} · <Text id="alertUI.reviewing_clinician" /> {clinicianLabel(timeline.authorId)}</p></div>
        <StatusBadge tone="info"><Text id="recordsUI.simulated_data_session_only" /></StatusBadge>
      </div>
    </Card>
    {!loaded ? <Card><Spinner label={copy("Loading clinical timeline")} /></Card> : scenario === "error" ?
      <Card className="review-card"><ErrorState><Text id="portalUI.the_clinical_timeline_is_temporarily_unavailable" /></ErrorState>
        <Button variant="outline" onClick={() => { change("sample"); title.current?.focus(); }}><Text id="common.retry" /></Button>
      </Card> : <>
        <Card className="review-card">
          <div className="review-fields">
            <Input label={copy("Search events")} type="search" value={filters.query}
              onChange={event => setFilters({ ...filters, query: event.target.value })} />
            <Select label={copy("Event category")} value={filters.category}
              onChange={event => setFilters({ ...filters, category: event.target.value as TimelineCategory | "all" })}>
              <option value="all"><Text id="portalUI.all_events" /></option>
              {Object.entries(timelineCategories).map(([id, label]) => <option key={id} value={id}>{copy(label)}</option>)}
            </Select>
            <Select label={copy("Event order")} value={filters.order}
              onChange={event => setFilters({ ...filters, order: event.target.value })}>
              <option value="newest"><Text id="alerts.newest_first" /></option><option value="oldest"><Text id="alerts.oldest_first" /></option>
            </Select>
            <Input label={copy("From date")} type="date" value={filters.start}
              onChange={event => setFilters({ ...filters, start: event.target.value })} />
            <Input label={copy("Through date")} type="date" value={filters.end}
              onChange={event => setFilters({ ...filters, end: event.target.value })} />
          </div>
          <div className="review-actions"><p role="status">{copy("{count} of {total} events", { count: rows.length, total: events.length })}</p>
            <Button variant="outline" onClick={() => setFilters(timelineDefaults)}><Text id="common.clear_filters" /></Button></div>
          {invalidRange && <ErrorState><Text id="validation.choose_an_end_date_on_or_after_the_start_date" /></ErrorState>}
        </Card>
        {!events.length || !rows.length ? <Card><EmptyState title={events.length ? copy("No matching events") : copy("No clinical events")}>
          {events.length ? copy("Adjust the search or filters to see more events.") : copy("Recorded events for this patient will appear here.")}
        </EmptyState></Card> : [...groups].map(([day, entries]) =>
          <section key={day} className="timeline-group">
            <h3>{day ? <PatientDate value={day} /> : "Date not recorded"}</h3>
            <ol>{entries.map(event => <TimelineItem key={event.id} event={event} />)}</ol>
          </section>)}
      </>}
    {diagnosticsEnabled && <details className="clinical-demo"><summary><Text id="portalUI.timeline_demo_options" /></summary>
      <Select label={copy("Timeline scenario")} value={scenario} onChange={event => change(event.target.value)}>
        <option value="sample"><Text id="clinicalUI.session_and_baseline_data" /></option><option value="error"><Text id="recordsUI.simulated_service_failure" /></option>
      </Select>
    </details>}
  </div>;
}
