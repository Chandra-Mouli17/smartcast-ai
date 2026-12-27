"use client";

import Link from "next/link";
import { createContext, useContext, useEffect, useId, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Activity, Bell, CalendarDays, ClipboardList, LayoutDashboard, Settings, UserRound, UsersRound } from "lucide-react";
import { Brand } from "@/components/layout/brand";
import { ThemeMenu } from "@/components/layout/theme-menu";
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
  const { state, service } = useClinicalDashboard();
  const dialog = useRef<HTMLDialogElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const title = useId();
  const unread = state.status === "ready" ? state.data.unread : null;
  const notices = service.appointments.notices();
  const patientName = (id: string) => state.status === "ready" ? state.data.patients.find(patient => patient.patientId === id)?.name : undefined;
  return <>
    <IconButton ref={trigger} className="clinical-bell" label={unread === null ? "Notifications, count unavailable" : `Notifications, ${unread} unread`}
      onClick={() => { dialog.current?.showModal(); close.current?.focus(); }}>
      <Bell aria-hidden="true" />{unread !== null && <span aria-hidden="true">{unread}</span>}
    </IconButton>
    <dialog ref={dialog} aria-labelledby={title} className="clinical-notifications" onClose={() => trigger.current?.focus()}>
      <div className="clinical-panel-heading"><h2 id={title}>Notification previews</h2>
        <Button ref={close} variant="outline" onClick={() => dialog.current?.close()}>Close</Button>
      </div>
      <p className="muted">Simulated alerts. Reading a preview leaves acknowledgment and clinical review unchanged.</p>
      {notices.length > 0 && <details className="clinical-demo"><summary>Appointment notices · {notices.filter(item => !item.read).length} unread</summary>
        <ul className="clinical-list">{notices.map(item => <li key={item.id}>
          <strong>{item.title}</strong><div className="review-actions">
            <Link className="patient-jump" href={appointmentPath(item.appointmentId)} prefetch={false} onClick={() => dialog.current?.close()}>Open appointment</Link>
            {item.read ? <span>Read</span> : <Button variant="outline" onClick={() => {
              service.appointments.markRead(item.id);
              close.current?.focus();
            }}>Read appointment notice</Button>}
          </div>
        </li>)}</ul>
      </details>}
      {unread !== null && <div className="review-actions"><span role="status">{unread} unread</span>
        <Button variant="outline" disabled={!unread} onClick={() => { service.markRead(); close.current?.focus(); }}>Mark all as read</Button>
      </div>}
      {state.status !== "ready" ? <p>Notification previews are unavailable.</p> : !state.data.alertHistory.length ? <p>No notifications.</p>
        : <ul className="clinical-list">{state.data.alertHistory.map(alert => <li key={alert.id}>
          <AlertPreview alert={alert} patientName={patientName(alert.patientId) ?? alert.patientId} />
          <div className="review-actions">
          {alert.read ? <span className="muted" role="status">Read</span> : <>
            <span className="muted">Unread</span>
            <Button variant="outline" onClick={event => {
              const item = event.currentTarget.closest("li");
              if (service.markRead(alert.id)) item?.querySelector<HTMLElement>("h3")?.focus();
            }}>Mark as read</Button></>}
          <Link className="patient-jump" href={alertPath(alert.id)} prefetch={false} onClick={() => dialog.current?.close()}>View details</Link>
          </div>
        </li>)}</ul>}
    </dialog>
  </>;
}

const icons = [UsersRound, Activity, Bell, CalendarDays, ClipboardList, Settings, UserRound];

export function ClinicalWorkspace({ access, title, path, children }: {
  access: PortalSession; title: string; path: string; children: ReactNode;
}) {
  const { service: auth, session, setSession, reset } = useDemo();
  const router = useRouter();
  const [service] = useState(() => createClinicalDashboard(access, { isCurrent: () => auth.resolveSession(session) === access }));
  useEffect(() => { service.open("sample"); return service.dispose; }, [service]);

  return <Context.Provider value={service}>
    <div className="clinical-shell">
      <a href="#main-content" className="skip">Skip to main content</a>
      <header className="clinical-header">
        <Brand />
        <h1>{title}</h1>
        <div className="clinical-tools">
          <Notifications /><ThemeMenu />
          <details className="clinical-account">
            <summary><UserRound size={18} aria-hidden="true" /><span>{clinicianName}</span></summary>
            <div className="card">
              <p>Clinician {access.actor.id}</p>
              <StatusBadge tone="info">Verified demo doctor</StatusBadge>
              <Link className="btn outline" href="/doctor/profile">Profile</Link>
              <Button variant="outline" onClick={async () => {
                await auth.signOut(); setSession(null); router.replace("/doctor/sign-in");
              }}>Sign out of clinical demo</Button>
            </div>
          </details>
        </div>
      </header>
      <aside className="clinical-sidebar">
        <nav aria-label="Doctor">
          <Link href="/doctor/dashboard" aria-current={path === "/doctor/dashboard" ? "page" : undefined}>
            <LayoutDashboard aria-hidden="true" />Dashboard
          </Link>
          {clinicalRoutes.map(({ href, title: label }, index) => {
            const Icon = icons[index] ?? Settings;
            const patientArea = isClinicalPatientPath(path) || path === "/doctor/patient-view";
            const current = path === href ? "page" : href === "/doctor/patients" && patientArea ||
              href === "/doctor/alerts" && isClinicalAlertPath(path) ||
              href === "/doctor/appointments" && isAppointmentPath(path) ? "location" : undefined;
            return <Link key={href} href={href} prefetch={href === "/doctor/appointments" || href === "/doctor/reports" ? false : null} aria-current={current} data-secondary={index >= 5 || undefined}>
              <Icon aria-hidden="true" />{label}
            </Link>;
          })}
          <button type="button" data-secondary onClick={async () => {
            await auth.signOut(); setSession(null); router.replace("/doctor/sign-in");
          }}>Sign out</button>
        </nav>
      </aside>
      <main id="main-content" tabIndex={-1}>
        {children}
        <footer className="clinical-footer">
          <p>Fictional clinical data. Access controls and notifications are simulated.</p>
          <Link className="btn outline" href="/login">Choose a portal</Link>
          <Button variant="outline" onClick={() => { reset(); router.replace("/login"); }}>Reset demo</Button>
        </footer>
      </main>
    </div>
  </Context.Provider>;
}
