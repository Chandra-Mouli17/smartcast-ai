"use client";

import { useCopy, Text, Label, useDisplayLocale } from "@/components/ui/language-provider";
import { useState } from "react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Button } from "@/components/ui/primitives";
import { channelLabels, type AnalyticsResult } from "@/services/doctor-analytics";
import { ClinicalTime } from "./patient-display";




const seriesStyles = [
  { color: "var(--chart)", dash: "none" },
  { color: "var(--chart-alt)", dash: "8 4" },
  { color: "var(--warning)", dash: "2 4" },
] as const;

export function reading(value: number | null, digits: number) {
  return value === null ? "Unavailable" : String(Number(value.toFixed(digits)));
}

export function AnalyticsChart({ result }: { result: AnalyticsResult }) {
  const copy = useCopy();
  const locale = useDisplayLocale();
  const chartTime = new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit" });
  const chartDate = new Intl.DateTimeFormat(locale, { month: "short", day: "numeric" });
  const tooltipTime = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "medium" });
  if (!result.series.some(({ stats }) => stats.valid)) return <p><Text id="analyticsUI.no_valid_readings_to_plot_in_this_range" /></p>;
  const data = result.rows.map(row => ({ time: row.time, values: row.cells.map(cell => cell.value) }));
  const tick = result.end - result.start >= 24 * 60 * 60 * 1000 ? chartDate : chartTime;
  return <>
    <ul className="analytics-legend" aria-label={copy("Chart series")}>
      {result.series.map(({ channel }, index) => <li key={channel}>
        <svg width="26" height="8" aria-hidden="true">
          <line x1="0" x2="26" y1="4" y2="4" stroke={seriesStyles[index]?.color} strokeWidth="3" strokeDasharray={seriesStyles[index]?.dash} />
        </svg><Label source={channelLabels[channel]} />
      </li>)}
    </ul>
    <div className="analytics-chart">
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <LineChart data={data} accessibilityLayer margin={{ top: 12, bottom: 3, left: 4, right: 18 }}>
          <CartesianGrid stroke="var(--border)" strokeDasharray="4 5" vertical={false} />
          <XAxis dataKey="time" type="number" scale="time" domain={[result.start, result.end]}
            tickFormatter={time => tick.format(time)} tick={{ fill: "var(--muted)", fontSize: 12 }}
            tickLine={false} minTickGap={30} tickMargin={8} />
          <YAxis width={52} domain={["auto", "auto"]} tick={{ fill: "var(--muted)", fontSize: 12 }}
            tickFormatter={value => reading(Number(value), result.digits)} tickLine={false} axisLine={false} />
          <Tooltip labelFormatter={time => tooltipTime.format(Number(time))}
            formatter={(value, name) => [`${reading(Number(value), result.digits)} ${result.unit}`, name]}
            contentStyle={{ background: "var(--surface)", borderColor: "var(--border)", borderRadius: 12 }}
            itemStyle={{ color: "var(--ink)" }} />
          {result.series.map(({ channel, stats }, index) => <Line key={channel} dataKey={`values[${index}]`}
            name={copy(channelLabels[channel])} type="linear" connectNulls={false} isAnimationActive={false}
            dot={stats.valid === 1} stroke={(seriesStyles[index] ?? seriesStyles[0]).color}
            strokeDasharray={(seriesStyles[index] ?? seriesStyles[0]).dash} strokeWidth={2.5} />)}
        </LineChart>
      </ResponsiveContainer>
    </div>
  </>;
}

const pageSize = 12;

export function RawReadings({ result }: { result: AnalyticsResult }) {
  const copy = useCopy();
  const [page, setPage] = useState(0);
  const start = page * pageSize;
  const count = result.rows.length;
  return <>
    <div className="analytics-table table-wrap" role="region" aria-label={copy("Raw sensor readings")} tabIndex={0}>
      <table>
        <caption><Label source={result.label} /> · {result.unit} · <Text id="statusUI.simulated_data_local_time" /></caption>
        <thead><tr><th scope="col"><Text id="reportPrint.timestamp" /></th>
          {result.series.map(({ channel }) => <th key={channel} scope="col"><Label source={channelLabels[channel]} /> ({result.unit})</th>)}
        </tr></thead>
        <tbody>{result.rows.slice(start, start + pageSize).map(row => <tr key={row.at}>
          <th scope="row"><ClinicalTime precise value={row.at} /></th>
          {row.cells.map((cell, index) => <td key={result.series[index]?.channel}>
            {cell.state === "valid" ? reading(cell.value, result.digits) : copy("Unavailable")}
            <span className="analytics-cell-state muted">{cell.state}</span>
          </td>)}
        </tr>)}</tbody>
      </table>
    </div>
    <div className="analytics-actions">
      <Button variant="outline" disabled={!page} onClick={() => setPage(page - 1)}><Text id="analyticsUI.previous_rows" /></Button>
      <Button variant="outline" disabled={start + pageSize >= count} onClick={() => setPage(page + 1)}><Text id="analyticsUI.next_rows" /></Button>
      <span role="status">{copy("Rows {start}–{end} of {total}", { start: start + 1, end: Math.min(start + pageSize, count), total: count })}</span>
    </div>
  </>;
}
