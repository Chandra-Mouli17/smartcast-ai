import type { ReactNode } from "react";
import { DoctorLayout } from "@/features/portal/portal";
import "@/features/portal/clinical-patients.css";
import "@/features/portal/doctor-analytics.css";
import "@/features/portal/clinical-review.css";
import "@/features/portal/clinical-reports.css";

export default function Layout({ children }: { children: ReactNode }) {
  return <DoctorLayout>{children}</DoctorLayout>;
}
