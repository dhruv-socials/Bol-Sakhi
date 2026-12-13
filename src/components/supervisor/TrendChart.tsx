"use client";

import * as React from "react";
import { cn } from "@/components/ui/cn";
import { Skeleton, EmptyState, ErrorState } from "@/components/ui/feedback";
import { LineChart as LineIcon } from "lucide-react";

const Impl = React.lazy(() => import("./TrendChartImpl"));

const COLORS = ["var(--color-chart-1)", "var(--color-chart-2)", "var(--color-chart-3)"];

export interface TrendSeries {
  key: string;
  label: string;
}

export type TrendPoint = { date: string } & Record<string, number | string>;

export interface TrendChartProps {
  title: string;
  /** Ordered oldest → newest. `date` is the x value (ISO date). */
  data: TrendPoint[];
  /** Up to 3 series; colours follow this order and never change with filters. */
  series: TrendSeries[];
  /**
   * Plain-language summary for screen readers and skimmers, e.g.
   * "Visits completed rose from 18 to 31 over 4 weeks." Shown under the title.
   */
  summary: string;
  height?: number;
  formatX?: (date: string) => string;
  status?: "ready" | "loading" | "error" | "empty";
  onRetry?: () => void;
  /** Label for the data-table disclosure. */
  tableLabel?: string;
  className?: string;
}

/**
 * Line chart (Recharts, lazy-loaded) with a written summary and a table view,
 * so the trend is never chart-only.
 */
export function TrendChart(props: TrendChartProps) {
  const { title, data, series, summary, height = 240, formatX, status = "ready", onRetry, tableLabel = "Show as table", className } = props;
  const last = data[data.length - 1];
  return (
    <section className={cn("rounded-md border border-line bg-surface p-4", className)} aria-label={title}>
      <header className="mb-3 flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
        <div className="min-w-0">
          <h3 className="text-base font-semibold">{title}</h3>
          <p className="text-sm text-ink-soft">{summary}</p>
        </div>
        {series.length > 1 && (
          <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm" aria-label="Legend">
            {series.map((s, i) => (
              <li key={s.key} className="inline-flex items-center gap-1.5">
                <svg aria-hidden width="18" height="6">
                  <line x1="1" y1="3" x2="17" y2="3" stroke={COLORS[i]} strokeWidth="2.5" strokeDasharray={i === 1 ? "5 2.5" : undefined} strokeLinecap="round" />
                </svg>
                <span className="text-ink-soft">{s.label}</span>
                {last && <span className="num text-base">{String(last[s.key] ?? "")}</span>}
              </li>
            ))}
          </ul>
        )}
      </header>
      <div aria-hidden style={{ height }}>
        {status === "loading" ? (
          <Skeleton className="h-full w-full" />
        ) : status === "error" ? (
          <ErrorState title="Could not load this chart" onRetry={onRetry} className="py-4" />
        ) : status === "empty" || data.length === 0 ? (
          <EmptyState icon={<LineIcon aria-hidden />} title="No data for these dates" body="Try a wider date range." className="py-4" />
        ) : (
          <React.Suspense fallback={<Skeleton className="h-full w-full" />}>
            <Impl {...props} height={height} />
          </React.Suspense>
        )}
      </div>
      {status === "ready" && data.length > 0 && (
        <details className="mt-2 text-sm">
          <summary className="inline-flex min-h-10 cursor-pointer items-center font-semibold text-neel">{tableLabel}</summary>
          <div className="mt-2 max-h-64 overflow-auto rounded-sm border border-line">
            <table className="w-full text-sm">
              <caption className="sr-only">{title}</caption>
              <thead className="bg-surface-sunk text-left">
                <tr>
                  <th scope="col" className="px-3 py-1.5">Date</th>
                  {series.map((s) => (
                    <th key={s.key} scope="col" className="px-3 py-1.5 text-right">
                      {s.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.map((d) => (
                  <tr key={d.date} className="border-t border-line">
                    <td className="px-3 py-1.5">{formatX ? formatX(d.date) : d.date}</td>
                    {series.map((s) => (
                      <td key={s.key} className="px-3 py-1.5 text-right tabular-nums">
                        {String(d[s.key] ?? "")}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}
    </section>
  );
}
