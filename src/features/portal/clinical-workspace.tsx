"use client";

import { Text, useCopy } from "@/components/ui/language-provider";
import Link from "next/link";
import { createContext, useContext, useEffect, useId, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Activity, Bell, CalendarDays, ClipboardList, LayoutDashboard, Settings, UserRound, UsersRound } from "lucide-react";
import { Brand } from "@/components/layout/brand";
import { ThemeMenu } from "@/components/layout/theme-menu";
import { LanguageMenu } from "@/components/ui/language-selector";
import { Button, IconButton, StatusBadge } from "@/components/ui/primitives";
import { alertPath, appointmentPath, clinicalRoutes, isAppointmentPath, isClinicalAlertPath, isClinicalPatientPath } from "@/constants/clinical-routes";
import { samples } from "@/data/mock/accounts";
import { useDemo } from "@/features/auth/session";
import { createClinicalDashboard } from "@/services/clinical-dashboard";
import type { PortalSession } from "@/types/portal-access";
import { AlertPreview } from "./dashboard";

const Context = createContext<ReturnType<typeof createClinicalDashboard> | null>(null);
export const clinicianName = samples.professional.name;

export function useClinicalDashboard() {
  const service = useContext(Context);
  if (!service) throw new Error("Clinical workspace is missing.");
  return { service, state: useSyncExternalStore(service.subscribe, service.snapshot, service.snapshot) };
}

function Notifications() {
  const copy = useCopy();
  const { state, service } = useClinicalDashboard();
  const dialog = useRef<HTMLDialogElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const title = useId();
  const unread = state.status === "ready" ? state.data.unread : null;
  const notices = service.appointments.notices();
  const patientName = (id: string) => state.status === "ready" ? state.data.patients.find(patient => patient.patientId === id)?.name : undefined;
  return <>
    <IconButton ref={trigger} className="clinical-bell" label={unread === null ? copy("Notifications, count unavailable") : copy("Notifications, {count} unread", {count:unread})}
      onClick={() => { dialog.current?.showModal(); close.current?.focus(); }}>
      <Bell aria-hidden="true" />{unread !== null && <span aria-hidden="true">{unread}</span>}
    </IconButton>
    <dialog ref={dialog} aria-labelledby={title} className="clinical-notifications" onClose={() => trigger.current?.focus()}>
      <div className="clinical-panel-heading"><h2 id={title}><Text id="alerts.notification_previews" /></h2>
        <Button ref={close} variant="outline" onClick={() => dialog.current?.close()}><Text id="common.close" /></Button>
      </div>
      <p className="muted"><Text id="alerts.simulated_alerts_reading_a_preview_leaves_acknowledgment_and_clinical_review_unchanged" /></p>
      {notices.length > 0 && <details className="clinical-demo"><summary><Text id="alerts.appointment_notices" /> · {copy("{count} unread", {count:notices.filter(item => !item.read).length})}</summary>
        <ul className="clinical-list">{notices.map(item => <li key={item.id}>
          <strong>{copy(item.title)}</strong><div className="review-actions">
            <Link className="patient-jump" href={appointmentPath(item.appointmentId)} prefetch={false} onClick={() => dialog.current?.close()}><Text id="alerts.open_appointment" /></Link>
            {item.read ? <span><Text id="common.read" /></span> : <Button variant="outline" onClick={() => {
              service.appointments.markRead(item.id);
              close.current?.focus();
            }}><Text id="alerts.read_appointment_notice" /></Button>}
          </div>
        </li>)}</ul>
      </details>}
      {unread !== null && <div className="review-actions"><span role="status">{copy("{count} unread", {count:unread})}</span>
        <Button variant="outline" disabled={!unread} onClick={() => { service.markRead(); close.current?.focus(); }}><Text id="alerts.mark_all_as_read" /></Button>
      </div>}
      {state.status !== "ready" ? <p><Text id="alerts.notification_previews_are_unavailable" /></p> : !state.data.alertHistory.length ? <p><Text id="alerts.no_notifications" /></p>
        : <ul className="clinical-list">{state.data.alertHistory.map(alert => <li key={alert.id}>
          <AlertPreview alert={alert} patientName={patientName(alert.patientId) ?? alert.patientId} />
          <div className="review-actions">
          {alert.read ? <span className="muted" role="status"><Text id="common.read" /></span> : <>
            <span className="muted"><Text id="common.unread" /></span>
            <Button variant="outline" onClick={event => {
              const item = event.currentTarget.closest("li");
              if (service.markRead(alert.id)) item?.querySelector<HTMLElement>("h3")?.focus();
            }}><Text id="alerts.mark_as_read" /></Button></>}
          <Link className="patient-jump" href={alertPath(alert.id)} prefetch={false} onClick={() => dialog.current?.close()}><Text id="common.view_details" /></Link>
          </div>
        </li>)}</ul>}
    </dialog>
  </>;
}

