"use client";

import { diagnosticsEnabled } from "@/lib/diagnostics";
import { Text, useCopy, useDisplayLocale } from "@/components/ui/language-provider";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Button, Card, EmptyState, ErrorState, Input, Select, Spinner, StatusBadge } from "@/components/ui/primitives";
import { appointmentPath, patientProfilePath } from "@/constants/clinical-routes";
import { appointmentSummary, localDay } from "@/services/appointments";
import { appointmentStates, appointmentTypes, type Appointment } from "@/types/appointments";
import { useClinicalDashboard, clinicianName } from "./clinical-workspace";
import { AppointmentDenied } from "./appointment-detail";
import { AppointmentEditor } from "./appointment-editor";
import { ClinicalTime } from "./patient-display";
import "./appointments.css";

const defaults = { search: "", type: "", status: "", from: "", through: "" };

const dayKey = (date: Date) => localDay(date.toISOString());

function Calendar({ selected, setSelected, rows }: { selected: string; setSelected: (day: string) => void; rows: Appointment[] }) {
  const copy = useCopy();
  const locale = useDisplayLocale();
  const dateLabel = new Intl.DateTimeFormat(locale, { dateStyle: "full" });
  const monthLabel = new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" });
  const weekday = new Intl.DateTimeFormat(locale, { weekday: "short", timeZone: "UTC" });
  const grid = useRef<HTMLDivElement>(null);
  const current = new Date(selected + "T12:00:00");
  const year = current.getFullYear();
  const month = current.getMonth();
  const first = new Date(year, month, 1, 12);
  const length = new Date(year, month + 1, 0).getDate();
  function move(offset: number) {
    const date = new Date(current);
    date.setDate(date.getDate() + offset);
    setSelected(dayKey(date));
    requestAnimationFrame(() => grid.current?.querySelector<HTMLButtonElement>('[aria-pressed="true"]')?.focus());
  }
  return <Card className="review-card">
    <div className="clinical-section-heading">
      <Button variant="outline" onClick={() => setSelected(dayKey(new Date(year, month - 1, 1, 12)))}><Text id="appointments.previous_month" /></Button>
      <h3 aria-live="polite">{monthLabel.format(first)}</h3>
      <Button variant="outline" onClick={() => setSelected(dayKey(new Date(year, month + 1, 1, 12)))}><Text id="appointments.next_month" /></Button>
    </div>
    <div className="appointment-calendar" ref={grid} role="group" aria-label={copy("Select agenda date")}>
      {Array.from({length: 7}, (_, index) => <span key={index}>{weekday.format(Date.UTC(2026, 0, 5 + index))}</span>)}
      {Array.from({ length }, (_, index) => {
        const date = new Date(year, month, index + 1, 12);
        const key = dayKey(date);
        const count = rows.filter(row => localDay(row.startsAt) === key).length;
        return <button type="button" key={key} aria-pressed={selected === key} tabIndex={selected === key ? 0 : -1}
          aria-label={dateLabel.format(date) + " · " + copy("{count} appointments", {count})}
          style={index === 0 ? { gridColumnStart: (first.getDay() + 6) % 7 + 1 } : undefined}
          onClick={() => setSelected(key)} onKeyDown={event => {
            const steps: Record<string, number> = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 7, ArrowUp: -7 };
            const step = steps[event.key];
            if (step) { event.preventDefault(); move(step); }
          }}>{index + 1}{count > 0 && <small>{count}</small>}</button>;
      })}
    </div>
  </Card>;
}

export function AppointmentCenter() {
  const copy = useCopy();
  const { service, state } = useClinicalDashboard();
  const selected = useSearchParams().getAll("patient");
  const patient = selected[0] ?? "";
  const profile = patient ? service.patientProfile(patient) : null;
  if (selected.length > 1 || (selected.length && !profile) || state.status === "denied") return <AppointmentDenied />;
  return <div className="clinical-review care-workspace">
    {profile && <Link className="portal-back" href={patientProfilePath(patient)} prefetch={false}><Text id="common.back_to_clinical_profile" /></Link>}
    <div className="clinical-intro"><div><h2>{profile ? copy("Patient appointment history") : copy("Appointment Center")}</h2>
      <p>{profile && profile.patient.name + " · " + patient + " · "}{clinicianName}</p></div>
      <StatusBadge tone="info"><Text id="appointments.simulated_availability_session_only" /></StatusBadge>
    </div>
    {state.status === "ready" ? <Agenda key={patient} patient={patient} /> :
      state.status === "loading" ? <Spinner label={copy("Loading appointments")} /> :
        <Card className="review-card"><ErrorState><Text id="appointments.appointment_service_temporarily_unavailable" /></ErrorState>
          <Button onClick={service.retry}><Text id="common.retry" /></Button></Card>}
    {diagnosticsEnabled && <details className="clinical-demo"><summary><Text id="appointments.appointment_demo_options" /></summary>
      <Select label={copy("Appointment scenario")} value={state.mode} onChange={event => service.open(event.target.value as typeof state.mode)}>
        <option value="sample"><Text id="common.session_data" /></option><option value="empty"><Text id="appointments.empty_schedule" /></option><option value="error"><Text id="common.simulated_failure" /></option>
      </Select>
    </details>}
  </div>;
}

