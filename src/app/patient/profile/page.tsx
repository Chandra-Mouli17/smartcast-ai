import Link from "next/link";
import { ChevronRight, Languages, Palette, UserRound } from "lucide-react";
import { Card } from "@/components/ui/primitives";
import { ThemeSelector } from "@/components/ui/theme-selector";
import { SessionControls } from "@/features/auth/session";

export const metadata = { title: "Profile" };

export default function Profile() {
  return <div className="stack">
    <Card className="menu-list">
      <Link href="/settings#account"><UserRound aria-hidden="true" />Account settings<ChevronRight aria-hidden="true" /></Link>
      <Link href="/settings#language"><Languages aria-hidden="true" />Language preferences<ChevronRight aria-hidden="true" /></Link>
      <Link href="/settings#appearance"><Palette aria-hidden="true" />Appearance settings<ChevronRight aria-hidden="true" /></Link>
    </Card>
    <Card><h2>Appearance</h2><ThemeSelector /></Card>
    <Card><h2>Demo session</h2><SessionControls /></Card>
  </div>;
}
