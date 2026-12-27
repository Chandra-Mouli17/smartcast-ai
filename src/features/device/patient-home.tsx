"use client";

import { Text, useCopy } from "@/components/ui/language-provider";
import Link from "next/link";
import { BatteryMedium, ChevronRight, UserRound, Wallet } from "lucide-react";
import { samples } from "@/data/mock/accounts";
import { HomeDevice } from "./home";
import { AppointmentPreview } from "../wallet/appointment-preview";
import type { DeviceHistory } from "@/types/telemetry";


const shortcuts = [
  { href: "/patient/battery", title: "Battery", text: "Check device charge", icon: BatteryMedium, tone: "green" },
  { href: "/patient/wallet", title: "Smart Wallet", text: "Preview your wallet", icon: Wallet, tone: "blue" },
  { href: "/patient/profile", title: "Profile", text: "Manage preferences", icon: UserRound, tone: "purple" },
];

export function PatientHome({history}: {history: DeviceHistory}) {
  const copy = useCopy();
  return <div className="patient-home stack">
    <p className="greeting">{copy("Hello, {name}", {name:samples.profile.name.split(" ")[0]!})}</p>
    <HomeDevice history={history}><QuickAccess /></HomeDevice>
    <AppointmentPreview />
  </div>;
}

function QuickAccess() {
  const copy = useCopy();
  return <section className="quick" aria-labelledby="quick-title">
    <h2 id="quick-title"><Text id="patient.quick_access" /></h2>
    <div className="three-up">
      {shortcuts.map(({href, title, text, icon: Icon, tone}) =>
        <Link key={href} href={href} prefetch={href === "/patient/wallet" ? false : null} className="card shortcut">
          <span className={"tile " + tone}><Icon aria-hidden="true" /></span>
          <div><h3>{copy(title)}</h3><p className="muted">{copy(text)}</p></div>
          <ChevronRight aria-hidden="true" />
        </Link>)}
    </div>
  </section>;
}
