import * as React from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Circle,
  CircleDashed,
  CloudOff,
  Info,
  Loader2,
  RefreshCw,
  XCircle,
} from "lucide-react";
import { cn } from "./cn";

export type Tone = "neutral" | "accent" | "success" | "warning" | "danger" | "info" | "offline" | "pending";

const toneClass: Record<Tone, string> = {
  neutral: "bg-surface-sunk text-ink-soft border-line",
  accent: "bg-neel-wash text-neel border-neel/20",
  success: "bg-success-wash text-success border-success/20",
  warning: "bg-warning-wash text-warning border-warning/25",
  danger: "bg-danger-wash text-danger border-danger/20",
  info: "bg-info-wash text-info border-info/20",
  offline: "bg-offline-wash text-offline border-offline/20",
  pending: "bg-pending-wash text-pending border-pending/25",
};

const toneIcon: Record<Tone, React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>> = {
  neutral: Circle,
  accent: Circle,
  success: CheckCircle2,
  warning: AlertTriangle,
  danger: XCircle,
  info: Info,
  offline: CloudOff,
  pending: CircleDashed,
};

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  tone?: Tone;
}

/** Small text tag (counts, version numbers). */
export function Badge({ tone = "neutral", className, ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-xs border px-1.5 py-px text-xs font-semibold leading-5 whitespace-nowrap",
        toneClass[tone],
        className,
      )}
      {...props}
    />
  );
}

export interface StatusPillProps {
  tone: Tone;
  /** Visible label; status is never colour-only. */
  children: React.ReactNode;
  /** Override the default tone icon. */
  icon?: React.ReactNode;
  /** Spinning sync icon. */
  busy?: boolean;
  size?: "sm" | "md";
  className?: string;
}

/** Status = icon + text + tone. */
export function StatusPill({ tone, children, icon, busy, size = "md", className }: StatusPillProps) {
  const Icon = toneIcon[tone];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border font-semibold whitespace-nowrap",
        size === "sm" ? "px-2 py-0.5 text-xs" : "px-2.5 py-1 text-sm",
        toneClass[tone],
        className,
      )}
    >
      {busy ? (
        <RefreshCw aria-hidden className="size-3.5 animate-spin" />
      ) : (
        (icon ?? <Icon aria-hidden className="size-3.5" />)
      )}
      {children}
    </span>
  );
}

export { Loader2 as Spinner };
