"use client";

import * as React from "react";
import { CheckCircle2, ChevronRight, CircleDashed, Languages, MessageSquareQuote, Keyboard } from "lucide-react";
import type { Lang } from "@/lib/domain/types";
import { LANG_LABELS, t } from "@/lib/i18n";
import { cn } from "@/components/ui/cn";
import { Skeleton, ErrorState } from "@/components/ui/feedback";
import { LogoMark } from "@/components/brand/Logo";
import { SakhiVoice, type SakhiVoiceProps } from "@/components/voice/SakhiVoice";
import { fmtDate } from "@/components/labels";
import type { FeedbackView, SyncSummary, TaskView, WorkerIdentity } from "@/components/types";
import { SyncStatusBar } from "./SyncStatusBar";
import { TaskList } from "./TaskList";

export interface WorkerTodaySummary {
  visitsDue: number;
  followUps: number;
  dailyRecordDone: boolean;
  /** Records saved on the phone but not yet synced. */
  pendingSync: number;
}

export type WorkerHomeSection = "visits" | "followups" | "daily" | "sync";

export interface WorkerHomeProps {
  identity: WorkerIdentity;
  summary: WorkerTodaySummary;
  sync: SyncSummary;
  /** Latest supervisor feedback, if any. */
  feedback?: FeedbackView;
  /** Top tasks to preview (first 3 shown). */
  tasks: TaskView[];
  /** ISO yyyy-mm-dd. */
  today: string;
  /** The voice control; WorkerHome docks it at the bottom. `lang` is taken from identity. */
  voice: Omit<SakhiVoiceProps, "lang" | "size">;
  status?: "ready" | "loading" | "error";
  onRetry?: () => void;
  onOpenSection?: (section: WorkerHomeSection) => void;
  onOpenTask?: (id: string) => void;
  onViewAllTasks?: () => void;
  onChangeLanguage?: () => void;
  onSyncNow?: () => void;
  /** Manual fallback ("Type instead"). */
  onTypeInstead?: () => void;
  /** Slot above the header, e.g. <ConnectionBanner/>. */
  banner?: React.ReactNode;
  className?: string;
}

/**
 * The worker's day on one screen: who and where, what's due, whether work is
 * safe, the supervisor's last word — and the voice disc in thumb reach.
 */
