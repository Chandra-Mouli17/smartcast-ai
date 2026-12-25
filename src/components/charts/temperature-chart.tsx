"use client";

import { CartesianGrid, Line, LineChart, Tooltip, XAxis, YAxis } from "recharts";

export interface TemperaturePoint { time: string; temperatureCelsius: number }

export function TemperatureChart({ points }: { points: TemperaturePoint[] }) {
  return <div className="overflow-x-auto">
    <LineChart width={560} height={230} data={points} accessibilityLayer>
      <CartesianGrid strokeDasharray="3 3" />
      <XAxis dataKey="time" />
      <YAxis unit=" °C" width={65} />
      <Tooltip />
      <Line type="linear" dataKey="temperatureCelsius" name="Temperature (°C)" stroke="#075985" isAnimationActive={false} />
    </LineChart>
    <p className="text-sm">Synthetic BME280 temperature trend; UTC sample times. Values are also listed in the table below.</p>
  </div>;
}
