import { samples } from "../data/mock/accounts.ts";
import { sampleDoctors } from "../data/mock/portal-accounts.ts";
import { applicable, reportSections, reportTypes, sectionKeys } from "../types/clinical-reports.ts";
import type { Report, ReportBlock, ReportRequest, ReportTable, Section } from "../types/clinical-reports.ts";
import type { PatientPermission } from "../types/portal-access.ts";
import type { createClinicalCare } from "./clinical-care.ts";
import type { createClinicalReview } from "./clinical-review.ts";
import type { createAppointments } from "./appointments.ts";
import type { AnalyticsRead } from "../types/doctor-analytics.ts";
import type { DashboardAlert } from "../types/clinical-dashboard.ts";
import type { AuthorizedPatientView } from "../types/clinical-patient.ts";
import { analyticsSensors, analyzeTelemetryWindow, channelLabels, csvCell } from "./doctor-analytics.ts";
import { historyKinds, historyLabels, historyStatuses } from "./medical-profile.ts";
import { symptomLabels } from "./symptom-diary.ts";
import { upcoming } from "./appointments.ts";

type Sources = {
  now: () => Date;
  clinicianId: string;
  allowed: (permission: PatientPermission, patientId: string) => boolean;
  patient: (id: string) => Pick<AuthorizedPatientView, "name" | "age" | "medical"> | null;
  readAnalytics: (id: string, scenario: "sample") => AnalyticsRead;
  care: ReturnType<typeof createClinicalCare>;
  review: ReturnType<typeof createClinicalReview>;
  alerts: (id: string) => DashboardAlert[];
  appointments: ReturnType<typeof createAppointments>;
};

const denied = "Report unavailable.";

function date(value: string) {
  const time = Date.parse(value);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(time) || new Date(time).toISOString().slice(0, 10) !== value)
    throw new Error("Enter valid start and end dates in UTC.");
  return time;
}

function sensorReport(read: AnalyticsRead, start: number, end: number): ReportBlock {
  if (read.status !== "ready") throw new Error(denied);
  const tables: ReportTable[] = [];
  const series: NonNullable<ReportBlock["series"]> = [];
  for (const sensor of analyticsSensors) {
    const result = analyzeTelemetryWindow(read.device, { sensor, series: "xyz" }, start, end);
    if (!result.rows.length) continue;
    const labels = result.series.map(({ channel }) => channelLabels[channel]);
    const title = result.label + " (" + result.unit + ")";
    const rounded = (value: number | null) => value === null ? null : Number(value.toFixed(result.digits));
    tables.push({
      title, columns: ["Channel", "Min", "Max", "Mean", "Valid", "Missing", "Invalid"],
      rows: result.series.map(({ stats }, index) => [labels[index]!, rounded(stats.min), rounded(stats.max),
        rounded(stats.mean), stats.valid, stats.missing, stats.invalid]),
    });
    tables.push({
      title: title + " readings", csv: true,
      columns: ["Timestamp (UTC)", ...labels.flatMap(label => [label + " (" + result.unit + ")", label + " validity"])],
      rows: result.rows.map(row => [row.at, ...row.cells.flatMap(cell => [cell.value, cell.state])]),
    });
    result.series.forEach(({ channel }, index) => series.push({
      label: title + (channel === "value" ? "" : " · " + channelLabels[channel]),
      points: result.rows.map(row => ({ at: row.at, value: row.cells[index]?.value ?? null })),
    }));
  }
  return { section: "sensors", tables, series, description:
    "Simulated BME280 environmental readings, not body temperature. One uncalibrated FSR in raw ADC counts. MPU6050 motion and device battery. Missing and invalid readings leave gaps." };
}

