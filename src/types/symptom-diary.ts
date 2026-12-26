export type Symptom = "swelling" | "itching" | "numbness" | "tingling" | "discomfort" | "skin-irritation" | "other";
export type SymptomReport =
  | { status: "unrecorded" | "none" }
  | { status: "reported"; selected: readonly Symptom[] };
export type DiaryPeriod = "7" | "30" | "all";
export type DiaryMode = "sample" | "empty" | "error";

export interface SymptomObservation {
  pain: number | null;
  symptoms: SymptomReport;
  other: string;
  notes: string;
}
export interface SymptomEntry extends SymptomObservation {
  id: string;
  observedAt: string;
}
export interface SymptomDraft extends SymptomObservation {
  localTime: string;
}
export type DiarySnapshot =
  | { status: "loading" | "error"; mode: DiaryMode }
  | { status: "ready"; mode: Exclude<DiaryMode, "error">; entries: readonly SymptomEntry[] };

export interface SymptomDiaryService {
  getSnapshot: () => DiarySnapshot;
  subscribe: (listener: () => void) => () => void;
  list: (period: DiaryPeriod) => readonly SymptomEntry[];
  retrieve: (id: string) => SymptomEntry | undefined;
  create: (draft: SymptomDraft) => SymptomEntry;
  edit: (id: string, draft: SymptomDraft) => SymptomEntry;
  remove: (id: string) => void;
  open: (mode: DiaryMode) => void;
  retry: () => void;
}
