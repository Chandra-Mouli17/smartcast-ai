import { Text } from "@/components/ui/language-provider";
import Link from "next/link";
import { Card, EmptyState } from "@/components/ui/primitives";

export const metadata = { title: "Page not found", description: "Check the address or return to SmartCast AI." };

export default function NotFound() {
  return <Card><EmptyState title="Page not found">
    <p><Text id="recordsUI.check_the_address_or_return_to_the_preview" /></p>
    <Link className="btn primary mt-6" href="/"><Text id="recordsUI.go_home" /></Link>
  </EmptyState></Card>;
}
