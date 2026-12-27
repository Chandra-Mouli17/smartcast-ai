import en from "../../messages/en.json" with { type: "json" };
import ml from "../../messages/ml.json" with { type: "json" };
import ta from "../../messages/ta.json" with { type: "json" };
import hi from "../../messages/hi.json" with { type: "json" };
import te from "../../messages/te.json" with { type: "json" };
import type { Locale } from "./locales.ts";

export const messages = { en, ml, ta, hi, te } satisfies Record<Locale, typeof en>;
type Group = keyof typeof en;
export type MessageKey = { [K in Group]: `${K}.${keyof typeof en[K] & string}` }[Group];

const keys = new Map<string, MessageKey>();
for (const [group, entries] of Object.entries(en)) {
  for (const [key, value] of Object.entries(entries)) keys.set(value, `${group}.${key}` as MessageKey);
}

export function keyFor(source: string) {
  return keys.get(source);
}

export function displayLocale(locale: Locale) {
  return locale === "en" ? "en-GB" : locale + "-IN";
}
