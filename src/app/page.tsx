import { Panel } from "@/components/ui/panel";
import { PortalLinks } from "@/components/dashboard/portal-links";

export default function HomePage() {
  return <div className="space-y-6">
    <h1>SmartCast AI project foundation</h1>
    <Panel title="Phase 01">
      <p>A frontend foundation for cast monitoring, patient records and clinician workflows. Pages are functional placeholders for future development.</p>
      <p className="mt-3 font-semibold">All telemetry is simulated demonstration data. No live authentication or role-based security is active.</p>
    </Panel>
    <PortalLinks />
  </div>;
}
