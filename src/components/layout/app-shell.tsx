"use client";

import { diagnosticsEnabled } from "@/lib/diagnostics";
import { Text, useCopy } from "@/components/ui/language-provider";
import Link from "next/link";
import { Brand } from "./brand";
import { PatientAccessMessage } from "@/features/portal/portal";
import { useDemo } from "@/features/auth/session";
import { AuthFrame } from "@/features/auth/flow";
import { DeviceControls } from "@/features/device/demo";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import {
  Activity, BatteryMedium, Bell, House, PanelLeftClose, PanelLeftOpen, UserRound, Wallet,
  Info, ChevronDown, SunMoon,
} from "lucide-react";
import { pageTitle, patientRoutes, routes } from "@/constants/routes";
import { isAppointmentPath, isClinicalAlertPath, isClinicalPatientPath } from "@/constants/clinical-routes";
import { IconButton } from "@/components/ui/primitives";
import { ThemeSelector } from "@/components/ui/theme-selector";
import { LanguageMenu } from "@/components/ui/language-selector";

const icons = { Home: House, Monitoring: Activity, Battery: BatteryMedium, "Smart Wallet": Wallet, Profile: UserRound };

export function PageHeader({ title, patient, collapsed, toggle, wallet }: {
  title: string; patient: boolean; collapsed: boolean; toggle: () => void; wallet: boolean;
}) {
  const copy = useCopy();
  return <header className="topbar">
    <div className="bar-inner">
      {patient ? <IconButton label={collapsed ? copy("Expand sidebar") : copy("Collapse sidebar")}
        className="collapse-toggle" aria-expanded={!collapsed} aria-controls="primary-nav" onClick={toggle}>
        {collapsed ? <PanelLeftOpen aria-hidden="true" /> : <PanelLeftClose aria-hidden="true" />}
      </IconButton> : <Brand />}
      <h1>{title}</h1>
      <div className="bar-tools">
        {patient && <LanguageMenu />}
        {patient && <Link className="icon-button bell" aria-label={copy("Notifications")} href="/notifications" prefetch={wallet ? false : null}>
          <Bell aria-hidden="true" />
        </Link>}
        {!patient && <Link className="icon-button" aria-label={copy("Patient preview")} href="/patient/dashboard"><House aria-hidden="true" /></Link>}
      </div>
    </div>
  </header>;
}

export function AppShell({children}: {children: ReactNode}) {
  const copy = useCopy();
  const path = usePathname();
  const { access, sessionExpired } = useDemo();
  const [collapsed, setCollapsed] = useState(false);
  const title = pageTitle(path);
  const tabTitle = path === "/" ? "SmartCast AI | " + copy("Cast monitoring") : copy(title) + " | SmartCast AI";
  useEffect(() => {
    // Next.js can replace the server title after hydration or a client navigation.
    const updateTitle = () => {
      if (document.title !== tabTitle) document.title = tabTitle;
    };
    const observer = new MutationObserver(updateTitle);
    observer.observe(document.head, { childList: true, subtree: true, characterData: true });
    updateTitle();
    return () => observer.disconnect();
  }, [tabTitle, path]);
  if (path === "/" || path === "/patient/records" || path === "/doctor/records") return children;

  const route = routes.find(item => item.href === path);
  if (route?.group === "public") return <AuthFrame>{children}</AuthFrame>;
  if (route?.group === "doctor" || isClinicalPatientPath(path) || isClinicalAlertPath(path) || isAppointmentPath(path)) return children;
  const patient = route?.group === "patient" || route?.group === "shared" || route?.group === "wallet";
  if (patient && (sessionExpired || (access && (access.actor.role !== "patient" || access.actor.status !== "active")))) {
    return <PatientAccessMessage expired={sessionExpired} />;
  }
  const wallet = path === "/patient/wallet" || route?.group === "wallet";
  return <div className={patient ? "shell" + (collapsed ? " collapsed" : "") : "standalone"}>
    <a href="#main-content" className="skip"><Text id="common.skip_to_main_content" /></a>
    {patient && <aside className="sidebar">
      <Brand />
      <nav aria-label={copy("Patient")} id="primary-nav">
        {patientRoutes.map(item => {
          const Icon = icons[item.title];
          const active = item.href === path || (item.href === "/patient/wallet" && route?.group === "wallet");
          const devicePage = item.href === "/patient/dashboard" || item.href === "/patient/monitoring" || item.href === "/patient/battery";
          return <Link key={item.href} href={item.href} prefetch={item.href === "/patient/monitoring" || item.href === "/patient/wallet" || (wallet && devicePage) ? false : null}
            aria-current={item.href === path ? "page" : active ? "location" : undefined}
            title={copy(item.title)}><Icon aria-hidden="true" /><span>{copy(item.title)}</span></Link>;
        })}
      </nav>
      <div className="side-theme">
        <p><SunMoon aria-hidden="true" /><Text id="common.appearance" /></p>
        <ThemeSelector />
      </div>
    </aside>}
    <div className="workspace">
      <PageHeader title={copy(title)} patient={patient} wallet={wallet} collapsed={collapsed} toggle={() => setCollapsed(!collapsed)} />
      <main id="main-content" tabIndex={-1}>
        {children}
        {!patient && <div className="standalone-theme"><ThemeSelector /></div>}
      </main>
      <footer>
        <div className="footnote"><Info aria-hidden="true" />
          <p>{copy("SmartCast AI prototype · Fictional records and simulated readings. Seek urgent care for concerning symptoms.")}</p>
        </div>
        {diagnosticsEnabled && <details className="preview-links">
          <summary><Text id="common.demo_pages" /> <ChevronDown aria-hidden="true" /></summary>
          <div>
            <Link href="/patient/dashboard"><Text id="common.patient_preview" /></Link>
            {routes.filter(item => item.href === "/doctor/dashboard" || item.href === "/login" || item.href === "/register")
              .map(item => <Link key={item.href} href={item.href}>{copy(item.title)}</Link>)}
            {process.env.NODE_ENV === "development" && <Link href="/design-system">{copy("Design system")}</Link>}
          </div>
          {patient && <DeviceControls />}
        </details>}
      </footer>
    </div>
  </div>;
}
