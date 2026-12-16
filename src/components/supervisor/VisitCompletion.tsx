import * as React from "react";
import { cn } from "@/components/ui/cn";

export interface VisitCompletionRow {
  key: string;
  name: string;
  /** Centre code or name, shown as quiet meta. */
  meta?: string;
  visits: number;
}

export interface VisitCompletionProps {
  completed: number;
  /** Home visits and follow-ups still open across the selected centres. */
  open: number;
  rows: VisitCompletionRow[];
  className?: string;
}

/**
 * The secondary block next to the main chart: the range total, what is still open,
 * and a ranked list with thin bars per worker. Smaller than the chart and different
 * in kind, so the dashboard has one lead chart.
 */
export function VisitCompletion({ completed, open, rows, className }: VisitCompletionProps) {
  const ranked = [...rows].sort((a, b) => b.visits - a.visits || a.name.localeCompare(b.name));
  const max = Math.max(1, ...ranked.map((r) => r.visits));
  return (
    <section aria-labelledby="visit-completion-h" className={cn("flex min-w-0 flex-col gap-4 self-start rounded-md border border-line bg-surface p-5", className)}>
      <header>
        <h3 id="visit-completion-h" className="text-base font-semibold">Visit completion</h3>
        <p className="text-sm text-ink-soft">Home visits recorded in this range</p>
      </header>
      <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="num text-2xl leading-none">{completed}</span>
        <span className="text-sm text-ink-soft">completed · {open} still open</span>
      </p>
      {ranked.length > 0 && (
        <div className="grid gap-2">
          <p className="text-xs text-muted">By worker</p>
          <ul className="grid gap-3">
            {ranked.map((r) => (
              <li key={r.key} className="grid gap-1">
                <span className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="min-w-0 break-words">
                    {r.name}
                    {r.meta && <span className="text-muted"> · {r.meta}</span>}
                  </span>
                  <span className="num shrink-0 tabular-nums">{r.visits}</span>
                </span>
                <span aria-hidden className="block h-1 overflow-hidden rounded-full bg-surface-sunk">
                  <span className="block h-full rounded-full bg-chart-1" style={{ width: `${(r.visits / max) * 100}%` }} />
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
