import type { Metadata } from "next";
import { ClinicalProfile } from "@/features/portal/clinical-profile";

export const metadata: Metadata = { title: "Clinical patient profile" };

export default async function Page({ params }: { params: Promise<{ patientId: string }> }) {
  const { patientId } = await params;
  return <ClinicalProfile patientId={patientId} />;
}
