import { notFound } from "next/navigation";
import { ConnectedPortal } from "@/features/connected/portal";

export const metadata = { title: "Patient Portal" };

export default function Page() {
  if (process.env.SMARTCAST_CONNECTED !== "true") notFound();
  return <ConnectedPortal role="patient" />;
}
