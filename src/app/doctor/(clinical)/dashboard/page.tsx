import { DoctorDashboard } from "@/features/portal/dashboard";

export const metadata = { title: "Doctor dashboard", description: "Review assigned patients, simulated alerts and upcoming appointments." };

export default function Page() {
  return <DoctorDashboard />;
}
