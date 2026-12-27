import { Suspense } from "react";
import { Spinner } from "@/components/ui/primitives";
import { AlertCenter } from "@/features/portal/alert-center";

export const metadata = { title: "Alerts" };

export default function Page() {
  return <Suspense fallback={<Spinner label="Loading alerts" />}><AlertCenter /></Suspense>;
}
