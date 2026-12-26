import assert from "node:assert/strict";
import test from "node:test";
import { sampleDiary } from "../src/data/mock/symptom-diary.ts";
import { createSymptomDiaryService, diaryEntries, localInputTime, painHistory } from "../src/services/symptom-diary.ts";
import type { SymptomDraft, SymptomDiaryService } from "../src/types/symptom-diary.ts";

const now = () => new Date("2026-12-26T14:30:00Z");
const time = (ms: number) => localInputTime(new Date(now().getTime() + ms));
const oneDay = 86_400_000;
const draft: SymptomDraft = { localTime: time(0), pain: null, symptoms: { status: "unrecorded" }, other: "", notes: "" };
const createEmpty = () => createSymptomDiaryService({ includeFixtures: false, now });

test("six deterministic fictional fixtures include missing pain, zero, and explicit absence", () => {
  const a = sampleDiary(now());
  assert.deepEqual(a, sampleDiary(now()));
  assert.equal(a.length, 6);
  assert.ok(a.some(entry => entry.pain === null));
  assert.ok(a.some(entry => entry.pain === 0 && entry.symptoms.status === "none"));
  assert.equal(new Set(a.map(entry => entry.id)).size, 6);
});

test("accepts optional integer pain from zero to ten", () => {
  const diary = createEmpty();
  for (const pain of [-1, 11, 4.5, NaN, Infinity]) assert.throws(() => diary.create({ ...draft, pain }), /whole-number pain/);
  assert.equal(diary.create({ ...draft, pain: 0 }).pain, 0);
  assert.equal(diary.create({ ...draft, pain: 10 }).pain, 10);
  assert.equal(diary.create({ ...draft, notes: "Fictional note" }).pain, null);
});

test("validates local timestamps and stores the observation in UTC", () => {
  const diary = createEmpty();
  for (const localTime of ["", "2025-02-29T10:00", "2026-04-31T08:00", "2026-11-12T24:00", time(60_000)]) {
    assert.throws(() => diary.create({ ...draft, localTime, pain: 0 }), /now or earlier/);
  }
  assert.equal(diary.create({ ...draft, localTime: time(-60_000), pain: 3 }).observedAt,
    new Date(now().getTime() - 60_000).toISOString());
});

test("validates symptom choices and distinguishes no symptoms from missing symptoms", () => {
  const diary = createEmpty();
  assert.throws(() => diary.create(draft), /observation/);
  assert.throws(() => diary.create({ ...draft, symptoms: { status: "reported", selected: [] } }), /listed symptoms/);
  assert.throws(() => diary.create({ ...draft, symptoms: { status: "reported", selected: ["itching", "itching"] } }), /listed symptoms/);
  assert.throws(() => diary.create({ ...draft, symptoms: { status: "none", selected: ["itching"] } as SymptomDraft["symptoms"] }), /No symptoms reported/);
  assert.equal(diary.create({ ...draft, symptoms: { status: "none" } }).symptoms.status, "none");
  assert.equal(diary.create({ ...draft, pain: 0 }).symptoms.status, "unrecorded");
  const selected = ["itching", "swelling"] as const;
  assert.deepEqual(diary.create({ ...draft, symptoms: { status: "reported", selected } }).symptoms,
    { status: "reported", selected });
});

test("limits notes and only accepts an Other description with Other selected", () => {
  const diary = createEmpty();
  assert.throws(() => diary.create({ ...draft, notes: "x".repeat(401) }), /Shorten/);
  assert.throws(() => diary.create({ ...draft, other: "An example" }), /Select Other/);
  assert.throws(() => diary.create({ ...draft, symptoms: { status: "reported", selected: ["other"] }, other: "x".repeat(121) }), /Shorten/);
  const entry = diary.create({ ...draft, symptoms: { status: "reported", selected: ["other"] }, other: " Example ", notes: " A note " });
  assert.equal(entry.other, "Example");
  assert.equal(entry.notes, "A note");
});

test("creates, retrieves, edits and deletes with stable entry identity and timestamps", () => {
  const diary = createEmpty();
  const original = diary.create({ ...draft, pain: 1 });
  assert.equal(diary.retrieve(original.id), original);
  const edited = diary.edit(original.id, { ...draft, pain: 4 });
  assert.equal(edited.id, original.id);
  assert.equal(edited.observedAt, original.observedAt);
  assert.equal(diary.list("all").length, 1);
  assert.equal(diary.retrieve(original.id)?.pain, 4);
  diary.remove(original.id);
  assert.equal(diary.retrieve(original.id), undefined);
  assert.throws(() => diary.remove(original.id), /unavailable/);
});

test("sorts by observation time and applies inclusive 7-day and 30-day boundaries", () => {
  const diary = createEmpty();
  const month = diary.create({ ...draft, localTime: time(-30 * oneDay), pain: 2 });
  const week = diary.create({ ...draft, localTime: time(-7 * oneDay), pain: 1 });
  const old = diary.create({ ...draft, localTime: time(-30 * oneDay - 60_000), pain: 3 });
  assert.deepEqual(diary.list("7"), [week]);
  assert.deepEqual(diary.list("30"), [week, month]);
  assert.deepEqual(diary.list("all"), [week, month, old]);
  assert.deepEqual(diaryEntries(diary.list("all"), "7", new Date(now().getTime() + 60_000)), []);
});

test("chart keeps null distinct from zero, retains same-day points and sorts chronologically", () => {
  const diary = createEmpty();
  diary.create({ ...draft, pain: 0 });
  diary.create({ ...draft, localTime: time(-60_000), notes: "No score entered" });
  diary.create({ ...draft, localTime: time(-oneDay), pain: 4 });
  const points = painHistory(diary.list("all"));
  assert.deepEqual(points.map(point => point.score), [4, null, 0]);
  assert.deepEqual(points.map(point => point.time), [now().getTime() - oneDay, now().getTime() - 60_000, now().getTime()]);
});

function loaded(diary: SymptomDiaryService) {
  return new Promise<void>(resolve => {
    const stop = diary.subscribe(() => {
      if (diary.getSnapshot().status !== "loading") { stop(); resolve(); }
    });
  });
}

test("empty, loading and error states recover to the prior dataset", async () => {
  const diary = createSymptomDiaryService({ now, delay: 0 });
  diary.open("empty");
  assert.equal(diary.getSnapshot().status, "loading");
  await loaded(diary);
  assert.deepEqual(diary.list("all"), []);
  const entry = diary.create({ ...draft, pain: 0 });
  diary.open("error");
  await loaded(diary);
  assert.equal(diary.getSnapshot().status, "error");
  assert.equal(diary.retrieve(entry.id), undefined);
  diary.retry();
  await loaded(diary);
  assert.deepEqual(diary.list("all"), [entry]);
  diary.open("sample");
  await loaded(diary);
  assert.equal(diary.list("all").length, 6);
});

test("session instances isolate edits and newly added observations", () => {
  const first = createSymptomDiaryService({ now });
  const second = createSymptomDiaryService({ now });
  const entry = first.create({ ...draft, pain: 10 });
  first.remove("sample-diary-1");
  assert.equal(second.retrieve(entry.id), undefined);
  assert.ok(second.retrieve("sample-diary-1"));
});
