import Link from "next/link";

export default function NotFound() {
  return <div className="space-y-4"><h1>Page not found</h1><p>This page is not part of the SmartCast AI foundation.</p><Link href="/">Return to the project overview</Link></div>;
}
