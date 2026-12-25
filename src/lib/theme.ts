export const themeOptions = ["light", "dark", "system"] as const;
export type Theme = (typeof themeOptions)[number];
export const themeKey = "smartcast.theme";

export function readTheme(value: string | null): Theme {
  return value === "light" || value === "dark" ? value : "system";
}

// [light, dark] values feed both the no-script OS default and explicit preferences.
const palette = {
  "canvas": ["#f8fafc", "#0f172a"],
  "surface": ["#fff", "#1e293b"],
  "ink": ["#0f172a", "#f1f5f9"],
  "muted": ["#546478", "#b2c0d2"],
  "brand": ["#0d9488", "#2dd4bf"],
  "action": ["#087a71", "#5eead4"],
  "on-action": ["white", "#062e2a"],
  "soft": ["#ddf5f1", "#153f42"],
  "border": ["#e2e8f0", "#37465d"],
  "control-line": ["#78869a", "#94a3b8"],
  "focus": ["#1d4ed8", "#93c5fd"],
  "positive": ["#09644f", "#73efd4"],
  "info": ["#2457a5", "#a6ceff"],
  "warning": ["#894500", "#ffd28c"],
  "danger": ["#b42338", "#ffacb7"],
  "chart": ["#06786f", "#5eead4"],
  "chart-alt": ["#4f46bf", "#bdb5ff"],
  "hero-start": ["#e5f7f4", "#153538"],
  "hero-end": ["#c6eee9", "#174747"],
  "hero-border": ["#bfe6e1", "#235955"],
  "connected-bg": ["#c1eee2", "#104642"],
  "hero-text": ["#465e65", "#bdd3db"],
  "hero-line": ["#96c3bf", "#5d8586"],
  "green-bg": ["#dcf6ee", "#183f3d"],
  "blue-bg": ["#e6efff", "#203855"],
  "purple-bg": ["#efeafe", "#3b325a"],
  "purple-ink": ["#7145bd", "#d4bcff"],
} as const;

function rule(mode: "light" | "dark") {
  const variables = Object.entries(palette).map(([key, pair]) =>
    `--${key}:${pair[mode === "light" ? 0 : 1]}`).join(";");
  return `:root {color-scheme:${mode};${variables}}`;
}

export const defaultTheme = `${rule("light")}@media(prefers-color-scheme:dark){${rule("dark")}}`;

// An adopted stylesheet changes computed colors before paint without mutating React's HTML.
export const themeBootstrap = `(() => {
  const sheet = new CSSStyleSheet();
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
  function apply(value) {
    const theme = value === 'light' || value === 'dark' ? value : 'system';
    sheet.replaceSync(theme === 'system' ? '' : theme === 'dark' ? '${rule("dark")}' : '${rule("light")}');
    window.smartcastTheme = theme;
    window.dispatchEvent(new Event('smartcast-theme'));
  }
  try { apply(localStorage.getItem('${themeKey}')); } catch { apply(null); }
  window.addEventListener('storage', e => {
    if (e.key === '${themeKey}' || e.key === null) apply(e.newValue);
  });
  window.addEventListener('smartcast-change', e => apply(e.detail));
})();`;
