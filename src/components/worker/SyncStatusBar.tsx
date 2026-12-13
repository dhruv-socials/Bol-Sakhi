"use client";

import * as React from "react";
import { CheckCircle2, CloudOff, CircleDashed, RefreshCw, AlertTriangle, Wifi } from "lucide-react";
import type { Lang } from "@/lib/domain/types";
import { t } from "@/lib/i18n";
import { cn } from "@/components/ui/cn";
import { fmtTime } from "@/components/labels";
import type { SyncSummary } from "@/components/types";

export interface SyncStatusBarProps {
  sync: SyncSummary;
  lang: Lang;
  onSyncNow?: () => void;
  /** Compact single line for the top of worker screens. */
  className?: string;
}

/**
 * One line that always answers "is my work safe?". Offline is calm, not an
 * error: the worker can keep working.
 */
export function SyncStatusBar({ sync, lang, onSyncNow, className }: SyncStatusBarProps) {
  const { online, pending, failed, syncing, lastSyncAt } = sync;
  let tone: "ok" | "pending" | "offline" | "failed" | "busy";
  let Icon = CheckCircle2;
  let text: string;
  if (failed > 0) {
    tone = "failed";
    Icon = AlertTriangle;
    text = t(lang, "sync.syncFailed");
  } else if (syncing) {
    tone = "busy";
    Icon = RefreshCw;
    text = t(lang, "sync.syncing");
  } else if (!online) {
    tone = "offline";
    Icon = CloudOff;
    text = pending > 0 ? `${t(lang, "sync.offline")}, ${t(lang, "sync.pending", { count: pending })}` : t(lang, "sync.offline");
  } else if (pending > 0) {
    tone = "pending";
    Icon = CircleDashed;
    text = t(lang, "sync.pending", { count: pending });
  } else {
    tone = "ok";
    Icon = CheckCircle2;
    text = lastSyncAt ? t(lang, "sync.lastSynced", { time: fmtTime(lang, lastSyncAt) }) : t(lang, "sync.synced");
  }
  const showAction = onSyncNow && online && !syncing && (pending > 0 || failed > 0);
  return (
    <div
      role="status"
      className={cn(
        "flex min-h-12 items-center gap-2.5 px-4 text-sm font-semibold",
        tone === "ok" && "bg-surface text-success",
        tone === "pending" && "bg-pending-wash text-pending",
        tone === "offline" && "bg-offline-wash text-offline",
        tone === "failed" && "bg-danger-wash text-danger",
        tone === "busy" && "bg-info-wash text-info",
        className,
      )}
    >
      <Icon aria-hidden className={cn("size-4 shrink-0", tone === "busy" && "animate-spin")} />
      <span className="flex-1 min-w-0 truncate">{text}</span>
      {showAction && (
        <button
          type="button"
          onClick={onSyncNow}
          className="-mr-2 inline-flex h-11 items-center gap-1.5 rounded-full px-3 underline decoration-2 underline-offset-4 hover:bg-black/5"
        >
          {failed > 0 ? t(lang, "sync.retrySync") : t(lang, "sync.syncNow")}
        </button>
      )}
    </div>
  );
}

export interface ConnectionBannerProps {
  /** "offline" while disconnected; "back_online" briefly after reconnecting. */
  status: "offline" | "back_online";
  lang: Lang;
  onDismiss?: () => void;
  className?: string;
}

/** Full-width explanation shown once when the connection changes. */
export function ConnectionBanner({ status, lang, onDismiss, className }: ConnectionBannerProps) {
  const off = status === "offline";
  return (
    <div
      role="status"
      className={cn(
        "flex items-start gap-3 px-4 py-3",
        off ? "bg-ink text-white" : "bg-success-wash text-success",
        className,
      )}
    >
      {off ? <CloudOff aria-hidden className="mt-0.5 size-5 shrink-0 text-haldi" /> : <Wifi aria-hidden className="mt-0.5 size-5 shrink-0" />}
      <div className="flex-1">
        <p className="font-semibold">{off ? t(lang, "sync.offline") : t(lang, "sync.backOnline")}</p>
        {off && <p className="text-sm text-white/80">{t(lang, "sync.offlineBody")}</p>}
      </div>
      {onDismiss && (
        <button type="button" onClick={onDismiss} className="-my-1 -mr-2 h-11 rounded-full px-3 text-sm font-semibold underline underline-offset-4">
          {t(lang, "common.close")}
        </button>
      )}
    </div>
  );
}
