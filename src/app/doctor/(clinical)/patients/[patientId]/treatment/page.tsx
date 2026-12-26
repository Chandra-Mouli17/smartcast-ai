import { CareWorkspace } from "@/features/portal/care-workspace";

export const metadata = { title: "Treatment management" };

export default async function Page({ params }: { params: Promise<{ patientId: string }> }) {
  const { patientId } = await params;
  return <CareWorkspace key={patientId} patientId={patientId} section="treatment" />;
}
