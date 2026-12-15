import * as React from "react";
import { ChevronRight, FileText, Home, MessageSquareQuote, NotebookPen } from "lucide-react";
import type { Lang } from "@/lib/domain/types";
import { t } from "@/lib/i18n";
import { cn } from "@/components/ui/cn";
import { Badge, StatusPill } from "@/components/ui/status";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/feedback";
import { fmtDate, reviewLabel, reviewStatus, syncLabel } from "@/components/labels";
import type { RecordView } from "@/components/types";

export interface RecordHistoryProps {
  lang: Lang;
  records: RecordView[];
  onOpen?: (id: string) => void;
  onRetrySync?: (id: string) => void;
  status?: "ready" | "loading" | "error";
  onRetry?: () => void;
  className?: string;
}

/**
 * Everything the worker saved: where it is (on phone / synced), whether it was
 * corrected (version), what the supervisor said.
 */
export function RecordHistory({ lang, records, onOpen, onRetrySync, status = "ready", onRetry, className }: RecordHistoryProps) {
  return (
    <section lang={lang} className={cn("overflow-hidden rounded-md bg-surface shadow-[var(--shadow-raised)]", className)}>
      {status === "loading" ? (
        <div className="flex flex-col gap-5 p-4">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} lines={3} />
          ))}
        </div>
      ) : status === "error" ? (
        <ErrorState title={t(lang, "errors.loadFailed")} onRetry={onRetry} retryLabel={t(lang, "common.retry")} />
      ) : records.length === 0 ? (
        <EmptyState icon={<FileText aria-hidden />} title={t(lang, "records.empty")} body={t(lang, "records.emptyBody")} />
      ) : (
        <ul className="divide-y divide-line">
          {records.map((r) => {
            const s = syncLabel(lang, r.sync);
            const Icon = r.kind === "daily_record" ? NotebookPen : Home;
            return (
              <li key={r.id} className="flex flex-col">
                <button type="button" onClick={() => onOpen?.(r.id)} className="group flex w-full items-start gap-3 px-4 py-3.5 text-left hover:bg-surface-sunk active:bg-surface-sunk">
                  <span className="mt-0.5 grid size-10 shrink-0 place-items-center rounded-sm bg-surface-sunk text-ink-soft">
                    <Icon aria-hidden className="size-5" />
                  </span>
                  <span className="flex flex-1 min-w-0 flex-col gap-1">
                    <span className="flex flex-wrap items-baseline gap-x-2">
                      <span className="font-semibold">{r.title}</span>
                      <span className="text-sm text-muted">{fmtDate(lang, r.date)}</span>
                      {r.version > 1 && (
                        <Badge tone="info">
                          {t(lang, "records.corrected")}, {t(lang, "records.version", { number: r.version })}
                        </Badge>
                      )}
                    </span>
                    <span className="text-sm text-ink-soft">{r.summary}</span>
                    <span className="mt-0.5 flex flex-wrap gap-1.5">
                      <StatusPill size="sm" tone={s.tone} busy={s.busy}>
                        {s.label}
                      </StatusPill>
                      {r.sync === "synced" && (
                        <StatusPill size="sm" tone={reviewStatus[r.review].tone}>
                          {reviewLabel(lang, r.review)}
                        </StatusPill>
                      )}
                    </span>
                  </span>
                  <ChevronRight aria-hidden className="mt-2.5 size-5 shrink-0 text-muted group-hover:text-neel" />
                </button>
                {r.sync === "failed" && onRetrySync && (
                  <button
                    type="button"
                    onClick={() => onRetrySync(r.id)}
                    className="mx-4 mb-3 -mt-1 h-11 self-start rounded-full px-3 text-sm font-semibold text-danger underline underline-offset-4 hover:bg-danger-wash"
                  >
                    {t(lang, "sync.retrySync")}
                  </button>
                )}
                {r.feedback && (
                  <div className="mx-4 mb-3 flex gap-2 rounded-sm border-l-4 border-neel bg-neel-wash/60 px-3 py-2 text-sm">
                    <MessageSquareQuote aria-hidden className="mt-0.5 size-4 shrink-0 text-neel" />
                    <p>
                      <span className="font-semibold">{r.feedback.from}: </span>
                      {r.feedback.text}
                    </p>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
