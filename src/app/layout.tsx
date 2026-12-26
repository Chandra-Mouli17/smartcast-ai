import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { preinit } from "react-dom";
import { AppShell } from "@/components/layout/app-shell";
import { DemoProvider } from "@/features/auth/session";
import Script from "next/script";
import { themeBootstrap } from "@/lib/theme";
import "@fontsource-variable/inter";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "SmartCast AI", template: "%s | SmartCast AI" },
  description: "SmartCast AI is an orthopaedic cast monitoring research prototype with simulated readings.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { viewportFit: "cover" };

export default function RootLayout({ children }: { children: ReactNode }) {
  preinit("/theme.css", {as:"style", precedence:"default"});
  return <html lang="en" data-development={process.env.NODE_ENV === "development" || undefined}>
    <body>
      <Script id="smartcast-theme" strategy="beforeInteractive">{themeBootstrap}</Script>
      <DemoProvider><AppShell>{children}</AppShell></DemoProvider>
    </body>
  </html>;
}
