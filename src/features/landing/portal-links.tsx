import { Label } from "@/components/ui/language-provider";
import Link from "next/link";
import { signInPath } from "@/lib/auth";
import { ArrowRight, Stethoscope, UserRound } from "lucide-react";

const portals = [
  { role: "patient", name: "Patient Portal", icon: UserRound },
  { role: "doctor", name: "Doctor Portal", icon: Stethoscope },
] as const;

export function PortalLinks() {
  return <div className="portal-links">
    {portals.map(({ role, name, icon: Icon }) => (
      <Link key={role} href={signInPath(role)} className="btn outline">
        <Icon aria-hidden="true" /><Label source={name} /><ArrowRight aria-hidden="true" />
      </Link>
    ))}
  </div>;
}
