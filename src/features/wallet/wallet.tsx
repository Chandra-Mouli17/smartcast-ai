"use client";

import { diagnosticsEnabled } from "@/lib/diagnostics";
import { Text, useCopy, useDisplayLocale } from "@/components/ui/language-provider";
import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { Activity, ArrowLeft, CalendarDays, ChevronRight, ClipboardList, FolderOpen, HeartPulse, NotebookPen } from "lucide-react";
import { Button, Card, ErrorState, Select, Spinner } from "@/components/ui/primitives";
import { useDemo } from "@/features/auth/session";
import { calculateAge, type WalletScenario } from "@/services/medical-profile";
import type { OrthopaedicTreatment, PatientMedicalProfile } from "@/types/medical-profile";
import { dateLabel, Fields } from "./controls";
import { PatientDetails } from "./patient-details";
import { MedicalHistory } from "./history";
import { VitalSigns } from "./vitals";
import "./wallet.css";

type Screen = "overview" | "patient-details" | "medical-history" | "vital-signs" | "treatment";
const walletPath = "/patient/wallet";

function Overview({ profile, today }: { profile: PatientMedicalProfile; today: Date | null }) {
  const locale = useDisplayLocale();
  const copy = useCopy();
  const age = today ? calculateAge(profile.personal.birthDate, today) : null;
  const sections = [
    { path: "medical-history", title: "Medical history", subtitle: "Conditions, allergies, medications and past care", icon: ClipboardList },
    { path: "vital-signs", title: "Vital signs", subtitle: "View or add recorded measurements", icon: HeartPulse },
    { path: "treatment", title: "Cast & Treatment", subtitle: "Injury, cast and follow-up details", icon: Activity },
    { path: "medical-records", title: "Medical records", subtitle: "Prescriptions, X-rays and reports", icon: FolderOpen },
    { path: "symptom-diary", title: "Symptom diary", subtitle: "Record daily symptoms and discomfort.", icon: NotebookPen },
    { path: "appointments", title: "Appointments & follow-ups", subtitle: "Bookings and requests", icon: CalendarDays },
  ];
  return <>
    <Card className="wallet-identity wallet-section">
      <div>
        <h2>{profile.personal.name || "Patient name not recorded"}</h2>
        <p className="muted">{age === null ? copy("Age unavailable") : copy("{age} years", {age})}{profile.personal.bloodGroup && ` · ${copy("Blood group")} ${profile.personal.bloodGroup}`}</p>
      </div>
      <Link className="btn outline" href={walletPath + "/patient-details"}><Text id="wallet.view_patient_details" /></Link>
    </Card>
    <nav aria-label={copy("Smart Wallet sections")} className="wallet-links">
      {sections.map(({ path, title, subtitle, icon: Icon }) => <Link className="wallet-row card" key={path} href={walletPath + "/" + path} prefetch={path === "medical-records" || path === "symptom-diary" || path === "appointments" ? false : null}>
        <span className="wallet-icon"><Icon aria-hidden="true" /></span>
        <span><strong>{copy(title)}</strong><span className="muted">{copy(subtitle)}</span></span>
        <ChevronRight aria-hidden="true" />
      </Link>)}
    </nav>
    {profile.treatment?.followUp && <Card className="wallet-section">
      <h2><Text id="wallet.planned_review_in_treatment_record" /></h2>
      <p><time dateTime={profile.treatment.followUp}>{dateLabel(profile.treatment.followUp, locale)}</time>
        {profile.treatment.clinic && <span className="muted"> · {profile.treatment.clinic}</span>}</p>
    </Card>}
  </>;
}

function Treatment({ record }: { record: OrthopaedicTreatment | null }) {
  const locale = useDisplayLocale();
  if (!record) return <Card className="wallet-section"><h2><Text id="wallet.treatment_unavailable" /></h2><p><Text id="wallet.no_treatment_information_has_been_recorded" /></p></Card>;
  return <>
    <p className="muted"><Text id="wallet.fictional_clinician_recorded_information" /></p>
    <Card className="wallet-section">
      <h2><Text id="medicalHistory.cast_and_follow_up" /></h2>
      <Fields items={[
        ["Injury type", record.injury], ["Affected body part", record.bodyPart], ["Affected side", record.side],
        ["Cast type", record.castType], ["Next follow-up", dateLabel(record.followUp, locale)],
        ["Expected cast removal", dateLabel(record.removal, locale)],
      ]} />
    </Card>
    <Card className="wallet-section">
      <h2><Text id="medicalHistory.care_team_and_treatment_details" /></h2>
      <Fields items={[
        ["Assigned doctor", record.doctor], ["Hospital or clinic", record.clinic],
        ["Injury date", dateLabel(record.injuryDate, locale)], ["Cast application date", dateLabel(record.castDate, locale)],
        ["SmartCast AI device ID", record.deviceId], ["Treatment notes", record.notes],
      ]} />
    </Card>
  </>;
}

export function Wallet({ screen }: { screen: Screen }) {
  const copy = useCopy();
  const { medicalProfile: service } = useDemo();
  const snapshot = useSyncExternalStore(service.subscribe, service.getSnapshot, service.getSnapshot);
  const [today, setToday] = useState<Date | null>(null);
  useEffect(() => {
    const id = setTimeout(() => setToday(new Date()), 0);
    return () => clearTimeout(id);
  }, []);
  return <div className="wallet">
    {screen !== "overview" && <Link className="wallet-back" href={walletPath}><ArrowLeft aria-hidden="true" /><Text id="common.back_to_smart_wallet" /></Link>}
    <p className="muted"><Text id="monitoring.fictional_demo_use_sample_information_only" /></p>
    {snapshot.status === "loading" && <Spinner label={copy("Loading medical profile")} />}
    {snapshot.status === "error" && <div className="wallet-section">
      <ErrorState><Text id="medicalHistory.the_simulated_service_could_not_load_the_medical_profile" /></ErrorState>
      <Button onClick={() => service.open("sample")}><Text id="common.retry" /></Button>
    </div>}
    {snapshot.status === "ready" && <>
      {screen === "overview" && <Overview profile={snapshot.profile} today={today} />}
      {screen === "patient-details" && <PatientDetails profile={snapshot.profile} service={service} today={today} />}
      {screen === "medical-history" && <MedicalHistory profile={snapshot.profile} service={service} />}
      {screen === "vital-signs" && <VitalSigns profile={snapshot.profile} service={service} today={today} />}
      {screen === "treatment" && <Treatment record={snapshot.profile.treatment} />}
    </>}
    {screen === "overview" && diagnosticsEnabled && <details className="wallet-demo">
      <summary><Text id="monitoring.wallet_demo_options" /></summary>
      <Select label={copy("Simulated medical profile")} value={snapshot.scenario}
        onChange={event => service.open(event.target.value as WalletScenario)}>
        <option value="sample"><Text id="medicalHistory.default_profile" /></option>
        <option value="missing"><Text id="medicalHistory.missing_information" /></option>
        <option value="error"><Text id="recordsUI.simulated_service_failure" /></option>
      </Select>
    </details>}
  </div>;
}
