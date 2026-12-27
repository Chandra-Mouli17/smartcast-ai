import { Text, useCopy } from "@/components/ui/language-provider";
import { reportCell, reportLabel } from "@/lib/report-language";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { reportSections, reportTypes } from "@/types/clinical-reports";
import type { Report, ReportSeries, ReportTable, Section } from "@/types/clinical-reports";

function Series({ series }: { series: ReportSeries }) {
  const copy = useCopy();
  const label = reportLabel(series.label, copy);
  const data = series.points.map(point => ({ time: Date.parse(point.at), value: point.value }));
  if (!data.some(point => point.value !== null)) return <p>{label} · <Text id="reports.no_valid_readings" /></p>;
  return <figure>
    <figcaption>{label} · UTC</figcaption>
    <div className="report-chart">
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <LineChart data={data} margin={{ right: 20, top: 10 }}>
          <CartesianGrid stroke="var(--border)" vertical={false} />
          <XAxis dataKey="time" type="number" domain={["dataMin", "dataMax"]} minTickGap={35}
            tickFormatter={value => new Date(value).toISOString().slice(5, 16).replace("T", " ")}
            tick={{ fontSize: 11, fill: "var(--muted)" }} />
          <YAxis width={55} tick={{ fontSize: 11, fill: "var(--muted)" }} />
          <Tooltip labelFormatter={value => new Date(Number(value)).toISOString()}
            contentStyle={{ background: "var(--surface)", color: "var(--ink)" }} />
          <Line dataKey="value" name={label} stroke="var(--action)" strokeWidth={2}
            connectNulls={false} dot={data.length < 20} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  </figure>;
}

function Table({ table, section }: { table: ReportTable; section: Section }) {
  const copy = useCopy();
  return <div>
    <h5>{section === "notes" ? table.title : reportLabel(table.title, copy)}</h5>
    {!table.rows.length ? <p className="muted"><Text id="common.no_matching_records" /></p> :
      <div className="table-wrap" role="region" aria-label={section === "notes" ? table.title : reportLabel(table.title, copy)} tabIndex={0}>
        <table aria-label={section === "notes" ? table.title : reportLabel(table.title, copy)}>
          <thead><tr>{table.columns.map(column => <th key={column} scope="col">{reportLabel(column, copy)}</th>)}</tr></thead>
          <tbody>{table.rows.map((row, index) => <tr key={index}>{row.map((_, cell) =>
            <td key={cell}>{reportCell(section, table, row, cell, copy)}</td>)}</tr>)}</tbody>
        </table>
      </div>}
  </div>;
}

export function ReportPreview({ report }: { report: Report }) {
  const copy = useCopy();
  return <article className="review-card report-preview">
    <header>
      <h4>{copy(reportTypes[report.type])}</h4>
      <p>{report.patientId} · {report.id}</p>
      <p>{copy("Generated {time}", {time:report.generatedAt})} · {report.clinician}</p>
      <p>{copy("{start} through {end} (UTC)",{start:report.from,end:report.through})}</p>
    </header>
    {report.blocks.map(block => <section key={block.section} className="review-card">
      <h4>{copy(reportSections[block.section].label)}</h4>
      {block.description && <p>{copy(block.description)}</p>}
      {!block.tables.length && <p><Text id="common.no_matching_records" /></p>}
      {block.series?.length ? <details open={block.section === "symptoms"}>
        <summary>{copy("Time series · {count} channels", {count:block.series.length})}</summary>
        {block.series.map(series => <Series key={series.label} series={series} />)}
      </details> : null}
      {block.tables.map(table => block.section === "sensors" && table.csv ?
        <details key={table.title}><summary>{copy("View {title}",{title:reportLabel(table.title, copy)})}</summary><Table section={block.section} table={table} /></details> :
        <Table key={table.title} section={block.section} table={table} />)}
    </section>)}
  </article>;
}
