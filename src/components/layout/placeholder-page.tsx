import { Text } from "@/components/ui/language-provider";
import Link from "next/link";
import { Bell, LockKeyhole, UsersRound } from "lucide-react";
import { getRoute, type AppPath } from "@/constants/routes";
import { Card, EmptyState } from "@/components/ui/primitives";

const states = {
  "/notifications": { icon: Bell, title: "No notifications yet" },
  "/doctor/dashboard": { icon: UsersRound, title: "No assigned patients" },
};

export function PlaceholderPage({ path }: { path: AppPath }) {
  const route = getRoute(path);
  const state = path === "/notifications" || path === "/doctor/dashboard"
    ? states[path] : { icon: LockKeyhole, title: "Account preview" };
  const Icon = state.icon;
  return <Card>
    <EmptyState icon={<Icon aria-hidden="true" />} title={state.title}>
      <p>{route.description}</p>
      <Link className="btn outline mt-6" href="/patient/dashboard"><Text id="patient.return_to_patient_home" /></Link>
    </EmptyState>
  </Card>;
}
