"use client";

import { useLayoutEffect, useSyncExternalStore, type ReactNode } from "react";
import { NextIntlClientProvider, useLocale, useTranslations } from "next-intl";
import { languageKey, localeFrom, type Locale } from "@/lib/locales";
import { displayLocale, keyFor, messages, type MessageKey } from "@/lib/messages";

let temporary: Locale | undefined;
function subscribe(update: () => void) {
  function sync(event: StorageEvent) {
    if (event.key === languageKey || event.key === null) {
      temporary = undefined;
      update();
    }
  }
  window.addEventListener("storage", sync);
  window.addEventListener(languageKey, update);
  return () => {
    window.removeEventListener("storage", sync);
    window.removeEventListener(languageKey, update);
  };
}

function readLanguage() {
  if (temporary) return temporary;
  try { return localeFrom(localStorage.getItem(languageKey)); } catch { return "en"; }
}

export function chooseLanguage(value: Locale) {
  try {
    localStorage.setItem(languageKey, value);
    temporary = undefined;
  } catch {
    temporary = value;
  }
  window.dispatchEvent(new Event(languageKey));
  return !temporary;
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const locale = useSyncExternalStore<Locale>(subscribe, readLanguage, () => "en");
  useLayoutEffect(() => {
    document.documentElement.lang = locale;
    if (locale === readLanguage()) delete document.documentElement.dataset.languagePending;
  }, [locale]);
  return <NextIntlClientProvider locale={locale} messages={messages[locale]} timeZone="UTC">
    {children}
  </NextIntlClientProvider>;
}

export function useDisplayLocale() {
  return displayLocale(localeFrom(useLocale()));
}

type Values = Record<string, string | number>;
export function useCopy() {
  const t = useTranslations();
  return (source: string, values?: Values) => {
    const number = /^Enter a (\d+)-digit sample mobile number without the country code\.$/.exec(source);
    if (number) return t("validation.enter_a_digits_digit_sample_mobile_number_without_the_country_code", { digits: Number(number[1]) });
    const key = keyFor(source);
    if (!key && !values) {
      const limit = /^Use (\d+) characters or fewer\.$/.exec(source);
      if (limit) return t("additional.use_limit_characters_or_fewer", { limit: Number(limit[1]) });
      const field = /^(Enter a positive number for|Enter a valid|Choose a valid|Enter) (.+)\.$/.exec(source);
      const length = /^(.+) must be (\d+) characters or fewer\.$/.exec(source);
      const raw = field?.[2] ?? length?.[1];
      if (raw) {
        const id = keyFor(raw[0]!.toUpperCase() + raw.slice(1));
        if (id) {
          const label = t(id);
          if (length) return t("additional.label_must_be_limit_characters_or_fewer", { label, limit: Number(length[2]) });
          const template = keyFor(field![1] + " {label}.");
          if (template) return t(template, { label });
        }
      }
    }
    return key ? t(key, values) : source;
  };
}

export function Text({ id, values }: { id: MessageKey; values?: Values }) {
  const t = useTranslations();
  return <>{t(id, values)}</>;
}

export function Label({ source }: { source: string }) {
  const copy = useCopy();
  return <>{copy(source)}</>;
}
