import type { CanvasElement, Content, TDocumentDefinitions } from "pdfmake/interfaces";
import { disclaimer, reportSections, reportTypes } from "../types/clinical-reports.ts";
import type { Report, ReportSeries, ReportTable } from "../types/clinical-reports.ts";
import type { Translate } from "../lib/report-language.ts";

const teal = "#087a71";

function tableContent(table: ReportTable): Content[] {
  const heading: Content = { text: table.title, bold: true, margin: [0, 10, 0, 5] };
  if (!table.rows.length) return [heading, { text: "No matching records.", color: "#546478" }];
  // Long narrative cells flow as paragraphs so a page break can occur within a record.
  if (table.columns.length > 7 || table.rows.some(row => row.some(value => String(value ?? "").length > 180))) {
    return [heading, ...table.rows.flatMap(row => table.columns.map((column, index): Content => ({
      text: [{ text: column + "  ", bold: true }, String(row[index] ?? "") || "Not recorded"],
      margin: [0, index === 0 ? 10 : 2, 0, 2],
    })))];
  }
  return [heading, {
    layout: "lightHorizontalLines",
    table: {
      headerRows: 1,
      widths: table.columns.map(() => "*"),
      body: [
        table.columns.map(text => ({ text, bold: true, color: teal })),
        ...table.rows.map(row => row.map(value => String(value ?? "Not recorded") || "Not recorded")),
      ],
    },
    fontSize: 9,
  }];
}

export function reportPlot(series: ReportSeries) {
  const values = series.points.flatMap(point => point.value === null ? [] : [point.value]);
  if (!values.length) return null;
  const first = Date.parse(series.points[0]!.at);
  const last = Date.parse(series.points.at(-1)!.at);
  const low = Math.min(...values);
  const high = Math.max(...values);
  const canvas: CanvasElement[] = [];
  let previous: { x: number; y: number } | null = null;
  for (const point of series.points) {
    if (point.value === null) {
      previous = null;
      continue;
    }
    const x = 3 + 490 * (Date.parse(point.at) - first) / (last - first || 1);
    const y = 48 - 44 * (point.value - low) / (high - low || 1);
    if (previous) canvas.push({ type: "line", x1: previous.x, y1: previous.y, x2: x, y2: y, lineColor: teal });
    else canvas.push({ type: "ellipse", x, y, r1: 1.5, r2: 1.5, color: teal });
    previous = { x, y };
  }
  return { low, high, canvas };
}

function chart(series: ReportSeries): Content[] {
  const plot = reportPlot(series);
  if (!plot) return [];
  const { low, high, canvas } = plot;
  return [{ unbreakable: true, stack: [
    { text: series.label + " · " + low + " to " + high, margin: [0, 10, 0, 4], bold: true },
    { canvas },
    { text: series.points[0]!.at + " to " + series.points.at(-1)!.at + " (UTC)", fontSize: 8, color: "#546478" },
  ] }];
}

export function reportDocument(report: Report): TDocumentDefinitions {
  const title = reportTypes[report.type];
  const content: Content[] = [
    { text: "SmartCast AI", color: teal, bold: true, fontSize: 16 },
    { text: title, bold: true, fontSize: 20, margin: [0, 9, 0, 12] },
    { text: "Patient reference  " + report.patientId + "     Report  " + report.id },
    { text: "Generated  " + report.generatedAt + "     " + report.clinician },
    { text: "Reporting period  " + report.from + " through " + report.through + " (UTC, inclusive)" },
    { text: disclaimer, color: "#546478", margin: [0, 8, 0, 0] },
  ];
  for (const block of report.blocks) {
    content.push({ text: reportSections[block.section].label, fontSize: 14, color: teal, bold: true, margin: [0, 17, 0, 5] });
    if (block.description) content.push(block.description);
    if (!block.tables.length) content.push("No matching records.");
    if (block.series?.length) content.push(...chart(block.series[0]!));
    for (const table of block.tables) {
      if (block.section === "sensors" && table.csv) continue;
      content.push(...tableContent(table));
    }
  }
  return {
    info: { title, author: report.clinician, subject: "SmartCast AI fictional demonstration" },
    pageSize: "A4", pageMargins: [36, 40, 36, 54],
    defaultStyle: { fontSize: 10, color: "#142b3a", lineHeight: 1.15 },
    footer: (page, total) => ({ columns: ["SmartCast AI · Confidential fictional demonstration",
      { text: "Page " + page + " of " + total, alignment: "right" }], margin: [36, 14, 36, 0], fontSize: 9, color: "#546478" }),
    content,
  };
}

export async function reportPdf(report: Report, locale = "en", copy?: Translate) {
  const [{ default: pdf }, { default: fonts }] = await Promise.all([
    import("pdfmake/build/pdfmake.js"), import("pdfmake/build/vfs_fonts.js"),
  ]);
  pdf.addVirtualFileSystem(fonts);
  const needsShaping = locale !== "en" || /[\u0900-\u097f\u0b80-\u0bff\u0c00-\u0c7f\u0d00-\u0d7f]/u.test(JSON.stringify(report.blocks));
  const document = needsShaping && copy
    ? await (await import("./localized-report-pdf.ts")).localizedDocument(report, locale, copy)
    : reportDocument(report);
  return pdf.createPdf(document).getBuffer();
}
