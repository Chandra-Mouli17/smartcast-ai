import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { AppShell } from "@/components/layout/app-shell";
import { defaultTheme, themeBootstrap } from "@/lib/theme";
import "@fontsource-variable/inter";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "SmartCast AI | Patient preview", template: "%s | SmartCast AI" },
  description: "SmartCast AI frontend foundation using clearly labelled simulated cast-monitoring data.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { viewportFit: "cover" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="en">
    <head><style>{defaultTheme}</style><script dangerouslySetInnerHTML={{ __html: themeBootstrap }} /></head>
    <body><AppShell>{children}</AppShell></body>
  </html>;
}
