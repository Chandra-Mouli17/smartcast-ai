import type { Metadata } from "next";
import { SymptomDiary } from "@/features/wallet/diary/symptom-diary";

export const metadata: Metadata = { title: "Symptom diary" };

export default function Page() {
  return <SymptomDiary />;
}
