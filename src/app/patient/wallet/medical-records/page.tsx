import type { Metadata } from "next";
import { MedicalRecords } from "@/features/wallet/records/medical-records";

export const metadata: Metadata = { title: "Medical records" };

export default function Page() {
  return <MedicalRecords />;
}