export function WorkerHome({
  identity,
  summary,
  sync,
  feedback,
  tasks,
  today,
  voice,
  status = "ready",
  onRetry,
  onOpenSection,
  onOpenTask,
  onViewAllTasks,
  onChangeLanguage,
  onSyncNow,
  onTypeInstead,
  banner,
  className,
}: WorkerHomeProps) {
  const lang = identity.lang;
  const firstName = identity.name.split(/\s+/)[0];

  return (
    <div lang={lang} className={cn("flex min-h-dvh flex-col bg-page", className)}>
      {banner}
      <SyncStatusBar sync={sync} lang={lang} onSyncNow={onSyncNow} className="border-b border-line" />

      <main className="flex flex-1 flex-col gap-6 px-4 pt-5 pb-[19rem]">
        <header className="flex items-start gap-3">
          <LogoMark size={36} className="mt-1 shrink-0" />
          <div className="flex-1 min-w-0">
            <p className="text-sm text-muted truncate">
              {identity.centreName}
              {identity.centreCode && ` (${identity.centreCode})`}
            </p>
            <h1 className="text-2xl font-bold leading-tight" style={{ fontStretch: "92%" }}>
              {t(lang, "home.greeting", { name: firstName })}
            </h1>
            <p className="text-sm text-ink-soft">{fmtDate(lang, today, { weekday: "long", day: "numeric", month: "long" })}</p>
          </div>
          <button
            type="button"
            onClick={onChangeLanguage}
            className="inline-flex h-12 items-center gap-1.5 rounded-full border-2 border-line bg-surface px-3.5 text-sm font-semibold hover:border-line-strong"
          >
            <Languages aria-hidden className="size-4 text-neel" />
            <span lang={lang}>{LANG_LABELS[lang]}</span>
          </button>
        </header>

        <section aria-labelledby="today-h" className="flex flex-col gap-2">
          <h2 id="today-h" className="px-1 text-lg font-semibold">
            {t(lang, "home.title")}
          </h2>
          {status === "loading" ? (
            <div className="rounded-md bg-surface p-4 shadow-[var(--shadow-raised)]">
              <Skeleton lines={4} />
            </div>
          ) : status === "error" ? (
            <div className="rounded-md bg-surface shadow-[var(--shadow-raised)]">
              <ErrorState title={t(lang, "errors.loadFailed")} body={t(lang, "errors.pageErrorBody")} onRetry={onRetry} retryLabel={t(lang, "common.retry")} />
            </div>
          ) : (
            <ul className="divide-y divide-line overflow-hidden rounded-md bg-surface shadow-[var(--shadow-raised)]">
              <SummaryRow n={summary.visitsDue} label={t(lang, "home.visitsDue")} onClick={() => onOpenSection?.("visits")} />
              <SummaryRow n={summary.followUps} label={t(lang, "home.followUps")} onClick={() => onOpenSection?.("followups")} />
              <li>
                <button
                  type="button"
                  onClick={() => onOpenSection?.("daily")}
                  className="flex w-full min-h-16 items-center gap-4 px-4 py-3 text-left hover:bg-surface-sunk"
                >
                  <span className={cn("grid w-12 place-items-center", summary.dailyRecordDone ? "text-success" : "text-pending")}>
                    {summary.dailyRecordDone ? <CheckCircle2 aria-hidden className="size-8" /> : <CircleDashed aria-hidden className="size-8" />}
                  </span>
                  <span className="flex-1 font-semibold">
                    {summary.dailyRecordDone ? t(lang, "home.dailyRecordDone") : t(lang, "home.dailyRecordPending")}
                  </span>
                  <ChevronRight aria-hidden className="size-5 text-muted" />
                </button>
              </li>
              {summary.pendingSync > 0 && (
                <SummaryRow
                  n={summary.pendingSync}
                  label={t(lang, "sync.queued")}
                  tone="pending"
                  onClick={() => onOpenSection?.("sync")}
                />
              )}
            </ul>
          )}
        </section>

        {feedback && (
          <section aria-label={t(lang, "supervisor.feedback")} className="flex gap-3 rounded-md border-l-4 border-neel bg-neel-wash/60 px-4 py-3">
            <MessageSquareQuote aria-hidden className="mt-1 size-5 shrink-0 text-neel" />
            <div className="min-w-0">
              <p className="text-sm text-ink-soft">
                {feedback.from}, {fmtDate(lang, feedback.at)}
              </p>
              <p className="mt-0.5 text-base">{feedback.text}</p>
            </div>
          </section>
        )}

        {status === "ready" && (
          <div className="flex flex-col gap-2">
            <TaskList tasks={tasks.slice(0, 3)} lang={lang} today={today} onOpen={onOpenTask} heading={t(lang, "tasks.title")} />
            {tasks.length > 3 && onViewAllTasks && (
              <button
                type="button"
                onClick={onViewAllTasks}
                className="self-start h-12 px-1 font-semibold text-neel underline decoration-2 underline-offset-4"
              >
                {t(lang, "home.viewAll")} ({tasks.length})
              </button>
            )}
          </div>
        )}
      </main>

      {/* Voice dock: fixed in the thumb zone. */}
      <div className="fixed inset-x-0 bottom-0 z-30 rounded-t-lg bg-surface pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-[var(--shadow-dock)]">
        <SakhiVoice
          {...voice}
          lang={lang}
          size="lg"
          aside={
            onTypeInstead && (
              <button
                type="button"
                onClick={onTypeInstead}
                className="inline-flex h-12 flex-col items-center justify-center gap-0.5 rounded-sm px-2 text-xs font-semibold text-ink-soft hover:bg-neel-wash"
              >
                <Keyboard aria-hidden className="size-5" />
                {t(lang, "voice.typeInstead")}
              </button>
            )
          }
        />
      </div>
    </div>
  );
}

function SummaryRow({ n, label, onClick, tone }: { n: number; label: string; onClick?: () => void; tone?: "pending" }) {
  return (
    <li>
      <button type="button" onClick={onClick} className="flex w-full min-h-16 items-center gap-4 px-4 py-2 text-left hover:bg-surface-sunk">
        <span className={cn("num w-12 text-center text-[2.75rem] leading-none", tone === "pending" ? "text-pending" : n === 0 ? "text-muted" : "text-neel")}>
          {n}
        </span>
        <span className="flex-1 font-semibold">{label}</span>
        <ChevronRight aria-hidden className="size-5 text-muted" />
      </button>
    </li>
  );
}
