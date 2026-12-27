import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { preinit } from "react-dom";
import { AppShell } from "@/components/layout/app-shell";
import { DemoProvider } from "@/features/auth/session";
import Script from "next/script";
import { themeBootstrap } from "@/lib/theme";
import { languageBootstrap } from "@/lib/locales";
import { LanguageProvider } from "@/components/ui/language-provider";
import "@fontsource-variable/inter";
import "@fontsource/noto-sans-malayalam/malayalam-400.css";
import "@fontsource/noto-sans-malayalam/malayalam-600.css";
import "@fontsource/noto-sans-tamil/tamil-400.css";
import "@fontsource/noto-sans-tamil/tamil-600.css";
import "@fontsource/noto-sans-devanagari/devanagari-400.css";
import "@fontsource/noto-sans-devanagari/devanagari-600.css";
import "@fontsource/noto-sans-telugu/telugu-400.css";
import "@fontsource/noto-sans-telugu/telugu-600.css";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "SmartCast AI", template: "%s | SmartCast AI" },
  description: "SmartCast AI is an orthopaedic cast monitoring research prototype with simulated readings.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { viewportFit: "cover" };

export default function RootLayout({ children }: { children: ReactNode }) {
  preinit("/theme.css", {as:"style", precedence:"default"});
  return <html lang="en" suppressHydrationWarning data-development={process.env.NODE_ENV === "development" || undefined}>
    <body>
      <Script id="smartcast-theme" strategy="beforeInteractive">{themeBootstrap}</Script>
      <Script id="smartcast-language" strategy="beforeInteractive">{languageBootstrap}</Script>
      <LanguageProvider><DemoProvider><AppShell>{children}</AppShell></DemoProvider></LanguageProvider>
    </body>
  </html>;
}