function reportBlock(source: Sources, section: Section, id: string, start: number, end: number, now: number): ReportBlock {
  const within = (value: string) => Date.parse(value) >= start && Date.parse(value) <= end;
  const tables: ReportTable[] = [];
  switch (section) {
    case "patient": {
      const patient = source.patient(id);
      if (!patient?.medical) throw new Error(denied);
      const { history, personal } = patient.medical;
      tables.push({ title: "Patient profile at generation", columns: ["Field", "Recorded value"],
        rows: [["Name", patient.name], ["Reference", id], ["Age (years)", patient.age],
          ["Gender", personal.gender || null], ["Treating clinician", samples.professional.name]] });
      const historyStatusRows: number[] = [];
      const historyRows: ReportTable["rows"] = [];
      for (const kind of historyKinds) {
        const item = history[kind];
        if (!item.records.length) {
          historyStatusRows.push(historyRows.length);
          historyRows.push([historyLabels[kind], historyStatuses[item.status], ""]);
        }
        for (const entry of item.records) historyRows.push([historyLabels[kind], entry.name,
          ["reaction" in entry && entry.reaction, "when" in entry && entry.when, entry.notes].filter(Boolean).join(" · ")]);
      }
      tables.push({ title: "Medical history", columns: ["Category", "Record", "Details"], rows: historyRows, historyStatusRows });
      break;
    }
    case "sensors": return sensorReport(source.readAnalytics(id, "sample"), start, end);
    case "symptoms": {
      const diary = source.review.symptoms(id);
      if (diary.status !== "ready") throw new Error(denied);
      const entries = diary.rows.filter(item => within(item.observedAt)).reverse();
      tables.push({ title: "Patient-reported observations", csv: true, columns: ["Observed (UTC)", "Pain (0–10)", "Symptoms", "Notes"],
        symptomNames: entries.map(item => item.symptoms.status === "reported" ?
          item.symptoms.selected.map(key => key === "other" ? { original: item.other } : symptomLabels[key]) : null),
        rows: entries.map(item => [item.observedAt, item.pain, item.symptoms.status === "none" ? "None reported" :
          item.symptoms.status === "reported" ? item.symptoms.selected.map(key => key === "other" ? item.other : symptomLabels[key]).join(", ") : null,
          item.notes]) });
      return { section, tables, series: entries.length ? [{ label: "Patient-reported pain (0–10)",
        points: entries.map(item => ({ at: item.observedAt, value: item.pain })) }] : [] };
    }
    case "treatment": {
      const care = source.care.treatment(id);
      if (!care) throw new Error(denied);
      const revisions = care.history.filter(item => Date.parse(item.recordedAt) <= end);
      const plan = revisions[0]?.content ?? care.baseline;
      if (plan) tables.push({ title: "Treatment at period end", treatmentBaseline: !revisions.length, columns: ["Field", "Recorded value"],
        rows: [["Fracture", plan.fractureType || null], ["Body part", [plan.side, plan.bodyPart].filter(Boolean).join(" ")],
          ["Cast", plan.castType], ["Cast applied", plan.castDate], ["Treating clinician", plan.doctor],
          ["Status", plan.status], ["Plan", plan.plan], ["Instructions", plan.instructions],
          ["Doctor-entered estimated removal", plan.estimatedRemoval], ["Planned review", plan.followUp]] });
      tables.push({ title: "Treatment revisions", columns: ["Recorded (UTC)", "Clinician", "Reason", "Plan", "Instructions"],
        rows: revisions.filter(item => within(item.recordedAt)).map(item =>
          [item.recordedAt, item.authorId, item.reason, item.content.plan, item.content.instructions]) });
      tables.push({ title: "Cast events", columns: ["Event (UTC)", "Type", "Clinician", "Details", "Observations"],
        rows: care.events.filter(item => within(item.eventAt)).map(item =>
          [item.eventAt, item.type, item.authorId, item.details, item.observations]) });
      break;
    }
    case "notes": {
      const notes = source.care.notes(id);
      if (!notes) throw new Error(denied);
      for (const note of notes.rows) {
        if (note.status !== "Finalized" || !within(note.content.encounterAt)) continue;
        const content = note.content;
        tables.push({ title: content.title, columns: ["Clinical note", "Recorded value"],
          rows: [["Encounter (UTC)", content.encounterAt], ["Finalized (UTC)", note.finalizedAt],
            ["Category", content.category], ["Author", note.authorId], ["Subjective", content.subjective],
            ["Objective", content.objective], ["Assessment", content.assessment], ["Plan", content.plan],
            ["Additional", content.additional], ...note.amendments.filter(item => Date.parse(item.recordedAt) <= end)
              .map(item => ["Amendment · " + item.recordedAt, [item.authorId, item.reason, item.content].join(" · ")])] });
      }
      break;
    }
    case "alerts": {
      tables.push({ title: "Alert history", csv: true,
        columns: ["Created (UTC)", "Reference", "Severity", "Description", "Acknowledgment", "Review", "Escalations", "Resolution"],
        rows: source.alerts(id).filter(item => within(item.createdAt)).map(item => [
          item.createdAt, item.id, item.severity, item.description, item.acknowledgment.status, item.review.status,
          item.escalations.map(event => event.at + " · " + event.recipientId).join("; "),
          item.resolutions.map(event => event.at + " · " + event.outcome).join("; "),
        ]) });
      break;
    }
    case "appointments": {
      tables.push({ title: "Schedule and requests", csv: true,
        columns: ["Start (UTC)", "End (UTC)", "Reference", "Type", "Status", "Schedule", "Purpose", "Follow-up required", "Proposed start (UTC)"],
        rows: source.appointments.rows(id).filter(item => within(item.startsAt)).map(item => [
          item.startsAt, item.endsAt, item.id, item.type, item.status, upcoming(item, now) ? "Upcoming confirmed" :
            item.status === "Requested" ? "Request" : "History", item.purpose, item.requiresFollowUp ? "Yes" : "No",
          item.proposed?.startsAt ?? null,
        ]) });
      tables.push({ title: "Appointment changes", columns: ["Recorded (UTC)", "Reference", "Action", "Status", "Slot (UTC)"],
        rows: source.appointments.rows(id).flatMap(item => item.history.filter(change => within(change.at))
          .map(change => [change.at, item.id, change.action, change.status, change.slot.startsAt])) });
      break;
    }
  }
  return { section, tables };
}

