"use client";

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
        <p className="muted">{age === null ? "Age unavailable" : `${age} years`}{profile.personal.bloodGroup && ` · Blood group ${profile.personal.bloodGroup}`}</p>
      </div>
      <Link className="btn outline" href={walletPath + "/patient-details"}>View patient details</Link>
    </Card>
    <nav aria-label="Smart Wallet sections" className="wallet-links">
      {sections.map(({ path, title, subtitle, icon: Icon }) => <Link className="wallet-row card" key={path} href={walletPath + "/" + path} prefetch={path === "medical-records" || path === "symptom-diary" || path === "appointments" ? false : null}>
        <span className="wallet-icon"><Icon aria-hidden="true" /></span>
        <span><strong>{title}</strong><span className="muted">{subtitle}</span></span>
        <ChevronRight aria-hidden="true" />
      </Link>)}
    </nav>
    {profile.treatment?.followUp && <Card className="wallet-section">
      <h2>Planned review in treatment record</h2>
      <p><time dateTime={profile.treatment.followUp}>{dateLabel(profile.treatment.followUp)}</time>
        {profile.treatment.clinic && <span className="muted"> · {profile.treatment.clinic}</span>}</p>
    </Card>}
  </>;
}

function Treatment({ record }: { record: OrthopaedicTreatment | null }) {
  if (!record) return <Card className="wallet-section"><h2>Treatment unavailable</h2><p>No treatment information has been recorded.</p></Card>;
  return <>
    <p className="muted">Fictional clinician-recorded information.</p>
    <Card className="wallet-section">
      <h2>Cast and follow-up</h2>
      <Fields items={[
        ["Injury type", record.injury], ["Affected body part", record.bodyPart], ["Affected side", record.side],
        ["Cast type", record.castType], ["Next follow-up", dateLabel(record.followUp)],
        ["Expected cast removal", dateLabel(record.removal)],
      ]} />
    </Card>
    <Card className="wallet-section">
      <h2>Care team and treatment details</h2>
      <Fields items={[
        ["Assigned doctor", record.doctor], ["Hospital or clinic", record.clinic],
        ["Injury date", dateLabel(record.injuryDate)], ["Cast application date", dateLabel(record.castDate)],
        ["SmartCast device ID", record.deviceId], ["Treatment notes", record.notes],
      ]} />
    </Card>
  </>;
}

export function Wallet({ screen }: { screen: Screen }) {
  const { medicalProfile: service } = useDemo();
  const snapshot = useSyncExternalStore(service.subscribe, service.getSnapshot, service.getSnapshot);
  const [today, setToday] = useState<Date | null>(null);
  useEffect(() => {
    const id = setTimeout(() => setToday(new Date()), 0);
    return () => clearTimeout(id);
  }, []);
  return <div className="wallet">
    {screen !== "overview" && <Link className="wallet-back" href={walletPath}><ArrowLeft aria-hidden="true" />Back to Smart Wallet</Link>}
    <p className="muted">Fictional demo. Use sample information only.</p>
    {snapshot.status === "loading" && <Spinner label="Loading medical profile" />}
    {snapshot.status === "error" && <div className="wallet-section">
      <ErrorState>The simulated service could not load the medical profile.</ErrorState>
      <Button onClick={() => service.open("sample")}>Retry</Button>
    </div>}
    {snapshot.status === "ready" && <>
      {screen === "overview" && <Overview profile={snapshot.profile} today={today} />}
      {screen === "patient-details" && <PatientDetails profile={snapshot.profile} service={service} today={today} />}
      {screen === "medical-history" && <MedicalHistory profile={snapshot.profile} service={service} />}
      {screen === "vital-signs" && <VitalSigns profile={snapshot.profile} service={service} today={today} />}
      {screen === "treatment" && <Treatment record={snapshot.profile.treatment} />}
    </>}
    {screen === "overview" && <details className="wallet-demo">
      <summary>Wallet demo options</summary>
      <Select label="Simulated medical profile" value={snapshot.scenario}
        onChange={event => service.open(event.target.value as WalletScenario)}>
        <option value="sample">Default profile</option>
        <option value="missing">Missing information</option>
        <option value="error">Simulated service failure</option>
      </Select>
    </details>}
  </div>;
}
