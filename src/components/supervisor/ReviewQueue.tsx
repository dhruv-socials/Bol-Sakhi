"use client";

import * as React from "react";
import { ClipboardCheck, Flag, Home, NotebookPen } from "lucide-react";
import type { Lang } from "@/lib/domain/types";
import { t } from "@/lib/i18n";
import { cn } from "@/components/ui/cn";
import { Badge, StatusPill } from "@/components/ui/status";
import { Segmented } from "@/components/ui/segmented";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/feedback";
import { fmtDate, reviewLabel, reviewStatus } from "@/components/labels";
import type { ReviewStatus } from "@/components/types";

export interface ReviewItem {
  id: string;
  kind: "daily_record" | "home_visit";
  title: string;
  workerName: string;
  centreName: string;
  /** ISO date of the record. */
  date: string;
  version: number;
  review: ReviewStatus;
  /** Short non-diagnostic labels, for example "Weight down 0.4 kg". */
  concerns: string[];
}

export type ReviewFilter = "all" | "concerns" | "corrected";

export interface ReviewQueueProps {
  lang: Lang;
  items: ReviewItem[];
  selectedId?: string;
  onSelect: (id: string) => void;
  filter: ReviewFilter;
  onFilterChange: (f: ReviewFilter) => void;
  status?: "ready" | "loading" | "error";
  onRetry?: () => void;
  className?: string;
}

/** Records waiting for a supervisor. Records with concerns sort first. */
export function ReviewQueue({ lang, items, selectedId, onSelect, filter, onFilterChange, status = "ready", onRetry, className }: ReviewQueueProps) {
  const counts = {
    all: items.length,
    concerns: items.filter((i) => i.concerns.length).length,
    corrected: items.filter((i) => i.version > 1).length,
  };
  const shown = items
    .filter((i) => (filter === "concerns" ? i.concerns.length > 0 : filter === "corrected" ? i.version > 1 : true))
    .sort((a, b) => b.concerns.length - a.concerns.length || b.date.localeCompare(a.date));

  return (
    <section className={cn("flex flex-col gap-3", className)} aria-label={t(lang, "supervisor.reviewQueue")}>
      <Segmented
        label="Filter review queue"
        size="md"
        value={filter}
        onChange={onFilterChange}
        options={[
          { value: "all", label: t(lang, "common.all"), count: counts.all },
          { value: "concerns", label: "Needs review", count: counts.concerns },
          { value: "corrected", label: t(lang, "records.corrected"), count: counts.corrected },
        ]}
        className="w-full"
      />
      <div className="overflow-hidden rounded-md border border-line bg-surface">
        {status === "loading" ? (
          <div className="flex flex-col gap-5 p-4">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} lines={2} />
            ))}
          </div>
        ) : status === "error" ? (
          <ErrorState title={t(lang, "errors.loadFailed")} onRetry={onRetry} retryLabel={t(lang, "common.retry")} />
        ) : shown.length === 0 ? (
          <EmptyState icon={<ClipboardCheck aria-hidden />} title={t(lang, "supervisor.queueEmpty")} body={t(lang, "supervisor.queueEmptyBody")} />
        ) : (
          <ul className="divide-y divide-line">
            {shown.map((i) => {
              const sel = i.id === selectedId;
              const Icon = i.kind === "daily_record" ? NotebookPen : Home;
              return (
                <li key={i.id}>
                  <button
                    type="button"
                    aria-current={sel ? "true" : undefined}
                    onClick={() => onSelect(i.id)}
                    className={cn(
                      "relative flex w-full items-start gap-3 px-4 py-3 text-left",
                      sel ? "bg-neel-wash" : "hover:bg-surface-sunk",
                    )}
                  >
                    {sel && <span aria-hidden className="absolute inset-y-0 left-0 w-1 bg-neel" />}
                    <Icon aria-hidden className="mt-0.5 size-5 shrink-0 text-ink-soft" />
                    <span className="flex flex-1 min-w-0 flex-col gap-0.5">
                      <span className="flex items-baseline gap-2">
                        <span className="min-w-0 break-words font-semibold">{i.title}</span>
                        <span className="ml-auto shrink-0 text-xs text-muted">{fmtDate(lang, i.date)}</span>
                      </span>
                      <span className="break-words text-sm text-ink-soft">
                        {i.workerName}, {i.centreName}
                      </span>
                      <span className="mt-1 flex flex-wrap gap-2">
                        {i.concerns.map((c) => (
                          <span key={c} className="inline-flex items-center gap-1 rounded-xs bg-warning-wash px-1.5 py-px text-xs font-semibold text-warning">
                            <Flag aria-hidden className="size-3" />
                            {c}
                          </span>
                        ))}
                        {i.version > 1 && <Badge tone="info">v{i.version}</Badge>}
                        {i.review !== "pending" && (
                          <StatusPill size="sm" tone={reviewStatus[i.review].tone}>
                            {reviewLabel(lang, i.review)}
                          </StatusPill>
                        )}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
