import { notFound } from "next/navigation";
import { ConnectedPortal } from "@/features/connected/portal";

export const metadata = { title: "Doctor Portal", description: "Sign in to review assigned patients and fictional clinical records." };

export default function Page() {
  if (process.env.SMARTCAST_CONNECTED !== "true") notFound();
  return <ConnectedPortal role="doctor" />;
}