const icons = [UsersRound, Activity, Bell, CalendarDays, ClipboardList, Settings, UserRound];

export function ClinicalWorkspace({ access, title, path, children }: {
  access: PortalSession; title: string; path: string; children: ReactNode;
}) {
  const copy = useCopy();
  const { service: auth, session, setSession, reset } = useDemo();
  const router = useRouter();
  const [service] = useState(() => createClinicalDashboard(access, { isCurrent: () => auth.resolveSession(session) === access }));
  useEffect(() => { service.open("sample"); return service.dispose; }, [service]);

  return <Context.Provider value={service}>
    <div className="clinical-shell">
      <a href="#main-content" className="skip"><Text id="common.skip_to_main_content" /></a>
      <header className="clinical-header">
        <Brand />
        <h1>{copy(title)}</h1>
        <div className="clinical-tools">
          <Notifications /><LanguageMenu /><ThemeMenu />
          <details className="clinical-account">
            <summary><UserRound size={18} aria-hidden="true" /><span>{clinicianName}</span></summary>
            <div className="card">
              <p><Text id="doctor.clinician" /> {access.actor.id}</p>
              <StatusBadge tone="info"><Text id="doctor.verified_demo_doctor" /></StatusBadge>
              <Link className="btn outline" href="/doctor/profile"><Text id="common.profile" /></Link>
              <Button variant="outline" onClick={async () => {
                await auth.signOut(); setSession(null); router.replace("/doctor/sign-in");
              }}><Text id="doctor.sign_out_of_clinical_demo" /></Button>
            </div>
          </details>
        </div>
      </header>
      <aside className="clinical-sidebar">
        <nav aria-label={copy("Doctor")}>
          <Link href="/doctor/dashboard" aria-current={path === "/doctor/dashboard" ? "page" : undefined}>
            <LayoutDashboard aria-hidden="true" /><Text id="doctor.dashboard" />
          </Link>
          {clinicalRoutes.map(({ href, title: label }, index) => {
            const Icon = icons[index] ?? Settings;
            const patientArea = isClinicalPatientPath(path) || path === "/doctor/patient-view";
            const current = path === href ? "page" : href === "/doctor/patients" && patientArea ||
              href === "/doctor/alerts" && isClinicalAlertPath(path) ||
              href === "/doctor/appointments" && isAppointmentPath(path) ? "location" : undefined;
            return <Link key={href} href={href} prefetch={href === "/doctor/appointments" || href === "/doctor/reports" ? false : null} aria-current={current} data-secondary={index >= 5 || undefined}>
              <Icon aria-hidden="true" />{copy(label)}
            </Link>;
          })}
          <button type="button" data-secondary onClick={async () => {
            await auth.signOut(); setSession(null); router.replace("/doctor/sign-in");
          }}><Text id="common.sign_out" /></button>
        </nav>
      </aside>
      <main id="main-content" tabIndex={-1}>
        {children}
        <footer className="clinical-footer">
          <p><Text id="doctor.fictional_clinical_data_access_controls_and_notifications_are_simulated" /></p>
          <Link className="btn outline" href="/login"><Text id="authentication.choose_a_portal" /></Link>
          <Button variant="outline" onClick={() => { reset(); router.replace("/login"); }}><Text id="common.reset_demo" /></Button>
        </footer>
      </main>
    </div>
  </Context.Provider>;
}
