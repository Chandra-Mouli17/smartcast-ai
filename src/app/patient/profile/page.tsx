import { Text } from "@/components/ui/language-provider";
import Link from "next/link";
import { ChevronRight, Languages, Palette, UserRound } from "lucide-react";
import { Card } from "@/components/ui/primitives";
import { ThemeSelector } from "@/components/ui/theme-selector";
import { LanguageSelector } from "@/components/ui/language-selector";
import { SessionControls } from "@/features/auth/session";

export const metadata = { title: "Profile" };

export default function Profile() {
  return <div className="stack">
    <Card className="menu-list">
      <Link href="/settings#account"><UserRound aria-hidden="true" /><Text id="common.account_settings" /><ChevronRight aria-hidden="true" /></Link>
      <Link href="/settings#language"><Languages aria-hidden="true" /><Text id="common.language_preferences" /><ChevronRight aria-hidden="true" /></Link>
      <Link href="/settings#appearance"><Palette aria-hidden="true" /><Text id="common.appearance_settings" /><ChevronRight aria-hidden="true" /></Link>
    </Card>
    <Card><h2><Text id="common.appearance" /></h2><ThemeSelector /></Card>
    <Card><LanguageSelector /></Card>
    <Card><h2><Text id="common.demo_session" /></h2><SessionControls /></Card>
  </div>;
}
