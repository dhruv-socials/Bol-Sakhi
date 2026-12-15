import * as React from "react";
import { CalendarClock, ChevronRight, ClipboardList, Home, RotateCcw, Search, FileQuestion, NotebookPen } from "lucide-react";
import type { Lang } from "@/lib/domain/types";
import { t } from "@/lib/i18n";
import { cn } from "@/components/ui/cn";
import { Portrait } from "@/components/brand/Portrait";
import { StatusPill } from "@/components/ui/status";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/feedback";
import { fmtDate, priority, taskStatus, taskTypeKey } from "@/components/labels";
import type { TaskType, TaskView } from "@/components/types";

const typeIcon: Record<TaskType, React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>> = {
  home_visit: Home,
  follow_up: RotateCcw,
  verification: Search,
  record_clarification: FileQuestion,
  daily_record: NotebookPen,
};

export interface TaskCardProps {
  task: TaskView;
  lang: Lang;
  /** ISO date for "today", injected for determinism. */
  today: string;
  onOpen?: (id: string) => void;
}

/** One task row: what, who, when, how urgent. Whole row is the tap target. */
export function TaskCard({ task, lang, today, onOpen }: TaskCardProps) {
  const Icon = typeIcon[task.type];
  const overdue = task.dueDate && task.dueDate < today && task.status !== "completed" && task.status !== "reviewed";
  const due = task.dueDate
    ? overdue
      ? t(lang, "tasks.overdue")
      : task.dueDate === today
        ? t(lang, "tasks.dueToday")
        : t(lang, "tasks.dueOn", { date: fmtDate(lang, task.dueDate) })
    : undefined;
  const p = priority[task.priority];
  const s = taskStatus[task.status];
  const done = task.status === "completed" || task.status === "reviewed" || task.status === "cancelled";
  return (
    <button
      type="button"
      onClick={() => onOpen?.(task.id)}
      className={cn(
        "group flex w-full items-start gap-3 px-4 py-3.5 text-left min-h-16 hover:bg-surface-sunk",
      )}
    >
      {/* Done rows dim only the picture: dimming the text dropped it below 4.5:1. The status pill says "done". */}
      {task.beneficiaryName ? (
        <Portrait category={task.beneficiaryCategory} name={task.beneficiaryName} size={43} className={cn("mt-0.5", done && "opacity-50 grayscale")} />
      ) : (
        <span className={cn("mt-0.5 grid size-[43px] shrink-0 place-items-center rounded-full border border-line bg-surface-sunk text-neel", done && "opacity-50")}>
          <Icon aria-hidden className="size-5" />
        </span>
      )}
      <span className="flex flex-1 min-w-0 flex-col gap-1">
        <span className="font-semibold leading-snug">
          {task.beneficiaryName ?? t(lang, taskTypeKey[task.type])}
        </span>
        <span className="text-sm text-ink-soft">
          {t(lang, taskTypeKey[task.type])}
          {task.beneficiaryDisplayId && <span className="text-muted"> <span className="whitespace-nowrap">({task.beneficiaryDisplayId})</span></span>}
        </span>
        {task.instructions && <span className="text-sm text-ink-soft line-clamp-2">{task.instructions}</span>}
        <span className="mt-1 flex flex-wrap items-center gap-1.5">
          {due && (
            <span className={cn("inline-flex items-start gap-1.5 text-sm font-semibold", overdue ? "text-danger" : "text-ink-soft")}>
              <span aria-hidden className="flex h-[1lh] shrink-0 items-center"><CalendarClock className="size-4" /></span>
              {due}
            </span>
          )}
          {task.priority !== "routine" && !done && (
            <StatusPill size="sm" tone={p.tone}>
              {t(lang, p.key)}
            </StatusPill>
          )}
          {task.status !== "assigned" && (
            <StatusPill size="sm" tone={s.tone}>
              {t(lang, s.key)}
            </StatusPill>
          )}
        </span>
      </span>
      <ChevronRight aria-hidden className="mt-2.5 size-5 shrink-0 text-muted group-hover:text-neel" />
    </button>
  );
}

export interface TaskListProps {
  tasks: TaskView[];
  lang: Lang;
  today: string;
  onOpen?: (id: string) => void;
  status?: "ready" | "loading" | "error";
  onRetry?: () => void;
  /** Section heading; omitted when the page already has one. */
  heading?: React.ReactNode;
  className?: string;
}

/** Grouped list: overdue and urgent first, done last. */
export function TaskList({ tasks, lang, today, onOpen, status = "ready", onRetry, heading, className }: TaskListProps) {
  const sorted = React.useMemo(() => {
    const rank = (x: TaskView) => {
      const done = x.status === "completed" || x.status === "reviewed" || x.status === "cancelled";
      if (done) return 9;
      if (x.dueDate && x.dueDate < today) return 0;
      return x.priority === "urgent" ? 1 : x.priority === "soon" ? 2 : 3;
    };
    return [...tasks].sort((a, b) => rank(a) - rank(b) || (a.dueDate ?? "").localeCompare(b.dueDate ?? ""));
  }, [tasks, today]);

  return (
    <section className={cn("flex flex-col gap-2", className)} aria-busy={status === "loading" || undefined}>
      {heading && <h2 className="px-1 text-lg font-semibold">{heading}</h2>}
      <div className="overflow-hidden rounded-[18px] border border-line bg-surface">
        {status === "loading" ? (
          <div className="flex flex-col gap-4 p-4">
            {[0, 1, 2].map((i) => (
              <div key={i} className="flex gap-3">
                <Skeleton className="size-[43px] shrink-0 rounded-full" />
                <Skeleton className="flex-1" lines={2} />
              </div>
            ))}
          </div>
        ) : status === "error" ? (
          <ErrorState title={t(lang, "errors.loadFailed")} body={t(lang, "errors.pageErrorBody")} onRetry={onRetry} retryLabel={t(lang, "common.retry")} />
        ) : sorted.length === 0 ? (
          <EmptyState icon={<ClipboardList aria-hidden />} title={t(lang, "tasks.empty")} body={t(lang, "tasks.emptyBody")} />
        ) : (
          <ul className="divide-y divide-line">
            {sorted.map((task) => (
              <li key={task.id}>
                <TaskCard task={task} lang={lang} today={today} onOpen={onOpen} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
