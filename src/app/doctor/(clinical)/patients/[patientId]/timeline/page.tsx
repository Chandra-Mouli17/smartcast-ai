import { ClinicalTimeline } from "@/features/portal/clinical-timeline";

export const metadata = { title: "Clinical timeline" };

export default async function Page({ params }: { params: Promise<{ patientId: string }> }) {
  const { patientId } = await params;
  return <ClinicalTimeline key={patientId} patientId={patientId} />;
}