function Agenda({ patient }: { patient: string }) {
  const copy = useCopy();
  const { service, state } = useClinicalDashboard();
  const router = useRouter();
  const dateLabel = new Intl.DateTimeFormat(useDisplayLocale(), { dateStyle: "full" });
  const [calendar, setCalendar] = useState(!patient);
  const [day, setDay] = useState(() => dayKey(service.appointments.now()));
  const [filters, setFilters] = useState(defaults);
  const [editing, setEditing] = useState(false);
  const form = useRef<HTMLHeadingElement>(null);
  const create = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (editing) form.current?.focus(); }, [editing]);
  if (state.status !== "ready") return null;
  const patients = state.data.patients;
  const name = (id: string) => patients.find(item => item.patientId === id)?.name ?? "";
  const rows = state.mode === "sample" ? service.appointments.rows(patient || undefined) : [];
  const metrics = appointmentSummary(rows, service.appointments.now());
  const term = filters.search.trim().toLowerCase();
  const matches = rows.filter(row => [name(row.patientId), row.patientId].some(text => text.toLowerCase().includes(term))
    && (!filters.type || row.type === filters.type) && (!filters.status || row.status === filters.status)
    && (!filters.from || localDay(row.startsAt) >= filters.from) && (!filters.through || localDay(row.startsAt) <= filters.through));
  const visible = calendar ? matches.filter(row => localDay(row.startsAt) === day) : matches;
  const update = (field: keyof typeof filters) => (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setFilters({ ...filters, [field]: event.target.value });
  return <>
    <dl className="clinical-metrics">{([["Today", metrics.today], ["Upcoming", metrics.upcoming],
      ["Pending requests", metrics.pending], ["Completed", metrics.completed], ["Follow-up required", metrics.followUps]] as const)
      .map(([label, count]) => <Card key={label}><dt>{copy(label)}</dt><dd>{count}</dd></Card>)}</dl>
    {editing ? <Card className="review-card"><h3 tabIndex={-1} ref={form}><Text id="appointments.create_appointment" /></h3>
      <AppointmentEditor action="create" patientId={patient} patients={patients.filter(row => !patient || row.patientId === patient)}
        service={service.appointments} finish={id => router.push(appointmentPath(id))}
        close={() => { setEditing(false); requestAnimationFrame(() => create.current?.focus()); }} />
    </Card> : <div className="review-actions">
      <Button aria-pressed={calendar} variant={calendar ? "primary" : "outline"} onClick={() => setCalendar(true)}><Text id="appointments.calendar_view" /></Button>
      <Button aria-pressed={!calendar} variant={!calendar ? "primary" : "outline"} onClick={() => setCalendar(false)}><Text id="appointments.list_view" /></Button>
      <Button variant="outline" onClick={() => { setCalendar(true); setDay(dayKey(service.appointments.now())); }}><Text id="common.today" /></Button>
      {patients.length > 0 && <Button ref={create} onClick={() => setEditing(true)}><Text id="appointments.create_appointment" /></Button>}
    </div>}
    <Card className="review-card">
      <div className="review-fields">
        <Input label={copy("Search patients")} type="search" value={filters.search} onChange={update("search")} />
        <Select label={copy("Appointment type")} value={filters.type} onChange={update("type")}>
          <option value=""><Text id="common.all_types" /></option>{appointmentTypes.map(type => <option key={type} value={type}>{copy(type)}</option>)}
        </Select>
        <Select label={copy("Status")} value={filters.status} onChange={update("status")}>
          <option value=""><Text id="common.all_statuses" /></option>{appointmentStates.map(status => <option key={status} value={status}>{copy(status)}</option>)}
        </Select>
        <Input type="date" label={copy("From date")} value={filters.from} onChange={update("from")} />
        <Input type="date" label={copy("Through date")} value={filters.through} onChange={update("through")} />
      </div>
      <div className="review-actions"><p role="status">{copy("{count} of {total} appointments", {count:matches.length,total:rows.length})}</p>
        <Button variant="outline" onClick={() => setFilters(defaults)}><Text id="common.clear_filters" /></Button></div>
      {filters.from && filters.through && filters.from > filters.through && <ErrorState><Text id="validation.choose_an_end_date_on_or_after_the_start_date" /></ErrorState>}
    </Card>
    {calendar && <Calendar selected={day} setSelected={setDay} rows={matches} />}
    <h3>{calendar ? copy("Agenda") + " · " + dateLabel.format(new Date(day + "T12:00:00")) : copy("Appointment list")}</h3>
    {visible.length ? <ul className="review-records">{visible.map(row => <li key={row.id} className="card review-card">
      <strong>{name(row.patientId)} · {row.patientId}</strong><p>{copy(row.type)} · {copy(row.status)}</p>
      {row.requiresFollowUp && <p><Text id="appointments.follow_up_required" /></p>}
      <p><ClinicalTime value={row.startsAt} /> · {copy(row.mode)}</p>
      <Link className="patient-jump" href={appointmentPath(row.id)} prefetch={false}><Text id="common.view_appointment" /></Link>
    </li>)}</ul> : <Card><EmptyState title={!rows.length ? copy("No appointments") : !matches.length ? copy("No matching appointments") : copy("No appointments this day")}>
      {rows.length ? copy("Choose another date or adjust the filters.") : copy("This schedule is empty.")}
    </EmptyState></Card>}
  </>;
}
