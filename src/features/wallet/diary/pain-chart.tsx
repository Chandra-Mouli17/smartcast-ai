import { CartesianGrid, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis } from "recharts";
import { ChartContainer } from "@/components/charts/chart-container";
import { Card } from "@/components/ui/primitives";
import { painHistory } from "@/services/symptom-diary";
import type { SymptomEntry } from "@/types/symptom-diary";
import { localDateTime } from "../controls";
import "./pain-chart.css";

const day = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" });
const ticks = [0, 2, 4, 6, 8, 10];

export function PainChart({ entries, timeWindow, title = "Pain history" }: {
  entries: readonly SymptomEntry[]; timeWindow?: { start: number; end: number }; title?: string;
}) {
  const points = painHistory(entries);
  const scores = points.flatMap(point => point.score === null ? [] : [{ ...point, score: point.score }]);
  const first = scores[0]?.time;
  const last = scores.at(-1)?.time;
  if (first === undefined || last === undefined) return <Card className="wallet-section">
    <h2>{title}</h2><p className="muted">No pain scores recorded in this period.</p>
  </Card>;
  const pad = (last - first) * 0.03 || 3_600_000;
  const chartTicks = [...new Set(scores.map(point => day.format(point.time)))].map(label =>
    scores.find(point => day.format(point.time) === label)!.time);
  return <section className="diary-chart" aria-label={title}>
    <ChartContainer title={title} table={() => <>
      <p className="muted">Each point is a scored entry. Dates and times are local. Entries without a score appear only in this table.</p>
      <table>
        <caption className="sr-only">Patient-reported pain scores in chronological order</caption>
        <thead><tr><th scope="col">Observation</th><th scope="col">Pain score</th></tr></thead>
        <tbody>{points.map(point => <tr key={point.id}>
          <td><time dateTime={new Date(point.time).toISOString()}>{localDateTime(new Date(point.time).toISOString())}</time></td>
          <td>{point.score === null ? "Not recorded" : `${point.score}/10`}</td>
        </tr>)}</tbody>
      </table>
    </>}>
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <ScatterChart margin={{ top: 12, right: 19, bottom: 8, left: 0 }} accessibilityLayer>
          <CartesianGrid stroke="var(--border)" strokeDasharray="4 5" vertical={false} />
          <XAxis dataKey="time" name="Observation" type="number" domain={timeWindow ? [timeWindow.start, timeWindow.end] : [first - pad, last + pad]} scale="time"
            ticks={chartTicks} tickFormatter={value => day.format(value)} tick={{ fill: "var(--muted)", fontSize: 12 }}
            tickLine={false} minTickGap={10} tickMargin={8} />
          <YAxis dataKey="score" name="Pain score" type="number" domain={[0, 10]} ticks={ticks} width={28}
            tick={{ fill: "var(--muted)", fontSize: 12 }} tickLine={false} axisLine={false} />
          <Tooltip content={({ active, payload }) => {
            const point = payload?.[0]?.payload as (typeof scores)[number] | undefined;
            return active && point ? <div className="diary-tooltip">
              <p>{localDateTime(new Date(point.time).toISOString())}</p><strong>Pain score {point.score}/10</strong>
            </div> : null;
          }} />
          <Scatter data={scores} fill="var(--chart)" isAnimationActive={false} />
        </ScatterChart>
      </ResponsiveContainer>
    </ChartContainer>
    <p className="muted">Patient-reported scores on a 0–10 scale. Each dot represents one scored observation.</p>
  </section>;
}
