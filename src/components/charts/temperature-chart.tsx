"use client";

import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

export interface TemperaturePoint { time: string; temperatureCelsius: number }

export function TemperatureChart({ points }: { points: TemperaturePoint[] }) {
  return <ResponsiveContainer width="100%" height="100%" minWidth={0}>
    <LineChart data={points} margin={{top: 16, bottom: 4, left: 0, right: 26}} accessibilityLayer>
      <CartesianGrid stroke="var(--border)" vertical={false} />
      <XAxis dataKey="time" tick={{fill: "var(--muted)", fontSize: 13}} tickMargin={8} tickLine={false} />
      <YAxis unit="°C" width={60} tick={{fill: "var(--muted)", fontSize: 13}} axisLine={false}
        tickLine={false} domain={["dataMin - 1", "dataMax + 1"]} />
      <Tooltip contentStyle={{background: "var(--surface)", color: "var(--ink)", borderColor: "var(--border)", borderRadius: 12}} />
      <Line type="linear" dataKey="temperatureCelsius" name="Temperature (°C)" stroke="var(--chart)"
        strokeWidth={3} dot={{r: 4, fill: "var(--surface)"}} isAnimationActive={false} />
    </LineChart>
  </ResponsiveContainer>;
}
