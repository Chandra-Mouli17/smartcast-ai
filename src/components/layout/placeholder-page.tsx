import Link from "next/link";
import { Bell, LockKeyhole, Wallet, UsersRound } from "lucide-react";
import { getRoute, type AppPath } from "@/constants/routes";
import { Card, EmptyState } from "@/components/ui/primitives";

const states = {
  "/patient/wallet": { icon: Wallet, title: "No health records yet" },
  "/notifications": { icon: Bell, title: "No notifications yet" },
  "/doctor/dashboard": { icon: UsersRound, title: "No assigned patients" },
};

export function PlaceholderPage({ path }: { path: AppPath }) {
  const route = getRoute(path);
  const state = path === "/patient/wallet" || path === "/notifications" || path === "/doctor/dashboard"
    ? states[path] : { icon: LockKeyhole, title: "Account preview" };
  const Icon = state.icon;
  return <Card>
    <EmptyState icon={<Icon aria-hidden="true" />} title={state.title}>
      <p>{route.description}</p>
      <Link className="btn outline mt-6" href="/patient/dashboard">Return to patient home</Link>
    </EmptyState>
  </Card>;
}
