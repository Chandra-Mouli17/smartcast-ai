export const themeOptions = ["light", "dark", "system"] as const;
export type Theme = (typeof themeOptions)[number];
export const themeKey = "smartcast.theme";

export function readTheme(value: string | null): Theme {
  return value === "light" || value === "dark" ? value : "system";
}

// An adopted stylesheet changes computed colors before paint without mutating React's HTML.
export const themeBootstrap = `(() => {
  const sheet = new CSSStyleSheet();
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
  function apply(value) {
    const theme = value === 'light' || value === 'dark' ? value : 'system';
    sheet.replaceSync(theme === 'system' ? '' : ':root {color-scheme:' + theme + '}');
    window.smartcastTheme = theme;
    window.dispatchEvent(new Event('smartcast-theme'));
  }
  try { apply(localStorage.getItem('${themeKey}')); } catch { apply(null); }
  window.addEventListener('storage', e => {
    if (e.key === '${themeKey}' || e.key === null) apply(e.newValue);
  });
  window.addEventListener('smartcast-change', e => apply(e.detail));
})();`;
