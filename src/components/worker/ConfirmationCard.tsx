"use client";

import * as React from "react";
import { Check, CheckCircle2, CloudOff, Pencil } from "lucide-react";
import type { Lang } from "@/lib/domain/types";
import { t } from "@/lib/i18n";
import { cn } from "@/components/ui/cn";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/feedback";

/** Hand-drawn objects for the daily-record counts (register, meal bowl, ration packet). */
const OBJECT_ART: Record<string, string> = {
  attendance: "/art/obj-attendance.webp",
  hotMeals: "/art/obj-meal.webp",
  thrDistributed: "/art/obj-ration.webp",
};

export interface ReadbackItem {
  key: string;
  label: string;
  /** Formatted value. Numbers render in large condensed numerals. */
  value: string;
  /** Unit shown small after the value, for example "kg". */
  unit?: string;
  /** Text values (names, dates) render at body size instead of numerals. */
  kind?: "number" | "text";
}

export interface ConfirmationCardProps {
  lang: Lang;
  /** For example "Daily record, 13 Dec". */
  title: string;
  items: ReadbackItem[];
  /** Observations / notes summary, plain text. */
  notes?: string[];
  /** idle: waiting for the worker. Never auto-confirms. */
  state?: "idle" | "saving" | "saved" | "saved_offline" | "error";
  errorMessage?: string;
  onConfirm: () => void;
  /** Change a specific item (tap on row) or the whole draft (button). */
  onChange: (key?: string) => void;
  className?: string;
}

/** REVIEW: native speaker. */
const checkTitle: Record<Lang, string> = {
  en: "Check before saving",
  hi: "सेव करने से पहले जाँच लें",
  ta: "சேமிக்கும் முன் சரிபாருங்கள்",
  te: "సేవ్ చేసే ముందు సరిచూడండి",
};

/**
 * Read-back of what will be saved, in numerals big enough to check at arm's
 * length. Saving only happens on an explicit Confirm.
 */
export function ConfirmationCard({ lang, title, items, notes, state = "idle", errorMessage, onConfirm, onChange, className }: ConfirmationCardProps) {
  const done = state === "saved" || state === "saved_offline";
  return (
    <section
      aria-labelledby="confirm-h"
      className={cn(
        "overflow-hidden rounded-lg border-2 bg-surface shadow-[var(--shadow-raised)]",
        done ? "border-success" : "border-neel",
        className,
      )}
    >
      <header className={cn("px-4 pt-4 pb-2", done ? "bg-success-wash" : "bg-neel-wash")}>
        <p className={cn("text-sm font-semibold", done ? "text-success" : "text-neel")}>
          {done ? (
            <span className="inline-flex items-center gap-2">
              {state === "saved_offline" ? <CloudOff aria-hidden className="size-4" /> : <CheckCircle2 aria-hidden className="size-4" />}
              {state === "saved_offline" ? t(lang, "records.savedOffline") : t(lang, "common.saved")}
            </span>
          ) : (
            checkTitle[lang]
          )}
        </p>
        <h2 id="confirm-h" className="text-xl font-semibold">
          {title}
        </h2>
      </header>

      <dl className="divide-y divide-line">
        {items.map((it) => (
          <div key={it.key}>
            <button
              type="button"
              disabled={done || state === "saving"}
              onClick={() => onChange(it.key)}
              className="group flex w-full min-h-16 items-center gap-3 px-4 py-2 text-left enabled:hover:bg-surface-sunk"
            >
              {OBJECT_ART[it.key] && (
                // eslint-disable-next-line @next/next/no-img-element -- tiny local illustration
                <img src={OBJECT_ART[it.key]} alt="" aria-hidden width={48} height={36} className="h-9 w-12 shrink-0 object-contain" />
              )}
              <dt className="flex-1 text-base font-semibold text-ink">{it.label}</dt>
              <dd className="flex items-baseline gap-1">
                {it.kind === "text" ? (
                  <span className="text-xl font-semibold">{it.value}</span>
                ) : (
                  <span className="num text-num text-ink">{it.value}</span>
                )}
                {it.unit && <span className="text-base text-ink-soft">{it.unit}</span>}
              </dd>
              {!done && <Pencil aria-hidden className="size-4 text-haldi-strong" />}
            </button>
          </div>
        ))}
      </dl>

      {notes && notes.length > 0 && (
        <div className="border-t border-line px-4 py-3">
          <p className="text-sm text-ink-soft">{t(lang, "records.observations")}</p>
          <p className="font-semibold">{notes.join(", ")}</p>
        </div>
      )}

      {state === "error" && (
        <div className="px-4 pb-2">
          <Notice tone="danger" title={errorMessage ?? t(lang, "errors.saveFailed")} />
        </div>
      )}

      {!done && (
        <div className="grid grid-cols-2 gap-2 border-t border-line p-3">
          <Button variant="secondary" size="xl" icon={<Pencil aria-hidden className="size-5" />} onClick={() => onChange()} disabled={state === "saving"}>
            {t(lang, "common.change")}
          </Button>
          <Button size="xl" icon={<Check aria-hidden className="size-6" />} onClick={onConfirm} loading={state === "saving"}>
            {state === "saving" ? t(lang, "common.saving") : state === "error" ? t(lang, "common.retry") : t(lang, "common.confirm")}
          </Button>
        </div>
      )}
    </section>
  );
}
