import { Suspense } from "react";
import { Spinner } from "@/components/ui/primitives";
import { DoctorAnalytics } from "@/features/portal/doctor-analytics";

export const metadata = { title: "Advanced sensor analytics" };

export default function Page() {
  return <Suspense fallback={<Spinner label="Loading analytics" />}><DoctorAnalytics /></Suspense>;
}
