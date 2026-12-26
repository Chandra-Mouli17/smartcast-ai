import { ClinicalReview } from "@/features/portal/clinical-review";

export const metadata = { title: "Symptom review" };

export default async function Page({ params }: { params: Promise<{ patientId: string }> }) {
  const { patientId } = await params;
  return <ClinicalReview key={patientId} patientId={patientId} section="symptoms" />;
}
