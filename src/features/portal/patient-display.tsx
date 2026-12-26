import { StatusBadge } from "@/components/ui/primitives";
import { sampleTime } from "@/services/device";
import { alertCategories } from "@/services/clinical-patients";
import type { Connectivity } from "@/types/clinical-dashboard";
import type { AlertSeverity } from "@/types/clinical-alert";

export const missing = "Not recorded";
export const categoryName = (category: AlertSeverity) => category.charAt(0).toUpperCase() + category.slice(1);

export function ClinicalTime({ value }: { value: string | null | undefined }) {
  return value ? <time dateTime={value}>{sampleTime(value, true)}</time> : missing;
}

export function DeviceStatus({ status }: { status: Connectivity }) {
  return <StatusBadge tone={status === "Connected" ? "positive" : status === "Offline" ? "warning" : "neutral"}>
    {status}
  </StatusBadge>;
}

export function UnresolvedSummary({ alerts }: { alerts: readonly AlertSeverity[] }) {
  if (alerts.length === 0) return <span className="muted">None unresolved</span>;
  return <div className="patient-badges">
    {alertCategories.map(category => {
      const count = alerts.filter(alert => alert === category).length;
      return count > 0 && <StatusBadge key={category} tone={category === "critical" ? "danger" : category === "warning" ? "warning" : "info"}>
        {count} {category}
      </StatusBadge>;
    })}
  </div>;
}
