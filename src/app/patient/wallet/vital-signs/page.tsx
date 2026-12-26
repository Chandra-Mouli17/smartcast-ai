import type { Metadata } from "next";
import { Wallet } from "@/features/wallet/wallet";

export const metadata: Metadata = { title: "Vital signs" };

export default function Page() {
  return <Wallet screen="vital-signs" />;
}
