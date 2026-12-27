import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { reportSections, reportTypes } from "@/types/clinical-reports";
import type { Report, ReportSeries, ReportTable } from "@/types/clinical-reports";

function Series({ series }: { series: ReportSeries }) {
  const data = series.points.map(point => ({ time: Date.parse(point.at), value: point.value }));
  if (!data.some(point => point.value !== null)) return <p>{series.label} · No valid readings.</p>;
  return <figure>
    <figcaption>{series.label} · UTC</figcaption>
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
          <Line dataKey="value" name={series.label} stroke="var(--action)" strokeWidth={2}
            connectNulls={false} dot={data.length < 20} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  </figure>;
}

function Table({ table }: { table: ReportTable }) {
  return <div>
    <h5>{table.title}</h5>
    {!table.rows.length ? <p className="muted">No matching records.</p> :
      <div className="table-wrap" role="region" aria-label={table.title} tabIndex={0}>
        <table aria-label={table.title}>
          <thead><tr>{table.columns.map(column => <th key={column} scope="col">{column}</th>)}</tr></thead>
          <tbody>{table.rows.map((row, index) => <tr key={index}>{row.map((value, cell) =>
            <td key={cell}>{value === null || value === "" ? "Not recorded" : value}</td>)}</tr>)}</tbody>
        </table>
      </div>}
  </div>;
}

export function ReportPreview({ report }: { report: Report }) {
  return <article className="review-card report-preview">
    <header>
      <h4>{reportTypes[report.type]}</h4>
      <p>{report.patientId} · {report.id}</p>
      <p>Generated {report.generatedAt} · {report.clinician}</p>
      <p>{report.from} through {report.through} (UTC)</p>
    </header>
    {report.blocks.map(block => <section key={block.section} className="review-card">
      <h4>{reportSections[block.section].label}</h4>
      {block.description && <p>{block.description}</p>}
      {!block.tables.length && <p>No matching records.</p>}
      {block.series?.length ? <details open={block.section === "symptoms"}>
        <summary>Time series · {block.series.length} channels</summary>
        {block.series.map(series => <Series key={series.label} series={series} />)}
      </details> : null}
      {block.tables.map(table => block.section === "sensors" && table.csv ?
        <details key={table.title}><summary>View {table.title}</summary><Table table={table} /></details> :
        <Table key={table.title} table={table} />)}
    </section>)}
  </article>;
}
