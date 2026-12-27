"use client";

import { Text, useCopy, Label } from "@/components/ui/language-provider";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { ShieldCheck } from "lucide-react";
import { Brand } from "@/components/layout/brand";
import { ThemeMenu } from "@/components/layout/theme-menu";
import { LanguageMenu } from "@/components/ui/language-selector";
import { Button, Card, StatusBadge } from "@/components/ui/primitives";
import { ClinicalWorkspace } from "./clinical-workspace";
import { routes } from "@/constants/routes";
import { isAppointmentPath, isClinicalAlertPath, isClinicalPatientPath } from "@/constants/clinical-routes";
import { SessionControls, useDemo } from "@/features/auth/session";
import { authorize } from "@/services/portal-access";
import "./portal.css";

function PortalFrame({ title, clinical = false, children }: { title: string; clinical?: boolean; children: ReactNode }) {
  const copy = useCopy();
  return <div className="auth-frame portal-frame">
    <a href="#main-content" className="skip"><Text id="common.skip_to_main_content" /></a>
    <header>
      <Brand />
      <div className="portal-tools">
        <StatusBadge tone="info">{clinical ? copy("Clinical demo") : copy("Patient demo")}</StatusBadge>
        <LanguageMenu /><ThemeMenu />
      </div>
    </header>
    <main id="main-content" tabIndex={-1}>
      <h1><Label source={title} /></h1>
      {children}
    </main>
    <footer><Text id="authentication.fictional_demo_data_access_controls_are_simulated" /></footer>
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
  const copy = useCopy();
  const { setSession } = useDemo();
  return <PortalFrame title={copy("Patient Portal")}>
    {expired ? <AccessMessage title={copy("Demo session expired")} description={copy("Sign in again or open a fresh public preview.")}>
      <Link className="btn primary" href="/patient/sign-in"><Text id="authentication.patient_sign_in" /></Link>
      <Button variant="outline" onClick={() => setSession(null)}><Text id="authentication.open_public_patient_demo" /></Button>
    </AccessMessage> : <AccessMessage title={copy("Access denied")} description={copy("This account cannot use the Patient Portal. Your clinical identity remains active.")}>
      <Link className="btn primary" href="/doctor/dashboard"><Text id="authentication.return_to_doctor_portal" /></Link>
      <Link className="btn outline" href="/patient/sign-in"><Text id="authentication.use_a_patient_account" /></Link>
    </AccessMessage>}
  </PortalFrame>;
}

export function DoctorLayout({ children }: { children: ReactNode }) {
  const copy = useCopy();
  const path = usePathname();
  const reviewSection = path.split("/")[4];
  const title = isAppointmentPath(path) ? "Appointment detail" : isClinicalAlertPath(path) ? "Alert detail" : isClinicalPatientPath(path) ? reviewSection === "medical-records" ? "Medical records review"
    : reviewSection === "symptoms" ? "Symptom review" : reviewSection === "clinical-notes" ? "Clinical notes"
    : reviewSection === "treatment" ? "Treatment management" : reviewSection === "timeline" ? "Clinical timeline" : "Clinical patient profile"
    : routes.find(route => route.href === path)?.title ?? "Doctor dashboard";
  const { access, sessionExpired } = useDemo();
  const decision = authorize(access, { permission: "doctor.enter" });
  const actor = access?.actor;
  if (decision === "allowed" && access && !sessionExpired) {
    return <ClinicalWorkspace key={access.actor.id + ":" + access.expiresAt} access={access} title={title} path={path}>{children}</ClinicalWorkspace>;
  }
  return <PortalFrame title={title} clinical>
    {sessionExpired || decision === "expired" || decision === "sign-in" ? <AccessMessage
      title={sessionExpired || decision === "expired" ? copy("Demo session expired") : copy("Doctor sign-in required")}
      description={copy("Use an approved clinical demo account to open this portal.")}>
      <Link className="btn primary" href="/doctor/sign-in"><Text id="authentication.doctor_sign_in" /></Link>
      <Link className="btn outline" href="/login"><Text id="authentication.choose_a_portal" /></Link>
    </AccessMessage> : decision !== "allowed" ? <>
      <AccessMessage title={copy("Access denied")} description={
        actor?.role !== "doctor" ? copy("A patient account cannot use the clinical portal.") :
        actor.verification === "pending" ? copy("Demo request pending. An approved clinical demo account is required.") :
        copy("This clinical demo account is suspended.")
      }>
        <Link className="btn primary" href="/doctor/sign-in"><Text id="authentication.use_another_doctor_account" /></Link>
        {actor?.role === "patient" && <Link className="btn outline" href="/patient/dashboard" prefetch={false}><Text id="authentication.return_to_patient_portal" /></Link>}
      </AccessMessage>
      {actor?.role === "doctor" && <SessionControls doctor />}
    </> : null}
  </PortalFrame>;
}
