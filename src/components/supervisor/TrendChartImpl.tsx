"use client";

import * as React from "react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { TrendChartProps } from "./TrendChart";

export const SERIES_COLORS = ["var(--color-chart-1)", "var(--color-chart-2)", "var(--color-chart-3)"] as const;

export default function TrendChartImpl({ data, series, height = 240, formatX }: TrendChartProps) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: -12 }}>
        <CartesianGrid vertical={false} stroke="var(--color-chart-grid)" />
        <XAxis
          dataKey="date"
          tickLine={false}
          axisLine={{ stroke: "var(--color-line)" }}
          tick={{ fill: "var(--color-muted)", fontSize: 12 }}
          tickFormatter={formatX}
          minTickGap={24}
        />
        <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fill: "var(--color-muted)", fontSize: 12 }} width={44} />
        <Tooltip
          cursor={{ stroke: "var(--color-ink-soft)", strokeWidth: 1, strokeDasharray: "3 3" }}
          content={({ active, payload, label }) => {
            if (!active || !payload?.length) return null;
            return (
              <div className="rounded-sm border border-line bg-surface px-3 py-2 text-sm shadow-[var(--shadow-overlay)]">
                <p className="mb-1 font-semibold">{formatX ? formatX(String(label)) : String(label)}</p>
                {payload.map((p) => {
                  const s = series.find((x) => x.key === p.dataKey);
                  return (
                    <p key={String(p.dataKey)} className="flex items-center gap-2">
                      <span aria-hidden className="h-0.5 w-3 rounded-full" style={{ background: p.color }} />
                      <span className="text-ink-soft">{s?.label}</span>
                      <span className="num ml-auto pl-3 text-base">{String(p.value ?? "")}</span>
                    </p>
                  );
                })}
              </div>
            );
          }}
        />
        {series.map((s, i) => (
          <Line
            key={s.key}
            type="monotone"
            dataKey={s.key}
            stroke={SERIES_COLORS[i % SERIES_COLORS.length]}
            strokeWidth={2}
            strokeDasharray={i === 1 ? "6 3" : undefined}
            dot={false}
            activeDot={{ r: 5, stroke: "var(--color-surface)", strokeWidth: 2 }}
            isAnimationActive={false}
          />
        ))}
      </LineChart>
    </ResponsiveContainer>
  );
}
