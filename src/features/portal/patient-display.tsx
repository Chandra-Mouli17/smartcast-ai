import { Text, Label, useDisplayLocale } from "@/components/ui/language-provider";
import { StatusBadge } from "@/components/ui/primitives";
import type { ReactNode } from "react";
import { freshnessLabels, sampleTime } from "@/services/device";
import { alertCategories } from "@/services/clinical-patients";
import type { Connectivity } from "@/types/clinical-dashboard";
import type { AlertSeverity } from "@/types/clinical-alert";
import type { TelemetryFreshness, Vector3 } from "@/types/telemetry";

export const missing = "Not recorded";
export const categoryName = (category: AlertSeverity) => category.charAt(0).toUpperCase() + category.slice(1);

export function measurement(value: number | null | undefined, unit: string) {
  return value == null ? missing : `${value} ${unit}`;
}

export function vector(value: Vector3 | null | undefined, unit: string) {
  return value ? `X ${value.x}, Y ${value.y}, Z ${value.z} ${unit}` : missing;
}



export function ClinicalTime({ value, precise = false }: { value: string | null | undefined; precise?: boolean }) {
  const locale = useDisplayLocale();
  return value ? <time dateTime={value}>{sampleTime(value, true, precise ? "second" : "minute", locale)}</time> : <Label source={missing} />;
}

export function PatientDate({ value }: { value: string | undefined }) {
  const dateOnly = new Intl.DateTimeFormat(useDisplayLocale(), { dateStyle: "medium", timeZone: "UTC" });
  return value ? <time dateTime={value}>{dateOnly.format(new Date(value))}</time> : <Label source={missing} />;
}

export function PatientDetail({ label, children }: { label: string; children: ReactNode }) {
  return <div><dt><Label source={label} /></dt><dd>{children == null || children === missing ? <Label source={missing} /> : children}</dd></div>;
}

export function FreshnessStatus({ freshness }: { freshness: TelemetryFreshness }) {
  return <StatusBadge tone={freshness === "stale" ? "warning" : "neutral"}><Label source={freshnessLabels[freshness]} /></StatusBadge>;
}

export function DeviceStatus({ status }: { status: Connectivity }) {
  return <StatusBadge tone={status === "Connected" ? "positive" : status === "Offline" ? "warning" : "neutral"}>
    <Label source={status} />
  </StatusBadge>;
}

export function UnresolvedSummary({ alerts }: { alerts: readonly AlertSeverity[] }) {
  if (alerts.length === 0) return <span className="muted"><Text id="doctor.none_unresolved" /></span>;
  return <div className="patient-badges">
    {alertCategories.map(category => {
      const count = alerts.filter(alert => alert === category).length;
      return count > 0 && <StatusBadge key={category} tone={category === "critical" ? "danger" : category === "warning" ? "warning" : "info"}>
        {count} <Label source={categoryName(category)} />
      </StatusBadge>;
    })}
  </div>;
}
