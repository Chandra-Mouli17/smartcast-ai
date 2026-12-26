import type { Metadata } from "next";
import { Wallet } from "@/features/wallet/wallet";

export const metadata: Metadata = { title: "Patient details" };

export default function Page() {
  return <Wallet screen="patient-details" />;
}
