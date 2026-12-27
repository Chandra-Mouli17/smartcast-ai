import { Suspense } from "react";
import { Spinner } from "@/components/ui/primitives";
import { AppointmentCenter } from "@/features/portal/appointment-center";

export const metadata = { title: "Appointments" };
export default function Page() {
  return <Suspense fallback={<Spinner label="Loading appointments" />}><AppointmentCenter /></Suspense>;
}
