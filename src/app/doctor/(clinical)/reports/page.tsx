import { Suspense } from "react";
import { ClinicalReports } from "@/features/portal/clinical-reports";
import { Spinner } from "@/components/ui/primitives";

export default function Page() {
  return <Suspense fallback={<Spinner label="Loading reports" />}><ClinicalReports /></Suspense>;
}
