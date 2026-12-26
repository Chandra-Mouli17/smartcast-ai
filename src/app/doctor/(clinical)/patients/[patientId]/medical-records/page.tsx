import { ClinicalReview } from "@/features/portal/clinical-review";

export const metadata = { title: "Medical records review" };

export default async function Page({ params }: { params: Promise<{ patientId: string }> }) {
  const { patientId } = await params;
  return <ClinicalReview key={patientId} patientId={patientId} section="medical-records" />;
}
