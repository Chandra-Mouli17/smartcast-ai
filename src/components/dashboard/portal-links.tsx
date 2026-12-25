import Link from "next/link";
import { Panel } from "@/components/ui/panel";

export function PortalLinks() {
  return <Panel title="Demonstration areas">
    <ul className="list-disc space-y-2 pl-5">
      <li><Link href="/patient/dashboard">Patient dashboard</Link></li>
      <li><Link href="/patient/monitoring">SmartCast simulated monitoring</Link></li>
      <li><Link href="/patient/wallet">Smart Wallet placeholder</Link></li>
      <li><Link href="/doctor/dashboard">Doctor dashboard placeholder</Link></li>
    </ul>
  </Panel>;
}
