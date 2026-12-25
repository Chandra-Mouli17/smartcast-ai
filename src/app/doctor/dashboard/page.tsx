import type { Metadata } from "next";
import { PlaceholderPage } from "@/components/layout/placeholder-page";
import { getRoute } from "@/constants/routes";

export const metadata: Metadata = { title: getRoute("/doctor/dashboard").title };

export default function Page() {
  return <PlaceholderPage path="/doctor/dashboard" />;
}
