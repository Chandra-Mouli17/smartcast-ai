import Link from "next/link";
import { Card, EmptyState } from "@/components/ui/primitives";

export default function NotFound() {
  return <Card><EmptyState title="Page not found">
    <p>Check the address or return to the preview.</p>
    <Link className="btn primary mt-6" href="/">Go home</Link>
  </EmptyState></Card>;
}
