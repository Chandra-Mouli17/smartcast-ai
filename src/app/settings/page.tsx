import { Card } from "@/components/ui/primitives";
import { ThemeSelector } from "@/components/ui/theme-selector";
import { LanguageSelector } from "@/components/ui/language-selector";
import { SessionControls } from "@/features/auth/session";

export const metadata = { title: "Settings" };

export default function Settings() {
  return <div className="stack">
    <Card id="account" tabIndex={-1}><h2>Account settings</h2>
      <SessionControls />
    </Card>
    <Card id="language" tabIndex={-1}><h2>Language preferences</h2>
      <LanguageSelector />
    </Card>
    <Card id="appearance" tabIndex={-1}><h2>Appearance</h2>
      <p className="muted">Choose a theme for this browser. System follows your device settings.</p>
      <ThemeSelector />
    </Card>
  </div>;
}
