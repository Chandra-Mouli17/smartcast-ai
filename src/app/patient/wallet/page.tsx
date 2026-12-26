import type { Metadata } from "next";
import { Wallet } from "@/features/wallet/wallet";

export const metadata: Metadata = { title: "Smart Wallet" };

export default function Page() {
  return <Wallet screen="overview" />;
}
