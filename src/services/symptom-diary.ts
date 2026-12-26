import { sampleDiary } from "../data/mock/symptom-diary.ts";
import type {
  DiaryMode, DiaryPeriod, DiarySnapshot, Symptom, SymptomDiaryService, SymptomDraft, SymptomEntry,
} from "../types/symptom-diary.ts";

export const symptomLabels: Record<Symptom, string> = {
  swelling: "Swelling", itching: "Itching", numbness: "Numbness", tingling: "Tingling",
  discomfort: "Discomfort", "skin-irritation": "Skin irritation", other: "Other",
};
export const symptomOptions = Object.keys(symptomLabels) as Symptom[];
export const notesLimit = 400;
export const otherLimit = 120;
const day = 86_400_000;

export function localInputTime(date: Date) {
  const pad = (number: number) => String(number).padStart(2, "0");
  return `${String(date.getFullYear()).padStart(4, "0")}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function validate(draft: SymptomDraft, now: Date, previous?: SymptomEntry) {
  const localTime = draft.localTime;
  const original = previous ? new Date(previous.observedAt) : undefined;
  const date = original && localInputTime(original) === localTime ? original : new Date(localTime);
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(localTime) || localTime.startsWith("0000")
      || !Number.isFinite(date.getTime()) || localInputTime(date) !== localTime || date > now) {
    throw new Error("Enter a valid date and time that is now or earlier.");
  }
  const { pain, symptoms } = draft;
  if (pain !== null && (!Number.isInteger(pain) || pain < 0 || pain > 10)) {
    throw new Error("Choose a whole-number pain score from 0 to 10.");
  }
  if (symptoms.status === "reported") {
    const selected = symptoms.selected;
    if (!selected.length || new Set(selected).size !== selected.length || selected.some(item => !Object.hasOwn(symptomLabels, item))) {
      throw new Error("Choose one or more listed symptoms.");
    }
  } else if ((symptoms.status !== "none" && symptoms.status !== "unrecorded") || "selected" in symptoms) {
    throw new Error("Choose symptoms or select No symptoms reported.");
  }
  const notes = draft.notes.trim();
  const other = draft.other.trim();
  if (notes.length > notesLimit || other.length > otherLimit) throw new Error("Shorten your notes or the description of Other.");
  if (other && (symptoms.status !== "reported" || !symptoms.selected.includes("other"))) {
    throw new Error("Select Other before adding its description.");
  }
  if (pain === null && symptoms.status === "unrecorded" && !notes) {
    throw new Error("Record a pain score, symptom, or observation before saving.");
  }
  return { observedAt: date.toISOString(), pain, symptoms: structuredClone(symptoms), other, notes };
}

export function diaryEntries(entries: readonly SymptomEntry[], period: DiaryPeriod, now: Date) {
  const time = now.getTime();
  const earliest = period === "all" ? -Infinity : time - Number(period) * day;
  return entries.filter(({ observedAt }) => {
    const observed = Date.parse(observedAt);
    return observed >= earliest && observed <= time;
  }).sort((a, b) => b.observedAt.localeCompare(a.observedAt));
}

export function painHistory(entries: readonly SymptomEntry[]) {
  return entries.map(entry => ({ id: entry.id, time: Date.parse(entry.observedAt), score: entry.pain }))
    .sort((a, b) => a.time - b.time);
}

export function createSymptomDiaryService({ includeFixtures = true, now = () => new Date(), delay = 450 } = {}): SymptomDiaryService {
  const datasets: Record<"sample" | "empty", readonly SymptomEntry[]> = {
    sample: includeFixtures ? sampleDiary(now()) : [], empty: [],
  };
  let active: "sample" | "empty" = "sample";
  let snapshot: DiarySnapshot = { status: "ready", mode: active, entries: datasets[active] };
  let version = 0;
  let serial = 0;
  const listeners = new Set<() => void>();

  function publish(next: DiarySnapshot) {
    snapshot = next;
    listeners.forEach(listener => listener());
  }

  function open(mode: DiaryMode) {
    const attempt = ++version;
    publish({ status: "loading", mode });
    setTimeout(() => {
      if (attempt !== version) return;
      if (mode === "error") publish({ status: "error", mode });
      else {
        active = mode;
        publish({ status: "ready", mode, entries: datasets[mode] });
      }
    }, delay);
  }

  function retrieve(id: string) {
    return snapshot.status === "ready" ? snapshot.entries.find(entry => entry.id === id) : undefined;
  }

  function update(transform: (entries: readonly SymptomEntry[]) => readonly SymptomEntry[]) {
    if (snapshot.status !== "ready") throw new Error("The diary is unavailable. Try again.");
    datasets[active] = transform(snapshot.entries);
    publish({ status: "ready", mode: active, entries: datasets[active] });
  }

  return {
    getSnapshot: () => snapshot,
    subscribe(listener) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    list: period => snapshot.status === "ready" ? diaryEntries(snapshot.entries, period, now()) : [],
    retrieve,
    create(draft) {
      const entry = { ...validate(draft, now()), id: `diary-${++serial}` };
      update(entries => [entry, ...entries]);
      return entry;
    },
    edit(id, draft) {
      const previous = retrieve(id);
      if (!previous) throw new Error("This entry is unavailable.");
      const entry = { ...validate(draft, now(), previous), id };
      update(entries => entries.map(item => item.id === id ? entry : item));
      return entry;
    },
    remove(id) {
      if (!retrieve(id)) throw new Error("This entry is unavailable.");
      update(entries => entries.filter(entry => entry.id !== id));
    },
    open,
    retry: () => open(active),
  };
}
