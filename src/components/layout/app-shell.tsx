"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import {
  Activity, BatteryMedium, Bell, House, PanelLeftClose, PanelLeftOpen, UserRound, Wallet,
  Info, ChevronDown, SunMoon,
} from "lucide-react";
import { patientRoutes, routes } from "@/constants/routes";
import { IconButton } from "@/components/ui/primitives";
import { ThemeSelector } from "@/components/ui/theme-selector";

const icons = { Home: House, Monitoring: Activity, Battery: BatteryMedium, "Smart Wallet": Wallet, Profile: UserRound };

function Brand() {
  return <Link href="/" className="brand" aria-label="SmartCast AI">
    <svg width="38" height="38" viewBox="0 0 40 40" aria-hidden="true">
      <rect width="40" height="40" rx="12" fill="var(--action)" />
      <path d="M6 20H13L17 11L23 29L27 20H34" stroke="var(--on-action)" strokeWidth="3.3" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </svg>
    <span>SmartCast <b>AI</b></span>
  </Link>;
}

export function PageHeader({ title, patient, collapsed, toggle }: {
  title: string; patient: boolean; collapsed: boolean; toggle: () => void;
}) {
  return <header className="topbar">
    <div className="bar-inner">
      {patient ? <IconButton label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        className="collapse-toggle" aria-expanded={!collapsed} aria-controls="primary-nav" onClick={toggle}>
        {collapsed ? <PanelLeftOpen aria-hidden="true" /> : <PanelLeftClose aria-hidden="true" />}
      </IconButton> : <Brand />}
      <h1>{title}</h1>
      <div className="bar-tools">
        <span className="demo-label">Demo mode</span>
        {patient && <Link className="icon-button bell" aria-label="Notifications" href="/notifications">
          <Bell aria-hidden="true" />
        </Link>}
        {!patient && <Link className="icon-button" aria-label="Patient preview" href="/patient/dashboard"><House aria-hidden="true" /></Link>}
      </div>
    </div>
  </header>;
}

export function AppShell({children}: {children: ReactNode}) {
  const path = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const route = routes.find(item => item.href === path);
  const patient = path === "/" || route?.group === "patient" || route?.group === "shared";
  const title = path === "/" ? "Home" : route?.title ??
    (path === "/design-system" && process.env.NODE_ENV === "development" ? "Design system" : "Page not found");
  return <div className={patient ? "shell" + (collapsed ? " collapsed" : "") : "standalone"}>
    <a href="#main-content" className="skip">Skip to main content</a>
    {patient && <aside className="sidebar">
      <Brand />
      <nav aria-label="Patient" id="primary-nav">
        {patientRoutes.map(item => {
          const Icon = icons[item.title];
          const active = item.href === (path === "/" ? "/patient/dashboard" : path);
          return <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined}
            title={item.title}><Icon aria-hidden="true" /><span>{item.title}</span></Link>;
        })}
      </nav>
      <div className="side-theme">
        <p><SunMoon aria-hidden="true" />Appearance</p>
        <ThemeSelector />
      </div>
    </aside>}
    <div className="workspace">
      <PageHeader title={title} patient={patient} collapsed={collapsed} toggle={() => setCollapsed(!collapsed)} />
      <main id="main-content" tabIndex={-1}>
        {children}
        {!patient && <div className="standalone-theme"><ThemeSelector /></div>}
      </main>
      <footer>
        <div className="footnote"><Info aria-hidden="true" />
          <p>SmartCast AI is a monitoring prototype. All readings are simulated.
          Seek urgent medical assessment for concerning symptoms regardless of readings.</p>
        </div>
        <details className="preview-links">
          <summary>Demo pages <ChevronDown aria-hidden="true" /></summary>
          <div>
            <Link href="/patient/dashboard">Patient preview</Link>
            {routes.filter(item => item.group === "doctor" || (item.group === "public" && item.href !== "/"))
              .map(item => <Link key={item.href} href={item.href}>{item.title}</Link>)}
            {process.env.NODE_ENV === "development" && <Link href="/design-system">Design system</Link>}
          </div>
        </details>
      </footer>
    </div>
  </div>;
}
