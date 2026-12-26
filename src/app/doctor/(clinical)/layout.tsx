import type { ReactNode } from "react";
import { DoctorLayout } from "@/features/portal/portal";

export default function Layout({ children }: { children: ReactNode }) {
  return <DoctorLayout>{children}</DoctorLayout>;
}
