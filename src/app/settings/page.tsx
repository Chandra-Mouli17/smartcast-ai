import { Card } from "@/components/ui/primitives";
import { ThemeSelector } from "@/components/ui/theme-selector";

export const metadata = { title: "Settings" };

export default function Settings() {
  return <div className="stack">
    <Card id="account" tabIndex={-1}><h2>Account settings</h2>
      <p className="muted">This public preview has no signed-in account. Account editing is unavailable.</p>
    </Card>
    <Card id="language" tabIndex={-1}><h2>Language preferences</h2>
      <p className="muted">English is used in this preview. Malayalam, Tamil, Hindi and Telugu are planned.</p>
    </Card>
    <Card id="appearance" tabIndex={-1}><h2>Appearance</h2>
      <p className="muted">Choose a theme for this browser. System follows your device settings.</p>
      <ThemeSelector />
    </Card>
  </div>;
}
