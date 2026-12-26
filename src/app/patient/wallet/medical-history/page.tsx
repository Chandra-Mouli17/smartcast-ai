import type { Metadata } from "next";
import { Wallet } from "@/features/wallet/wallet";

export const metadata: Metadata = { title: "Medical history" };

export default function Page() {
  return <Wallet screen="medical-history" />;
}
