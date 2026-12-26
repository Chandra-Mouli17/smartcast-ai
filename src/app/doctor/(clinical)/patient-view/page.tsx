import { Suspense } from "react";
import { Spinner } from "@/components/ui/primitives";
import { PatientView } from "@/features/portal/patient-view";

export const metadata = { title: "Patient View" };

export default function Page() {
  return <Suspense fallback={<Spinner label="Loading Patient View" />}><PatientView /></Suspense>;
}
