import { notFound } from "next/navigation";
import { ConnectedPortal } from "@/features/connected/portal";

export const metadata = { title: "Patient Portal", description: "Sign in to manage fictional records, appointments and notifications." };

export default function Page() {
  if (process.env.SMARTCAST_CONNECTED !== "true") notFound();
  return <ConnectedPortal role="patient" />;
}
