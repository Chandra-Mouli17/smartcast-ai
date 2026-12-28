import type { Identity, Sources } from "../../types/connected.ts";
import type { Report, ReportBlock, ReportTable, Section } from "../../types/clinical-reports.ts";
import { historyLabels, vitalLabels } from "../medical-profile.ts";
import { symptomLabels } from "../symptom-diary.ts";

const utc = (value:string) => new Date(value).toISOString();

export function databaseReport(source: Sources, patientId: string, clinician: Identity, now: Date): Report {
  const blocks: ReportBlock[] = [];
  const { records, cases, permissions } = source;
  function add(permission: string, section: Section, tables: ReportTable[]) {
    if (permissions.includes(permission)) blocks.push({ section, tables });
  }
  const details = records.filter(row => row.kind === "details").at(-1);
  add("medical", "patient", [
    { title: "Patient details", columns: ["Field","Recorded value"], rows: [
      ["Name",details?.title ?? source.patient], ["Notes",details?.body ?? null],
    ] },
    { title: "Medical history", columns: ["Category","Details"], rows: records.filter(row => row.kind === "history")
      .map(row => [historyLabels[row.title as keyof typeof historyLabels], row.body]) },
    { title: "Vital signs", columns: ["Timestamp (UTC)","Measurement","Value","Notes"], rows: records.filter(row => row.kind === "vitals")
      .map(row => {
        const measurement = vitalLabels[row.title as keyof typeof vitalLabels];
        const value = row.value + (row.diastolic == null ? "" : "/" + row.diastolic);
        return [utc(row.observed_at), measurement.label, value + " " + measurement.unit, row.body];
      }) },
  ]);
  const diary = records.filter(row => row.kind === "diary");
  add("diary", "symptoms", [{
    title: "Symptom diary", columns: ["Timestamp (UTC)","Pain (0–10)","Symptoms","Notes"],
    rows: diary.map(row => [utc(row.observed_at), row.pain, row.title === "none" ? "No symptoms reported" :
      row.title ? symptomLabels[row.title as keyof typeof symptomLabels] : null, row.body]),
    symptomNames: diary.map(row => row.title ? [row.title === "none" ? "No symptoms reported" :
      symptomLabels[row.title as keyof typeof symptomLabels]] : null),
  }]);
  for (const kind of ["treatment","note"] as const) {
    const section = kind === "note" ? "notes" : kind;
    add(section, section, [{ title: kind === "note" ? "Finalized clinical notes" : "Cast & Treatment",
      columns: ["Timestamp (UTC)",kind === "note" ? "Category" : "Cast type","Details"],
      rows: records.filter(row => row.kind === kind && !row.draft).map(row => [utc(row.created_at),row.title,row.body]) }]);
  }
  for (const section of ["appointments","alerts"] as const) {
    add(section, section, [{ title: section === "alerts" ? "Clinical alerts" : "Appointments and follow-ups",
      columns: ["Timestamp (UTC)","Status","Details"],
      rows: cases.filter(row => row.kind === section).map(row => [utc(row.starts_at ?? row.created_at),
        row.state[0]!.toUpperCase() + row.state.slice(1),row.body]) }]);
  }
  if (!blocks.length) throw new Error("Denied");
  const generatedAt = now.toISOString();
  const dates = [...records.map(row => row.observed_at), ...cases.map(row => row.starts_at ?? row.created_at), generatedAt]
    .map(date => utc(date).slice(0,10)).sort();
  return { id: crypto.randomUUID(), patientId, clinician: clinician.name, type: "recovery",
    from: dates[0]!, through: dates.at(-1)!, generatedAt, sections: blocks.map(block => block.section), blocks };
}
