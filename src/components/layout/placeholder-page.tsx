import Link from "next/link";
import { getRoute, type AppPath } from "@/constants/routes";
import { Panel } from "@/components/ui/panel";

export function PlaceholderPage({ path }: { path: AppPath }) {
  const route = getRoute(path);
  return <div className="space-y-6">
    <h1>{route.title}</h1>
    <Panel title="Foundation placeholder">
      <p>{route.description}</p>
      <p className="mt-3 text-sm">Demonstration only. No authentication, clinical records or live device connection.</p>
    </Panel>
    <Link href="/">Return to the project overview</Link>
  </div>;
}
