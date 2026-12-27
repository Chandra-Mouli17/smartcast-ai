import { Text } from "@/components/ui/language-provider";
import { Card } from "@/components/ui/primitives";
import { ThemeSelector } from "@/components/ui/theme-selector";
import { LanguageSelector } from "@/components/ui/language-selector";
import { SessionControls } from "@/features/auth/session";

export const metadata = { title: "Settings" };

export default function Settings() {
  return <div className="stack">
    <Card id="account" tabIndex={-1}><h2><Text id="common.account_settings" /></h2>
      <SessionControls />
    </Card>
    <Card id="language" tabIndex={-1}><h2><Text id="common.language_preferences" /></h2>
      <LanguageSelector />
    </Card>
    <Card id="appearance" tabIndex={-1}><h2><Text id="common.appearance" /></h2>
      <p className="muted"><Text id="common.choose_a_theme_for_this_browser_system_follows_your_device_settings" /></p>
      <ThemeSelector />
    </Card>
  </div>;
}
