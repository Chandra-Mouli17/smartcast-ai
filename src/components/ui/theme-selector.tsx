"use client";

import { useSyncExternalStore } from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import { readTheme, themeKey, themeOptions, type Theme } from "@/lib/theme";

declare global { interface Window { smartcastTheme?: string } }

const icons = { light: Sun, dark: Moon, system: Monitor };

function subscribe(callback: () => void) {
  window.addEventListener("smartcast-theme", callback);
  return () => window.removeEventListener("smartcast-theme", callback);
}

function changeTheme(theme: Theme) {
  try { localStorage.setItem(themeKey, theme); } catch { /* Storage may be blocked. */ }
  window.dispatchEvent(new CustomEvent("smartcast-change", { detail: theme }));
}

export function ThemeSelector() {
  const current = useSyncExternalStore(subscribe,
    () => readTheme(window.smartcastTheme ?? null), () => "system");
  return <div className="theme-options" role="group" aria-label="Appearance">
    {themeOptions.map(theme => {
      const Icon = icons[theme];
      return <button key={theme} type="button" aria-pressed={current === theme}
        onClick={() => changeTheme(theme)}>
        <Icon aria-hidden="true" />{theme[0]?.toUpperCase()}{theme.slice(1)}
      </button>;
    })}
  </div>;
}
