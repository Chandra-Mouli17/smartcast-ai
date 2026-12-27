"use client";

import { useId, useState } from "react";
import { Languages } from "lucide-react";
import { useLocale } from "next-intl";
import { languages } from "@/lib/locales";
import { chooseLanguage, Text, useCopy } from "./language-provider";
import { IconButton } from "./primitives";

export function LanguageSelector() {
  const group = useId();
  const locale = useLocale();
  const [unsaved, setUnsaved] = useState(false);
  return <fieldset className="language-list">
    <legend><Text id="common.preferred_language" /></legend>
    {languages.map(({code, name, native}) => <label key={code}>
      <input type="radio" name={group} value={code} checked={code === locale}
        onChange={() => setUnsaved(!chooseLanguage(code))} />
      <span lang="en">{name}</span>{native && <span lang={code}>{native}</span>}
    </label>)}
    {unsaved && <p role="status"><Text id="common.storage_is_unavailable_this_preference_cannot_be_saved" /></p>}
  </fieldset>;
}

export function LanguageMenu() {
  const locale = useLocale();
  const copy = useCopy();
  const selected = languages.find(item => item.code === locale)!;
  const id = useId();
  return <>
    <IconButton label={copy("Choose language") + " · " + (selected.native || selected.name)} popoverTarget={id}>
      <Languages aria-hidden="true" />
    </IconButton>
    <div popover="auto" id={id} className="language-menu">
      <LanguageSelector />
    </div>
  </>;
}
