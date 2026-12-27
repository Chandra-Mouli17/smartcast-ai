import { reportPlot } from "./report-pdf.ts";
import type { Content, TDocumentDefinitions } from "pdfmake/interfaces";
import { reportCell, reportLabel, type Translate } from "../lib/report-language.ts";
import { disclaimer, reportSections, reportTypes, type Report } from "../types/clinical-reports.ts";

// Browser text shaping handles Indic conjuncts and marks. PDFMake embeds the shaped
// lines as images and paginates them without having to re-shape the glyph runs.
const family = '"Inter Variable", "Noto Sans Malayalam", "Noto Sans Tamil", "Noto Sans Devanagari", "Noto Sans Telugu", sans-serif';
const scale = 3;
const width = 520;
const teal = "#087a71";

async function lineRenderer(locale: string) {
  const font = { ml: "Malayalam", ta: "Tamil", hi: "Devanagari", te: "Telugu" }[locale];
  if (font) {
    const sample = { ml: "മലയാളം", ta: "தமிழ்", hi: "हिन्दी", te: "తెలుగు" }[locale]!;
    for (const weight of [400, 600]) {
      const faces = await document.fonts.load(weight + ' 12px "Noto Sans ' + font + '"', sample);
      if (!faces.length) throw new Error("Font unavailable");
    }
  }
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas unavailable");
  const graphemes = new Intl.Segmenter(locale, {granularity: "grapheme"});
  return (text: string, size = 11, color = "#142b3a", bold = false): Content[] => {
    const font = (bold ? 600 : 400) + " " + size * scale + "px " + family;
    const lineHeight = Math.ceil(size * 1.7);
    canvas.width = width * scale;
    canvas.height = lineHeight * scale;
    context.font = font;
    context.fillStyle = color;
    const lines: Content[] = [];
    let line = "";
    const flush = () => {
      context.clearRect(0, 0, canvas.width, canvas.height);
      context.fillText(line, 3, size * scale * 1.18);
      lines.push({ image: canvas.toDataURL("image/png"), width, height: lineHeight });
      line = "";
    };
    const fits = (value: string) => context.measureText(value).width <= canvas.width - 10;
    for (const part of text.split(/(\n|[^\S\n]+)/u)) {
      if (part === "\n") {
        flush();
        continue;
      }
      if (!fits(line + part)) {
        if (line) flush();
        if (!fits(part)) {
          for (const {segment} of graphemes.segment(part)) {
            if (!fits(line + segment)) flush();
            line += segment;
          }
          continue;
        }
      }
      line += part;
    }
    if (line) flush();
    return lines;
  };
}

export async function localizedDocument(report: Report, locale: string, copy: Translate): Promise<TDocumentDefinitions> {
  const render = await lineRenderer(locale);
  const title = copy(reportTypes[report.type]);
  const content: Content[] = [
    { text: "SmartCast AI", bold: true, fontSize: 16, color: teal },
    ...render(title, 17, teal, true),
    ...render(copy("Patient reference") + "  " + report.patientId + "   ·   " + copy("Report") + "  " + report.id),
    ...render(copy("Generated {time}", { time: report.generatedAt }) + "  ·  " + report.clinician),
    ...render(copy("Reporting period") + "  " + copy("{start} through {end} (UTC)", { start: report.from, end: report.through })),
    ...render(copy(disclaimer), 10, "#546478"),
  ];
  for (const block of report.blocks) {
    content.push({ stack: render(copy(reportSections[block.section].label), 14, teal, true), margin: [0, 10, 0, 4] });
    if (block.description) content.push(...render(copy(block.description)));
    if (!block.tables.length) content.push(...render(copy("No matching records.")));
    const series = block.series?.[0];
    const plot = series && reportPlot(series);
    if (series && plot) {
      content.push({ unbreakable: true, margin: [0, 8, 0, 4], stack: [
        ...render(reportLabel(series.label, copy) + " · " + plot.low + " – " + plot.high, 11, teal, true),
        { canvas: plot.canvas },
        ...render(series.points[0]!.at + " – " + series.points.at(-1)!.at + " (UTC)", 9, "#546478"),
      ] });
    }
    for (const table of block.tables) {
      if (block.section === "sensors" && table.csv) continue;
      const heading = block.section === "notes" ? table.title : reportLabel(table.title, copy);
      content.push({ stack: render(heading, 12, teal, true), margin: [0, 6, 0, 2] });
      if (!table.rows.length) content.push(...render(copy("No matching records.")));
      for (const row of table.rows) {
        const values = row.map((_, index) => reportCell(block.section, table, row, index, copy));
        if (table.columns[0] === "Field" || table.columns[0] === "Clinical note") {
          content.push(...render(values.join("  ·  ")));
        } else if (block.section === "sensors" || block.section === "patient" || block.section === "symptoms") {
          const fields = values.map((value, index) => reportLabel(table.columns[index]!, copy) + "  " + value);
          content.push(...render(fields.join("    ·    ")));
        } else {
          for (const [index, value] of values.entries()) {
            content.push(...render(reportLabel(table.columns[index]!, copy) + "  ·  " + value));
          }
          content.push({ text: " ", fontSize: 6 });
        }
      }
    }
  }
  return {
    info: { title, author: report.clinician, subject: "SmartCast AI" },
    pageSize: "A4", pageMargins: [36, 40, 36, 54], content,
    footer: (page, total) => ({ stack: render("SmartCast AI  ·  " + copy("Confidential fictional demonstration") +
      "  ·  " + copy("Page {page} of {total}", { page, total }), 9, "#546478"), margin: [36, 12, 36, 0] }),
  };
}
