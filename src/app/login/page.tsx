import Link from "next/link";
import { Card } from "@/components/ui/primitives";
import { PortalLinks } from "@/features/landing/portal-links";

export const metadata = { title: "Login" };

type LoginProps = { searchParams: Promise<{ role?: string | string[] }> };

export default async function Page({ searchParams }: LoginProps) {
  const { role } = await searchParams;
  // This selection is a display hint only. It cannot grant access.
  const portal = role === "patient" ? "Patient" : role === "doctor" ? "Doctor" : null;
  return <Card className="stack items-center text-center">
    <h2>{portal ? portal + " Portal" : "Choose your portal"}</h2>
    <p className="muted">This is a public preview. Sign-in is unavailable and no personal health records are stored.</p>
    {portal ? <>
      <Link className="btn primary" href={portal === "Patient" ? "/patient/dashboard" : "/doctor/dashboard"}>
        Explore {portal.toLowerCase()} demo
      </Link>
      <Link className="btn outline" href="/login">Choose another portal</Link>
    </> : <PortalLinks />}
    <Link className="btn" href="/">Back to SmartCast AI</Link>
  </Card>;
}
