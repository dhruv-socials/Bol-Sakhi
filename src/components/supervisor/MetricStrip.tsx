import * as React from "react";
import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import { cn } from "@/components/ui/cn";
import { Skeleton } from "@/components/ui/feedback";

export interface Metric {
  key: string;
  label: string;
  /** Formatted headline value. */
  value: string;
  /** For example "of 42 due". */
  context?: string;
  /** Change from the previous period, already formatted ("+12%"). */
  delta?: { text: string; direction: "up" | "down" | "flat"; /** Is this direction good? */ good?: boolean };
  /** Marks metrics that need attention (adds an icon and text, so colour is not the only cue). */
  attention?: string;
  onClick?: () => void;
}

export interface MetricStripProps {
  metrics: Metric[];
  loading?: boolean;
  className?: string;
}

/**
 * A row of headline numbers divided by hairlines, not boxed into cards.
 * Wraps to 2 columns on phones.
 */
export function MetricStrip({ metrics, loading, className }: MetricStripProps) {
  return (
    <dl
      className={cn(
        "grid grid-cols-2 overflow-hidden rounded-md border border-line bg-surface md:grid-flow-col md:auto-cols-fr md:grid-cols-none",
        "[&>div]:border-line [&>div]:border-b md:[&>div]:border-b-0 md:[&>div+div]:border-l [&>div:nth-child(odd)]:border-r md:[&>div:nth-child(odd)]:border-r-0",
        className,
      )}
    >
      {metrics.map((m) => {
        const D = m.delta?.direction === "up" ? ArrowUpRight : m.delta?.direction === "down" ? ArrowDownRight : Minus;
        const body = (
          <>
            <dt className="text-sm text-ink-soft">{m.label}</dt>
            <dd className="mt-1 flex flex-col">
              {loading ? (
                <Skeleton className="h-10 w-20" />
              ) : (
                <span className="flex items-baseline gap-2">
                  <span className="num text-2xl leading-none text-ink">{m.value}</span>
                  {m.context && <span className="text-sm text-muted">{m.context}</span>}
                </span>
              )}
              {m.delta && !loading && (
                <span
                  className={cn(
                    "mt-2 inline-flex items-center gap-0.5 text-sm font-semibold",
                    m.delta.good === undefined ? "text-ink-soft" : m.delta.good ? "text-success" : "text-danger",
                  )}
                >
                  <D aria-hidden className="size-4" />
                  {m.delta.text}
                </span>
              )}
              {m.attention && !loading && (
                <span className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-warning">
                  <span aria-hidden className="size-2 rounded-full bg-warning" />
                  {m.attention}
                </span>
              )}
            </dd>
          </>
        );
        return (
          <div key={m.key} className="min-w-0">
            {m.onClick ? (
              <button type="button" onClick={m.onClick} className="block h-full w-full px-4 py-4 text-left hover:bg-surface-sunk">
                {body}
              </button>
            ) : (
              <div className="px-4 py-4">{body}</div>
            )}
          </div>
        );
      })}
    </dl>
  );
}
