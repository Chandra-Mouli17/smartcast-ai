import { actionLabels } from "../services/appointments.ts";
import type { AppointmentAction } from "../types/appointments.ts";
import type { Cell, ReportTable, Section } from "../types/clinical-reports.ts";

export type Translate = (source: string, values?: Record<string, string | number>) => string;

// Translate only known report labels. Notes, names, instructions and free text are opaque.
export function reportLabel(value: string, copy: Translate): string {
  if (value === "Pain (0–10)" || value === "Patient-reported pain (0–10)") return copy(value);
  if (value.endsWith(" readings")) return reportLabel(value.slice(0, -9), copy) + " · " + copy("Readings");
  if (value.endsWith(" validity")) return copy(value.slice(0, -9)) + " · " + copy("Validity");
  const axis = value.indexOf(" · ");
  if (axis > 0) return reportLabel(value.slice(0, axis), copy) + " · " + copy(value.slice(axis + 3));
  const unit = value.match(/^(.+?) (\(.*\))$/);
  if (unit) return copy(unit[1]!) + " " + unit[2];
  return copy(value);
}

const systemColumns: Partial<Record<Section, string[]>> = {
  patient: ["Field", "Category"], sensors: ["Channel"], treatment: ["Field", "Type"],
  notes: ["Clinical note"], alerts: ["Severity", "Acknowledgment", "Review"],
  appointments: ["Type", "Status", "Schedule", "Follow-up required", "Action"],
};

export function reportCell(section: Section, table: ReportTable, row: Cell[], index: number, copy: Translate) {
  const value = row[index];
  if (value == null || value === "") return copy("Not recorded");
  if (typeof value === "number") return value;
  if (section === "notes" && index === 0 && value.startsWith("Amendment · ")) return copy("Amendment") + value.slice(9);
  if (section === "alerts" && index === 2 && table.columns[index] === "Severity") return copy(value[0]!.toUpperCase() + value.slice(1));
  if (section === "alerts" && table.columns[index] === "Status") return copy(value);
  if (section === "alerts" && index === 4) return copy(value === "acknowledged" ? "Acknowledged" : "Not acknowledged");
  if (section === "alerts" && index === 5) return copy(value === "in-review" ? "In review" : value === "reviewed" ? "Reviewed" : "Awaiting review");
  if (section === "alerts" && index === 7) return value.replace(/\b(resolved|reopened)\b/g, word => copy(word === "resolved" ? "Resolved" : "Reopened"));
  if (section === "appointments" && table.columns[index] === "Action" && Object.hasOwn(actionLabels, value))
    return copy(actionLabels[value as AppointmentAction]);
  if (systemColumns[section]?.includes(table.columns[index]!)) return copy(value);
  if (section === "treatment" && table.treatmentBaseline && index === 1 && ["Fracture", "Body part", "Cast"].includes(String(row[0])))
    return copy(value);
  if (section === "treatment" && row[0] === "Status") return copy(value);
  if (section === "notes" && row[0] === "Category") return copy(value);
  if (section === "patient" && index === 1 && table.historyStatusRows?.includes(table.rows.indexOf(row)))
    return copy(value);
  if (section === "symptoms" && table.columns[index] === "Symptoms") {
    const names = table.symptomNames?.[table.rows.indexOf(row)];
    return names ? names.map(item => typeof item === "string" ? copy(item) : item.original).join(", ") : copy("No symptoms reported");
  }
  return value;
}
