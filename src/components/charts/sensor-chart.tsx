"use client";

import { useDisplayLocale } from "@/components/ui/language-provider";
import { memo, useId } from "react";
import { Area, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { TrendPoint } from "@/lib/trends";
import type { Range } from "@/services/telemetry-stream";





export const SensorChart = memo(function SensorChart({points,range,unit,name}: {
  points:TrendPoint[]; range:Range; unit:string; name:string;
}) {
  const locale = useDisplayLocale();
  const clock = new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit" });
  const day = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short" });
  const full = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "medium" });
  const id = useId();
  const tick = range === "7 days" ? day : clock;
  const ticks = range === "7 days" ? points.filter((point,i) =>
    !i || day.format(point.time) !== day.format(points[i-1]!.time)).map(point=>point.time) : undefined;
  return <ResponsiveContainer width="100%" height="100%" minWidth={0}>
    <ComposedChart data={points} margin={{top:12,bottom:6,left:0,right:23}} accessibilityLayer>
      <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="var(--brand)" stopOpacity={0.22} />
        <stop offset="100%" stopColor="var(--brand)" stopOpacity={0.015} />
      </linearGradient></defs>
      <CartesianGrid stroke="var(--border)" strokeDasharray="4 5" vertical={false} />
      <XAxis dataKey="time" type="number" scale="time" domain={["dataMin","dataMax"]}
        {...(ticks && {ticks})} tickFormatter={time=>tick.format(time)} tick={{fill:"var(--muted)",fontSize:12}}
        tickLine={false} minTickGap={24} tickMargin={10} />
      <YAxis width={48} domain={["auto","auto"]} tick={{fill:"var(--muted)",fontSize:12}}
        tickLine={false} axisLine={false} />
      <Tooltip labelFormatter={time=>full.format(Number(time))} contentStyle={{
        background:"var(--surface)",borderColor:"var(--border)",borderRadius:12,fontSize:14,
      }} />
      <Area dataKey="value" type="linear" stroke="none" fill={`url(#${id})`}
        connectNulls={false} tooltipType="none" isAnimationActive={false} activeDot={false} />
      <Line type="linear" dataKey="value" name={name} unit={" "+unit} stroke="var(--chart)" strokeWidth={2.5}
        connectNulls={false} dot={false} activeDot={{r:5,fill:"var(--chart)"}} isAnimationActive={false} />
    </ComposedChart>
  </ResponsiveContainer>;
});
