"use client";

import * as React from "react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { TrendChartProps } from "./TrendChart";

export const SERIES_COLORS = ["var(--color-chart-1)", "var(--color-chart-2)", "var(--color-chart-3)"] as const;

/** Suffix for the "so far" copy of a series that draws only the last, unfinished day. */
const LIVE = "__today";

export default function TrendChartImpl({ data, series, height = 240, formatX, today }: TrendChartProps) {
  // When the range ends today, the last day is still filling in. Draw every closed day
  // as the solid series and the step into today as a faded dotted segment, so a partial
  // count never reads as a collapse. The values themselves are unchanged.
  const partial = Boolean(today) && data.at(-1)?.date === today;
  const rows = React.useMemo(() => {
    if (!partial) return data;
    const last = data.length - 1;
    return data.map((d, i) => {
      const row: Record<string, number | string | null> = { ...d };
      for (const s of series) {
        if (s.target) continue;
        row[s.key + LIVE] = i >= last - 1 ? (d[s.key] as number) : null;
        if (i === last) row[s.key] = null;
      }
      return row;
    });
  }, [data, series, partial]);
  const tick = (date: string) => (partial && date === today ? "Today" : formatX ? formatX(date) : date);

  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={rows} margin={{ top: 8, right: 12, bottom: 0, left: -12 }}>
        <CartesianGrid vertical={false} stroke="var(--color-chart-grid)" />
        <XAxis
          dataKey="date"
          tickLine={false}
          axisLine={{ stroke: "var(--color-line)" }}
          tick={{ fill: "var(--color-muted)", fontSize: 12 }}
          tickFormatter={tick}
          minTickGap={24}
        />
        <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fill: "var(--color-muted)", fontSize: 12 }} width={44} />
        <Tooltip
          cursor={{ stroke: "var(--color-ink-soft)", strokeWidth: 1, strokeDasharray: "3 3" }}
          content={({ active, payload, label }) => {
            if (!active || !payload?.length) return null;
            const isToday = partial && String(label) === today;
            // On today's point both the solid and the "so far" copies carry values; show each series once.
            const seen = new Set<string>();
            const items = payload.filter((p) => {
              const key = String(p.dataKey).replace(LIVE, "");
              if (p.value == null || seen.has(key)) return false;
              seen.add(key);
              return true;
            });
            return (
              <div className="rounded-sm border border-line bg-surface px-3 py-2 text-sm shadow-[var(--shadow-overlay)]">
                <p className="mb-1 font-semibold">{formatX ? formatX(String(label)) : String(label)}{isToday && ", so far"}</p>
                {items.map((p) => {
                  const key = String(p.dataKey).replace(LIVE, "");
                  const i = series.findIndex((x) => x.key === key);
                  return (
                    <p key={key} className="flex items-center gap-2">
                      <span aria-hidden className="h-0.5 w-3 rounded-full" style={{ background: SERIES_COLORS[i % SERIES_COLORS.length] }} />
                      <span className="text-ink-soft">{series[i]?.label}</span>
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
            type="linear"
            dataKey={s.key}
            stroke={SERIES_COLORS[i % SERIES_COLORS.length]}
            strokeWidth={2}
            strokeDasharray={i === 1 ? "6 3" : undefined}
            dot={data.length <= 31 ? { r: 2.5, strokeWidth: 0, fill: SERIES_COLORS[i % SERIES_COLORS.length] } : false}
            activeDot={{ r: 5, stroke: "var(--color-surface)", strokeWidth: 2 }}
            isAnimationActive={false}
          />
        ))}
        {partial && series.map((s, i) => !s.target && (
          <Line
            key={s.key + LIVE}
            type="linear"
            dataKey={s.key + LIVE}
            stroke={SERIES_COLORS[i % SERIES_COLORS.length]}
            strokeOpacity={0.55}
            strokeWidth={2}
            strokeDasharray="2 3"
            legendType="none"
            dot={(props: { cx?: number; cy?: number; index?: number }) =>
              props.index === data.length - 1 && props.cx != null && props.cy != null
                ? <circle key={`${s.key}-today`} cx={props.cx} cy={props.cy} r={3.5} fill="var(--color-surface)" stroke={SERIES_COLORS[i % SERIES_COLORS.length]} strokeWidth={1.5} />
                : <g key={`${s.key}-${props.index}`} />}
            activeDot={{ r: 5, stroke: "var(--color-surface)", strokeWidth: 2 }}
            isAnimationActive={false}
          />
        ))}
      </LineChart>
    </ResponsiveContainer>
  );
}
