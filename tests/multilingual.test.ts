import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { createTranslator } from "next-intl";
import { languages, languageKey, localeFrom } from "../src/lib/locales.ts";
import { displayLocale, keyFor, messages } from "../src/lib/messages.ts";
import { reportCell } from "../src/lib/report-language.ts";
import type { ReportTable } from "../src/types/clinical-reports.ts";
import { authorize } from "../src/services/portal-access.ts";
import { careRelationships } from "../src/data/mock/portal-accounts.ts";
import type { PortalSession } from "../src/types/portal-access.ts";

test("supported language order and preference fallback", () => {
  assert.deepEqual(languages.map(item => item.code), ["en", "ml", "ta", "hi", "te"]);
  assert.deepEqual(languages.map(item => item.native || item.name), ["English", "മലയാളം", "தமிழ்", "हिन्दी", "తెలుగు"]);
  assert.equal(languageKey, "smartcast.language");
  for (const value of [null, "", "fr", "ml-IN", "en-US", "constructor"]) assert.equal(localeFrom(value), "en");
  for (const { code } of languages) assert.equal(localeFrom(code), code);
});

test("translation catalogs have matching keys, unique entries, placeholders and native script", () => {
  const scripts = { ml: /\p{Script=Malayalam}/u, ta: /\p{Script=Tamil}/u, hi: /\p{Script=Devanagari}/u, te: /\p{Script=Telugu}/u };
  const tokens = (value: string) => [...value.matchAll(/\{(\w+)\}/g)].map(item => item[1]).sort();
  for (const { code } of languages) {
    const raw = readFileSync(new URL("../messages/" + code + ".json", import.meta.url), "utf8");
    const catalog = messages[code];
    const t = createTranslator({ locale: code, messages: catalog, onError: error => { throw error; } });
    const expected = Object.entries(messages.en);
    assert.equal([...raw.matchAll(/^    "[^"]+":/gm)].length, expected.reduce((total, [, group]) => total + Object.keys(group).length, 0));
    assert.deepEqual(Object.keys(catalog), Object.keys(messages.en));
    for (const [group, entries] of expected) {
      const translated = catalog[group as keyof typeof catalog] as Record<string, string>;
      assert.deepEqual(Object.keys(translated), Object.keys(entries));
      for (const [key, source] of Object.entries(entries)) {
        const value = translated[key]!;
        assert.equal(keyFor(source), group + "." + key);
        assert.ok(value.trim() && !value.includes("�"), key);
        assert.deepEqual(tokens(value), tokens(source), key);
        const args = Object.fromEntries([...source.matchAll(/\{(\w+)(?:, plural,|\})/g)]
          .map(match => [match[1], match[1] === "count" ? 2 : "sample"]));
        assert.ok(t(keyFor(source)!, args).trim(), key);
        assert.doesNotMatch(value, /\b(?:demo|mock|sample login)\b|ഡെമോ|டெமோ|डेमो|డెమో/iu, key);
        if (code !== "en") {
          assert.notEqual(value, source, key);
          assert.match(value, scripts[code], key);
        }
      }
    }
  }
});

test("interpolation preserves names, UTC dates and numeric sensor values", () => {
  for (const { code } of languages) {
    const t = createTranslator({ locale: code, messages: messages[code] });
    const name = "Fictional {example} Sample";
    assert.ok(t("doctor.welcome_name", { name }).includes(name));
    const range = t("reports.start_through_end_utc", { start: "2026-12-01", end: "2026-12-31" });
    assert.match(range, /2026-12-01.*2026-12-31.*UTC/);
    assert.ok(t("patient.battery_charge_updated_to_charge", { charge: 0 }).includes("0%"));
    const date = new Intl.DateTimeFormat(displayLocale(code), { dateStyle: "medium", timeZone: "UTC" });
    assert.ok(date.format(new Date("2026-12-26T06:30:00Z")).includes("2026"));
  }
});

test("locale selection cannot grant patient or clinical permissions", () => {
  const session: PortalSession = { actor: { role: "doctor", id: "DEMO-D001", status: "active", verification: "verified" }, expiresAt: 2000 };
  for (const { code } of languages) {
    assert.equal(localeFrom(code), code);
    assert.equal(authorize(session, { patientId: "DEMO-P103", permission: "reports.read" }, careRelationships, 1000), "denied");
    assert.equal(authorize(session, { patientId: "DEMO-P001", permission: "reports.export", surface: "patient-view" }, careRelationships, 1000), "denied");
    assert.equal(authorize(session, { patientId: "DEMO-P001", permission: "patients.read" }, careRelationships, 2000), "expired");
  }
});


test("localized report labels preserve user text even when it matches a system label", () => {
  const table: ReportTable = {
    title: "Medical history", columns: ["Category", "Record", "Details"],
    rows: [["Allergies", "None reported", "Not recorded"], ["Allergies", "None reported", ""]],
    historyStatusRows: [1],
  };
  for (const { code } of languages) {
    const t = createTranslator({ locale: code, messages: messages[code] });
    const copy = (source: string) => keyFor(source) ? t(keyFor(source)!) : source;
    assert.equal(reportCell("patient", table, table.rows[0]!, 1, copy), "None reported");
    assert.equal(reportCell("patient", table, table.rows[0]!, 2, copy), "Not recorded");
    assert.equal(reportCell("patient", table, table.rows[1]!, 1, copy), copy("None reported"));
    assert.equal(reportCell("patient", table, table.rows[0]!, 0, copy), copy("Allergies"));
    assert.equal(reportCell("appointments", { title: "Appointment changes", columns: ["Action"], rows: [] },
      ["request-change"], 0, copy), copy("Request rescheduling"));
  }
});
