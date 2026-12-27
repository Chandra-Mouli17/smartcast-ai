import { Text, useDisplayLocale, useCopy } from "@/components/ui/language-provider";
import { CartesianGrid, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis } from "recharts";
import { ChartContainer } from "@/components/charts/chart-container";
import { Card } from "@/components/ui/primitives";
import { painHistory } from "@/services/symptom-diary";
import type { SymptomEntry } from "@/types/symptom-diary";
import { localDateTime } from "../controls";
import "./pain-chart.css";


const ticks = [0, 2, 4, 6, 8, 10];

export function PainChart({ entries, timeWindow, title = "Pain history" }: {
  entries: readonly SymptomEntry[]; timeWindow?: { start: number; end: number }; title?: string;
}) {
  const locale = useDisplayLocale();
  const copy = useCopy();
  const day = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short" });
  const points = painHistory(entries);
  const scores = points.flatMap(point => point.score === null ? [] : [{ ...point, score: point.score }]);
  const first = scores[0]?.time;
  const last = scores.at(-1)?.time;
  if (first === undefined || last === undefined) return <Card className="wallet-section">
    <h2>{copy(title)}</h2><p className="muted"><Text id="symptomDiary.no_pain_scores_recorded_in_this_period" /></p>
  </Card>;
  const pad = (last - first) * 0.03 || 3_600_000;
  const chartTicks = [...new Set(scores.map(point => day.format(point.time)))].map(label =>
    scores.find(point => day.format(point.time) === label)!.time);
  return <section className="diary-chart" aria-label={copy(title)}>
    <ChartContainer title={copy(title)} table={() => <>
      <p className="muted"><Text id="symptomDiary.each_point_is_a_scored_entry_dates_and_times_are_local_entries_without_a_score_appear_only_in_th" /></p>
      <table>
        <caption className="sr-only"><Text id="symptomDiary.patient_reported_pain_scores_in_chronological_order" /></caption>
        <thead><tr><th scope="col"><Text id="symptomDiary.observation" /></th><th scope="col"><Text id="wallet.pain_score" /></th></tr></thead>
        <tbody>{points.map(point => <tr key={point.id}>
          <td><time dateTime={new Date(point.time).toISOString()}>{localDateTime(new Date(point.time).toISOString(), locale)}</time></td>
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
              <p>{localDateTime(new Date(point.time).toISOString(), locale)}</p><strong><Text id="wallet.pain_score" /> {point.score}/10</strong>
            </div> : null;
          }} />
          <Scatter data={scores} fill="var(--chart)" isAnimationActive={false} />
        </ScatterChart>
      </ResponsiveContainer>
    </ChartContainer>
    <p className="muted"><Text id="symptomDiary.patient_reported_scores_on_a_0_10_scale_each_dot_represents_one_scored_observation" /></p>
  </section>;
}
