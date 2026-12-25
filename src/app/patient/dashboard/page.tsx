import Link from "next/link";
import { ArrowRight, BatteryMedium, ChevronRight, UserRound, Wallet } from "lucide-react";
import { DEMO_DEVICE_ID } from "@/data/mock/telemetry";
import { getSensorService } from "@/services/sensor-service";
import { ConnectivityIndicator, BatteryIndicator } from "@/components/dashboard/indicators";

export const metadata = { title: "Home" };

const shortcuts = [
  { href: "/patient/battery", title: "Battery", text: "Check your device charge", icon: BatteryMedium, tone: "green" },
  { href: "/patient/wallet", title: "Smart Wallet", text: "View your health records", icon: Wallet, tone: "blue" },
  { href: "/patient/profile", title: "Profile", text: "Manage your preferences", icon: UserRound, tone: "purple" },
];

export default async function PatientHome() {
  const reading = await getSensorService().getLatest(DEMO_DEVICE_ID);
  return <>
    <section className="hero" aria-labelledby="device-title">
      <div className="hero-copy">
        <ConnectivityIndicator {...reading.connectivity} />
        <h2 id="device-title">My SmartCast</h2>
        <div className="hero-status">
          <BatteryIndicator {...reading.battery} />
          <span>Simulated data</span>
        </div>
        <Link href="/patient/monitoring" className="btn primary">View monitoring <ArrowRight aria-hidden="true" /></Link>
      </div>
      <div aria-hidden="true" className="cast-art" />
    </section>
    <section className="quick" aria-labelledby="quick-title">
      <h2 id="quick-title">Quick access</h2>
      <div className="three-up">
        {shortcuts.map(({href, title, text, icon: Icon, tone}) =>
          <Link key={href} href={href} className="card shortcut">
            <span className={"tile " + tone}><Icon aria-hidden="true" /></span>
            <div><h3>{title}</h3><p className="muted">{text}</p></div>
            <ChevronRight aria-hidden="true" />
          </Link>)}
      </div>
    </section>
  </>;
}