export function reportCsv(report: Report) {
  const tables = report.blocks.flatMap(block => block.tables.filter(table => table.csv && table.rows.length));
  if (!tables.length) return null;
  const header = ["Report", "Generated (UTC)", "Patient reference", "Clinician", "From (UTC)", "Through (UTC)", "Source", "Dataset"];
  const columns = [...new Set(tables.flatMap(table => table.columns))];
  const rows = tables.flatMap(table => table.rows.map(row => [
    report.id, report.generatedAt, report.patientId, report.clinician, report.from, report.through, "simulated", table.title,
    ...columns.map(key => row[table.columns.indexOf(key)] ?? null),
  ]));
  return [[...header, ...columns], ...rows].map(row => row.map(csvCell).join(",")).join("\r\n") + "\r\n";
}

export function createClinicalReports(source: Sources) {
  const saved = new Map<string, Report>();
  const allowed = (id: string, permission: PatientPermission) =>
    source.clinicianId === sampleDoctors[0].id && source.allowed("patients.read", id) &&
    source.allowed("reports.read", id) && source.allowed(permission, id);
  const sections = (id: string) => sectionKeys.filter(key => allowed(id, reportSections[key].permission));
  function authorized(id: string, patientId: string, exporting = false) {
    const report = saved.get(id);
    if (!report || report.patientId !== patientId || !report.sections.every(key => sections(patientId).includes(key)) ||
      (exporting && !allowed(patientId, "reports.export"))) return null;
    return report;
  }
  function reopen(id: string, patientId: string, exporting = false) {
    return structuredClone(authorized(id, patientId, exporting));
  }
  return {
    sections,
    generate(request: ReportRequest) {
      const { patientId, type } = request;
      if (!allowed(patientId, "reports.read") || !Object.hasOwn(reportTypes, type)) throw new Error(denied);
      const selected = [...new Set(request.sections)];
      if (!selected.length) throw new Error("Select at least one report section.");
      const permitted = sections(patientId);
      if (!selected.every(key => permitted.includes(key) && applicable(type).includes(key))) throw new Error(denied);
      const start = date(request.from);
      const end = date(request.through) + 86399999;
      if (start > end) throw new Error("End date must be on or after the start date.");
      const clock = source.now();
      const blocks = selected.map(key => reportBlock(source, key, patientId, start, end, clock.getTime()));
      const report: Report = { patientId, type, from: request.from, through: request.through, sections: selected, blocks, id: "SC-" + crypto.randomUUID(),
        clinician: samples.professional.name + " · " + source.clinicianId, generatedAt: clock.toISOString() };
      saved.set(report.id, structuredClone(report));
      return report;
    },
    reopen,
    history() {
      return Array.from(saved.values()).reverse().flatMap(item => {
        const report = authorized(item.id, item.patientId);
        if (!report) return [];
        const { id, type, generatedAt, clinician, patientId, from, through } = report;
        return [{ id, type, generatedAt, clinician, patientId, from, through,
          csv: report.blocks.some(block => block.tables.some(table => table.csv && table.rows.length)) }];
      });
    },
    csv(id: string, patientId: string) {
      const report = authorized(id, patientId, true);
      return report && reportCsv(report);
    },
    clear: () => saved.clear(),
  };
}
