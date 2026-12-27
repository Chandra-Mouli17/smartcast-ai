import { PatientAppointments } from "@/features/wallet/appointments";
import "@/features/portal/clinical-review.css";
import "@/features/wallet/wallet.css";

export const metadata = { title: "Appointments & follow-ups" };
export default function Page() {
  return <PatientAppointments />;
}
