"use client";

import { useId, useState, useSyncExternalStore } from "react";
import { languages, languageKey, localeFrom, type Locale } from "@/lib/locales";

function subscribe(update: () => void) {
  window.addEventListener("storage", update);
  window.addEventListener(languageKey, update);
  return () => {
    window.removeEventListener("storage", update);
    window.removeEventListener(languageKey, update);
  };
}

function storedLanguage() {
  try { return localeFrom(localStorage.getItem(languageKey)); } catch { return "en"; }
}

export function LanguageSelector() {
  const group = useId();
  const [temporary, setTemporary] = useState<Locale | null>(null);
  const stored = useSyncExternalStore(subscribe, storedLanguage, () => "en");
  const locale = temporary ?? stored;
  function choose(value: Locale) {
    try {
      localStorage.setItem(languageKey, value);
      setTemporary(null);
      window.dispatchEvent(new Event(languageKey));
    } catch { setTemporary(value); }
  }
  return <fieldset className="language-list">
    <legend>Preferred language</legend>
    {languages.map(({code, name, native}) => <label key={code}>
      <input type="radio" name={group} value={code} checked={code === locale} onChange={() => choose(code)} />
      {name}{native && <span lang={code}>{native}</span>}
    </label>)}
    <p className="muted">The demo stays in English. Translations are planned.</p>
    {temporary && <p role="status">Storage is unavailable. This preference cannot be saved.</p>}
  </fieldset>;
}
