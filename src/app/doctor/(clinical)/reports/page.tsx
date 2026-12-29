import { Suspense } from "react";
import { ClinicalReports } from "@/features/portal/clinical-reports";
import { Spinner } from "@/components/ui/primitives";

export const metadata = { title: "Reports", description: "Generate and export reports from fictional records and simulated readings." };

export default function Page() {
  return <Suspense fallback={<Spinner label="Loading reports" />}><ClinicalReports /></Suspense>;
}
