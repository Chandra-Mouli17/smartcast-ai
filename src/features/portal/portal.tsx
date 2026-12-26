"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import type { ReactNode } from "react";
import { ArrowLeft, ShieldCheck, Stethoscope, UserRound } from "lucide-react";
import { Brand } from "@/components/layout/brand";
import { ThemeMenu } from "@/components/layout/theme-menu";
import { Button, Card, StatusBadge } from "@/components/ui/primitives";
import { getRoute } from "@/constants/routes";
import { careRelationships, demoPatient } from "@/data/mock/portal-accounts";
import { SessionControls, useDemo } from "@/features/auth/session";
import { authorize } from "@/services/portal-access";
import "./portal.css";

function PortalFrame({ title, clinical = false, children }: { title: string; clinical?: boolean; children: ReactNode }) {
  return <div className="auth-frame portal-frame">
    <a href="#main-content" className="skip">Skip to main content</a>
    <header>
      <Brand />
      <div className="portal-tools">
        <StatusBadge tone="info">{clinical ? "Clinical demo" : "Patient demo"}</StatusBadge>
        <ThemeMenu />
      </div>
    </header>
    <main id="main-content" tabIndex={-1}>
      <h1>{title}</h1>
      {children}
    </main>
    <footer>Fictional demo data. Access controls are simulated.</footer>
  </div>;
}

function AccessMessage({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return <Card className="portal-card">
    <ShieldCheck className="portal-icon" aria-hidden="true" />
    <h2>{title}</h2>
    <p>{description}</p>
    <div className="portal-actions">{children}</div>
  </Card>;
}

export function PatientAccessMessage({ expired }: { expired: boolean }) {
  const { setSession } = useDemo();
  return <PortalFrame title="Patient Portal">
    {expired ? <AccessMessage title="Demo session expired" description="Sign in again or open a fresh public preview.">
      <Link className="btn primary" href="/patient/sign-in">Patient sign-in</Link>
      <Button variant="outline" onClick={() => setSession(null)}>Open public patient demo</Button>
    </AccessMessage> : <AccessMessage title="Access denied" description="This account cannot use the Patient Portal. Your clinical identity remains active.">
      <Link className="btn primary" href="/doctor/dashboard">Return to Doctor Portal</Link>
      <Link className="btn outline" href="/patient/sign-in">Use a patient account</Link>
    </AccessMessage>}
  </PortalFrame>;
}

export function DoctorLayout({ children }: { children: ReactNode }) {
  const path = usePathname();
  const title = getRoute(path === "/doctor/patient-view" ? "/doctor/patient-view" : "/doctor/dashboard").title;
  const { access, sessionExpired } = useDemo();
  const decision = authorize(access, { permission: "doctor.enter" });
  const actor = access?.actor;
  return <PortalFrame title={title} clinical>
    {sessionExpired || decision === "expired" || decision === "sign-in" ? <AccessMessage
      title={sessionExpired || decision === "expired" ? "Demo session expired" : "Doctor sign-in required"}
      description="Use an approved clinical demo account to open this portal.">
      <Link className="btn primary" href="/doctor/sign-in">Doctor sign-in</Link>
      <Link className="btn outline" href="/login">Choose a portal</Link>
    </AccessMessage> : decision !== "allowed" ? <>
      <AccessMessage title="Access denied" description={
        actor?.role !== "doctor" ? "A patient account cannot use the clinical portal." :
        actor.verification === "pending" ? "Demo request pending. An approved clinical demo account is required." :
        "This clinical demo account is suspended."
      }>
        <Link className="btn primary" href="/doctor/sign-in">Use another doctor account</Link>
        {actor?.role === "patient" && <Link className="btn outline" href="/patient/dashboard" prefetch={false}>Return to Patient Portal</Link>}
      </AccessMessage>
      {actor?.role === "doctor" && <SessionControls doctor />}
    </> : <>
      <nav aria-label="Doctor" className="portal-nav">
        <Link className="btn outline" href="/doctor/dashboard" aria-current={path === "/doctor/dashboard" ? "page" : undefined}>
          <Stethoscope size={18} aria-hidden="true" />Clinical home
        </Link>
        <Link className="btn outline" href="/login">Choose a portal</Link>
      </nav>
      {children}
      <SessionControls doctor />
    </>}
  </PortalFrame>;
}

export function DoctorDashboard() {
  const { access } = useDemo();
  const assigned = careRelationships.filter(({ patientId }) => authorize(access, {
    permission: "patient-view.read", patientId, surface: "patient-view",
  }, careRelationships) === "allowed");
  return <Card className="portal-card">
    <h2>Clinical demo</h2>
    <p>Use the assigned sample to check read-only access. Clinical tools and patient records will be introduced in a later phase.</p>
    {assigned.map(({ patientId }) => <Link className="btn outline" key={patientId}
      href={"/doctor/patient-view?patient=" + encodeURIComponent(patientId)}>
      <UserRound size={18} aria-hidden="true" />Open assigned sample
    </Link>)}
    {!assigned.length && <p className="muted">No authorized patients for this demo account.</p>}
  </Card>;
}

export function PatientView() {
  const requested = useSearchParams().getAll("patient");
  const patientId = requested.length === 1 ? requested[0] ?? "" : "";
  const { access } = useDemo();
  const allowed = authorize(access, { permission: "patient-view.read", patientId, surface: "patient-view" }, careRelationships);
  const patient = allowed === "allowed" ? demoPatient(patientId) : undefined;
  if (!patient) return <AccessMessage title="Access denied" description="An active care relationship is required for this Patient View.">
    <Link className="btn outline" href="/doctor/dashboard">Return to clinical home</Link>
  </AccessMessage>;
  return <Card className="portal-card">
    <Link className="portal-back" href="/doctor/dashboard"><ArrowLeft size={18} aria-hidden="true" />Back to clinical home</Link>
    <div><StatusBadge tone="info">Read-only</StatusBadge></div>
    <h2>{patient.name}</h2>
    <dl className="portal-details">
      <div><dt>Patient reference</dt><dd>{patient.id}</dd></div>
      <div><dt>Signed-in clinician</dt><dd>{access?.actor.id}</dd></div>
    </dl>
    <p>This preview shows fictional identity details. Clinical records and patient editing tools are outside this demo.</p>
  </Card>;
}
