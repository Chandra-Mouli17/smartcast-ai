import { AlertDetail } from "@/features/portal/alert-detail";

export const metadata = { title: "Alert detail" };

export default async function Page({ params }: { params: Promise<{ alertId: string }> }) {
  const { alertId } = await params;
  return <AlertDetail key={alertId} id={alertId} />;
}
