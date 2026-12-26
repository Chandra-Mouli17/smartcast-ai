import { CareWorkspace } from "@/features/portal/care-workspace";

export const metadata = { title: "Clinical notes" };

export default async function Page({ params }: { params: Promise<{ patientId: string }> }) {
  const { patientId } = await params;
  return <CareWorkspace key={patientId} patientId={patientId} section="clinical-notes" />;
}
