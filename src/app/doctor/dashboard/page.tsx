import { Card, StatusBadge } from "@/components/ui/primitives";
import { SessionControls } from "@/features/auth/session";

export const metadata = { title: "Doctor dashboard" };

export default function DoctorDashboard() {
  return <Card className="stack">
    <div><StatusBadge tone="info">Doctor demonstration portal</StatusBadge></div>
    <h2>No assigned patients</h2>
    <p>This public demonstration contains no patient records. Professional verification is simulated.</p>
    <SessionControls doctor />
  </Card>;
}
