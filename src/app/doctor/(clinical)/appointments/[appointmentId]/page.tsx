import { AppointmentDetail } from "@/features/portal/appointment-detail";

export const metadata = { title: "Appointment detail" };
export default async function Page({ params }: { params: Promise<{ appointmentId: string }> }) {
  const { appointmentId } = await params;
  return <AppointmentDetail key={appointmentId} id={appointmentId} />;
}
