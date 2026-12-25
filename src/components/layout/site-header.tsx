import Link from "next/link";
import { routes } from "@/constants/routes";

export function SiteHeader() {
  return <header className="border-b border-slate-300 bg-white p-5">
    <div className="mx-auto max-w-5xl">
      <Link href="/" className="text-xl font-bold">SmartCast AI</Link>
      <p className="my-2 text-sm">Phase 01 demonstration. All routes are public; patient and doctor permissions are not implemented.</p>
      <nav aria-label="Main navigation" className="flex flex-wrap gap-x-4 gap-y-2 text-sm">
        {routes.map((route) => <Link key={route.href} href={route.href}>{route.title}</Link>)}
      </nav>
    </div>
  </header>;
}
