import type { Role } from "./auth";
import type { SampleId } from "./medical-document";

export type Identity = { id: string; role: Role; name: string; status: string; authorized: boolean };
export type Assignment = { patient: string; permissions: string[]; name: string };
export type RecordKind = "details" | "history" | "vitals" | "treatment" | "document" | "diary" | "note";
export type Entry = {
  id: string; patient: string; author: string; kind: RecordKind; title: string; body: string;
  previous: string | null; created_at: string; observed_at: string; value: number | null;
  diastolic: number | null; pain: number | null; draft: boolean;
};
export type Case = {
  id: string; patient: string; doctor: string; kind: "appointments" | "alerts"; body: string;
  starts_at: string | null; state: string; revision: number; created_at: string;
};
export type Notice = { id: string; case_id: string; state: string; read_at: string | null; revision: number; created_at: string };
export type Workspace = {
  identity: Identity; roster: Assignment[]; selection: Assignment | null;
  records: Entry[]; cases: Case[]; notices: Notice[];
};
export type Sources = { patient: string; permissions: string[]; records: Entry[]; cases: Case[] };
export type Command =
  | { op: "login"; role: Role; email: string; password: string; code: string }
  | { op: "logout" }
  | { op: "load"; patient?: string }
  | { op: "save"; patient: string; record: Partial<Entry> }
  | { op: "change"; patient: string; action: string; id?: string; revision?: number; body?: string; slot?: string }
  | { op: "document"; patient: string; id: string; sample: SampleId; title: string; upload: boolean }
  | { op: "report"; patient: string; exporting: boolean };
