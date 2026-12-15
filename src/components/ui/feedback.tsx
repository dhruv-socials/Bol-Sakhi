import * as React from "react";
import { AlertTriangle, CheckCircle2, CloudOff, Info, RotateCcw, XCircle, X } from "lucide-react";
import { cn } from "./cn";
import { Button } from "./button";

/* ----------------------------------------------------------------------------
 * Skeleton
 * ------------------------------------------------------------------------- */
export interface SkeletonProps {
  className?: string;
  /** Number of text lines to draw. */
  lines?: number;
}

export function Skeleton({ className, lines }: SkeletonProps) {
  if (lines) {
    return (
      <div className={cn("flex flex-col gap-2", className)} aria-hidden>
        {Array.from({ length: lines }, (_, i) => (
          <div key={i} className="skeleton h-4 rounded-xs" style={{ width: i === lines - 1 ? "60%" : "100%" }} />
        ))}
      </div>
    );
  }
  return <div aria-hidden className={cn("skeleton rounded-sm", className)} />;
}

/**
 * Placeholder in the shape of the list it stands in for (portrait, name, detail
 * line inside a hairline card), so the screen does not jump when rows arrive.
 */
export function ListSkeleton({ rows = 3, className }: { rows?: number; className?: string }) {
  return (
    <div aria-hidden className={cn("card divide-y divide-line overflow-hidden", className)}>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-3 px-4 py-3.5">
          <div className="skeleton size-[43px] shrink-0 rounded-full" />
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <div className="skeleton h-4 rounded-xs" style={{ width: `${[58, 44, 66, 50][i % 4]}%` }} />
            <div className="skeleton h-3 rounded-xs" style={{ width: `${[82, 70, 76, 64][i % 4]}%` }} />
          </div>
        </div>
      ))}
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * EmptyState / ErrorState
 * ------------------------------------------------------------------------- */
export interface EmptyStateProps {
  icon?: React.ReactNode;
  title: React.ReactNode;
  body?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}

/** An empty screen is an invitation to act: say what goes here and how. */
export function EmptyState({ icon, title, body, action, className }: EmptyStateProps) {
  return (
    <div className={cn("flex flex-col items-center text-center gap-2 px-6 py-10", className)}>
      {icon && <div className="mb-2 grid size-16 place-items-center rounded-[20px] bg-neel-wash text-neel [&_svg]:size-7">{icon}</div>}
      <p className="text-lg font-semibold">{title}</p>
      {body && <p className="max-w-sm text-muted">{body}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}

export interface ErrorStateProps {
  title: React.ReactNode;
  body?: React.ReactNode;
  onRetry?: () => void;
  retryLabel?: string;
  /** "offline" swaps icon and tone. */
  kind?: "error" | "offline";
  className?: string;
}

export function ErrorState({ title, body, onRetry, retryLabel = "Try again", kind = "error", className }: ErrorStateProps) {
  const Icon = kind === "offline" ? CloudOff : AlertTriangle;
  return (
    <div role="alert" className={cn("flex flex-col items-center text-center gap-2 px-6 py-10", className)}>
      <div
        className={cn(
          "mb-1 grid size-14 place-items-center rounded-full [&_svg]:size-7",
          kind === "offline" ? "bg-offline-wash text-offline" : "bg-danger-wash text-danger",
        )}
      >
        <Icon aria-hidden />
      </div>
      <p className="text-lg font-semibold">{title}</p>
      {body && <p className="max-w-sm text-muted">{body}</p>}
      {onRetry && (
        <Button className="mt-3" variant="secondary" icon={<RotateCcw aria-hidden className="size-5" />} onClick={onRetry}>
          {retryLabel}
        </Button>
      )}
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * Notice (inline) and Toast
 * ------------------------------------------------------------------------- */
export type NoticeTone = "info" | "success" | "warning" | "danger" | "offline";

const noticeTone: Record<NoticeTone, { cls: string; Icon: typeof Info }> = {
  info: { cls: "bg-info-wash text-info", Icon: Info },
  success: { cls: "bg-success-wash text-success", Icon: CheckCircle2 },
  warning: { cls: "bg-warning-wash text-warning", Icon: AlertTriangle },
  danger: { cls: "bg-danger-wash text-danger", Icon: XCircle },
  offline: { cls: "bg-offline-wash text-offline", Icon: CloudOff },
};

export interface NoticeProps {
  tone: NoticeTone;
  title: React.ReactNode;
  children?: React.ReactNode;
  action?: React.ReactNode;
  onDismiss?: () => void;
  dismissLabel?: string;
  className?: string;
}

/** Inline message in the flow of the page. Danger/warning are announced. */
export function Notice({ tone, title, children, action, onDismiss, dismissLabel = "Dismiss", className }: NoticeProps) {
  const { cls, Icon } = noticeTone[tone];
  return (
    <div
      role={tone === "danger" || tone === "warning" ? "alert" : "status"}
      className={cn("flex items-start gap-3 rounded-[16px] px-4 py-3.5", cls, className)}
    >
      <Icon aria-hidden className="mt-0.5 size-5 shrink-0" />
      <div className="flex-1 min-w-0">
        <p className="font-semibold">{title}</p>
        {children && <div className="text-sm text-ink-soft mt-0.5">{children}</div>}
        {action && <div className="mt-2">{action}</div>}
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label={dismissLabel}
          className="-mr-2 -mt-1.5 grid size-10 place-items-center rounded-full hover:bg-black/5"
        >
          <X aria-hidden className="size-4" />
        </button>
      )}
    </div>
  );
}

export interface ToastProps {
  tone?: NoticeTone;
  message: React.ReactNode;
  action?: { label: string; onClick: () => void };
  className?: string;
}

/**
 * Transient confirmation ("Saved"). Render inside a polite live region; the
 * caller owns timing. Dark ink plate so it reads over any surface.
 */
export function Toast({ tone = "success", message, action, className }: ToastProps) {
  const { Icon } = noticeTone[tone];
  return (
    <div
      role="status"
      className={cn(
        "flex items-center gap-3 rounded-md bg-ink px-4 py-3 text-white shadow-[var(--shadow-overlay)] animate-[sheet-up_240ms_var(--ease-out)]",
        className,
      )}
    >
      <Icon aria-hidden className={cn("size-5 shrink-0", tone === "success" ? "text-[#7be0a8]" : "text-haldi")} />
      <span className="flex-1">{message}</span>
      {action && (
        <button type="button" onClick={action.onClick} className="min-h-10 px-2 font-semibold text-haldi underline underline-offset-4">
          {action.label}
        </button>
      )}
    </div>
  );
}
