export const languages = [
  { code: "en", name: "English", native: "" },
  { code: "ml", name: "Malayalam", native: "മലയാളം" },
  { code: "ta", name: "Tamil", native: "தமிழ்" },
  { code: "hi", name: "Hindi", native: "हिन्दी" },
  { code: "te", name: "Telugu", native: "తెలుగు" },
] as const;
export type Locale = (typeof languages)[number]["code"];
export const languageKey = "smartcast.language";
export const languageBootstrap = `try {
  const value = localStorage.getItem("${languageKey}");
  if (${JSON.stringify(languages.slice(1).map(item => item.code))}.includes(value))
    document.documentElement.dataset.languagePending = "true";
} catch {}`;
export function localeFrom(value: string | null): Locale {
  return languages.find(item => item.code === value)?.code ?? "en";
}
