import Link from "next/link";

export function Brand() {
  return <Link href="/" prefetch={false} className="brand" aria-label="SmartCast AI">
    <svg width="38" height="38" viewBox="0 0 40 40" aria-hidden="true">
      <rect width="40" height="40" rx="12" fill="var(--action)" />
      <path d="M6 20H13L17 11L23 29L27 20H34" stroke="var(--on-action)" strokeWidth="3.3" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </svg>
    <span>SmartCast <b>AI</b></span>
  </Link>;
}
