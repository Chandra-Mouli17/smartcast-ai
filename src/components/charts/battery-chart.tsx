"use client";

import { useCopy } from "@/components/ui/language-provider";
import { useId } from "react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { batterySeries } from "@/services/device";

export function BatteryChart({points}: {points: ReturnType<typeof batterySeries>}) {
  const copy = useCopy();
  const gradient = useId();
  return <ResponsiveContainer width="100%" height="100%" minWidth={0}>
    <AreaChart data={points} margin={{top:14,right:26,bottom:6,left:0}} accessibilityLayer>
      <defs>
        <linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--brand)" stopOpacity={0.24} />
          <stop offset="100%" stopColor="var(--brand)" stopOpacity={0.01} />
        </linearGradient>
      </defs>
      <CartesianGrid stroke="var(--border)" strokeDasharray="5 5" vertical={false} />
      <XAxis dataKey="time" tick={{fill:"var(--muted)",fontSize:13}} tickMargin={10} tickLine={false} />
      <YAxis width={52} unit="%" tick={{fill:"var(--muted)",fontSize:13}} axisLine={false}
        tickLine={false} allowDecimals={false} domain={[(min:number) => Math.max(0,min-2),(max:number) => Math.min(100,max+2)]} />
      <Tooltip contentStyle={{background:"var(--surface)",borderColor:"var(--border)",borderRadius:12}} />
      <Area dataKey="charge" type="linear" name={copy("Battery charge")} unit="%" stroke="var(--chart)" strokeWidth={3}
        fill={`url(#${gradient})`} dot={{r:5,fill:"var(--surface)",strokeWidth:3}}
        activeDot={{r:6,fill:"var(--chart)"}} isAnimationActive={false} connectNulls={false} />
    </AreaChart>
  </ResponsiveContainer>;
}
