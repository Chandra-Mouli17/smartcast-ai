import type { Metadata } from "next";
import type { ReactNode } from "react";
import { SiteHeader } from "@/components/layout/site-header";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "SmartCast AI | Foundation", template: "%s | SmartCast AI" },
  description: "SmartCast AI frontend foundation using clearly labelled simulated cast-monitoring data.",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="en"><body>
    <a href="#main-content" className="sr-only focus:not-sr-only focus:block focus:p-4">Skip to main content</a>
    <SiteHeader />
    <main id="main-content" tabIndex={-1} className="mx-auto max-w-5xl px-5 py-8">{children}</main>
    <footer className="mx-auto max-w-5xl border-t border-slate-300 px-5 py-6 text-sm">
      Monitoring and early-warning prototype, not a diagnostic or treatment device. Demonstration data must not guide clinical decisions. Concerning symptoms require urgent medical assessment regardless of sensor readings.
    </footer>
  </body></html>;
}
