import type { SymptomEntry, SymptomObservation } from "../../types/symptom-diary.ts";

const hour = 3_600_000;
const day = 24 * hour;
const sample: readonly { age: number; observation: SymptomObservation }[] = [
  { age: 2 * hour, observation: { pain: 2, symptoms: { status: "reported", selected: ["itching"] }, other: "", notes: "Noticed an itch in the afternoon." } },
  { age: 5 * hour, observation: { pain: 0, symptoms: { status: "none" }, other: "", notes: "" } },
  { age: 2 * day, observation: { pain: null, symptoms: { status: "reported", selected: ["tingling"] }, other: "", notes: "Brief tingling noted in the diary." } },
  { age: 4 * day, observation: { pain: 4, symptoms: { status: "reported", selected: ["discomfort"] }, other: "", notes: "" } },
  { age: 11 * day, observation: { pain: 5, symptoms: { status: "unrecorded" }, other: "", notes: "" } },
  { age: 36 * day, observation: { pain: 3, symptoms: { status: "unrecorded" }, other: "", notes: "First sample observation." } },
];

export function sampleDiary(anchor: Date): SymptomEntry[] {
  const minute = Math.floor(anchor.getTime() / 60_000) * 60_000;
  return sample.map(({ age, observation }, index) => ({
    ...structuredClone(observation), id: `sample-diary-${index + 1}`,
    observedAt: new Date(minute - age).toISOString(),
  }));
}
