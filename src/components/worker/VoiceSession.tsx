"use client";

import * as React from "react";
import { ArrowLeft, Pencil, Volume2, AlertTriangle, Keyboard } from "lucide-react";
import type { Lang } from "@/lib/domain/types";
import { t } from "@/lib/i18n";
import { cn } from "@/components/ui/cn";
import { IconButton } from "@/components/ui/button";
import { Notice } from "@/components/ui/feedback";
import { SakhiVoice, type SakhiVoiceProps } from "@/components/voice/SakhiVoice";
import { EvidenceTranscript, slotFor, type EvidenceField } from "@/components/voice/EvidenceTranscript";
import { voiceText } from "@/components/voice/voice-states";

export interface SessionIssue {
  /** Field key the issue belongs to (highlights that chip). */
  field?: string;
  severity: "error" | "warning";
  /** Localised message. */
  message: string;
}

export interface VoiceSessionProps {
  lang: Lang;
  /** What is being recorded, e.g. "Daily record" or "Home visit: Meena K." */
  title: string;
  /** Sakhi's current question or prompt, as text. */
  question?: string;
  /** The worker's latest utterance. */
  transcript?: string;
  /** Fields heard so far, with evidence spans. */
  fields: EvidenceField[];
  /** Required fields not yet heard. */
  missing?: { key: string; label: string }[];
  issues?: SessionIssue[];
  /** Field the flow is asking about now. */
  activeKey?: string;
  voice: Omit<SakhiVoiceProps, "lang" | "size">;
  onEditField?: (key: string) => void;
  onRepeat?: () => void;
  onClose?: () => void;
  onTypeInstead?: () => void;
  /** Slot for DisambiguationChooser / ConfirmationCard / PermissionDenied. */
  children?: React.ReactNode;
  className?: string;
}

/**
 * A voice turn made visible: Sakhi's question, the worker's words with the
 * heard parts underlined, and each extracted value as a chip that can be
 * corrected by tap.
 */
export function VoiceSession({
  lang,
  title,
  question,
  transcript,
  fields,
  missing = [],
  issues = [],
  activeKey,
  voice,
  onEditField,
  onRepeat,
  onClose,
  onTypeInstead,
  children,
  className,
}: VoiceSessionProps) {
  const issueFor = (k: string) => issues.find((i) => i.field === k);
  return (
    <div lang={lang} className={cn("flex min-h-dvh flex-col bg-page", className)}>
      <header className="sticky top-0 z-20 border-b border-line bg-surface">
        <div className="mx-auto flex max-w-2xl items-center gap-1 px-1.5 py-1">
          <IconButton label={t(lang, "common.back")} icon={<ArrowLeft aria-hidden />} onClick={onClose} />
          <h1 className="flex-1 truncate text-lg font-semibold">{title}</h1>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-5 px-4 pt-5 pb-[19rem] sm:px-6 sm:pt-8">
        {question && (
          <section aria-live="polite" className="flex items-start gap-3">
            <div className="flex-1">
              <p className="text-sm font-semibold text-neel">Sakhi</p>
              <p className="text-2xl font-semibold leading-snug" style={{ fontStretch: "94%" }}>
                {question}
              </p>
            </div>
            {onRepeat && <IconButton label={t(lang, "voice.repeat")} icon={<Volume2 aria-hidden />} variant="tinted" onClick={onRepeat} />}
          </section>
        )}

        {transcript && (
          <section className="rounded-md bg-surface px-4 py-4 shadow-[var(--shadow-raised)]">
            <EvidenceTranscript transcript={transcript} fields={fields} activeKey={activeKey} hideLegend lang={lang} />
          </section>
        )}

        {(fields.length > 0 || missing.length > 0) && (
          <section aria-label={voiceText(lang, "heard")} className="flex flex-col gap-2">
            <ul className="grid grid-cols-2 gap-2">
              {fields.map((f, i) => (
                <li key={f.key}>
                  <FieldChip
                    field={f}
                    slot={i}
                    active={activeKey === f.key}
                    issue={issueFor(f.key)}
                    lang={lang}
                    onEdit={onEditField ? () => onEditField(f.key) : undefined}
                  />
                </li>
              ))}
              {missing.map((m) => (
                <li key={m.key}>
                  <button
                    type="button"
                    onClick={() => onEditField?.(m.key)}
                    className={cn(
                      "flex h-full min-h-20 w-full flex-col items-start justify-between rounded-sm border-2 border-dashed px-3 py-2 text-left",
                      activeKey === m.key ? "border-neel bg-neel-wash" : "border-line-strong bg-transparent",
                    )}
                  >
                    <span className="text-sm text-ink-soft">{m.label}</span>
                    <span className="text-sm font-semibold text-muted">{activeKey === m.key ? "…" : "—"}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}

        {issues.filter((i) => !i.field || !fields.some((f) => f.key === i.field)).map((i, n) => (
          <Notice key={n} tone={i.severity === "error" ? "danger" : "warning"} title={i.message} />
        ))}

        {children}
      </main>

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

export interface FieldChipProps {
  field: EvidenceField;
  /** Index used for the evidence colour/line style. */
  slot: number;
  active?: boolean;
  issue?: SessionIssue;
  lang: Lang;
  onEdit?: () => void;
}

/** Extracted value, keyed to its transcript underline. Tap to correct. */
export function FieldChip({ field, slot, active, issue, lang, onEdit }: FieldChipProps) {
  const s = slotFor(slot);
  const low = field.confidence !== undefined && field.confidence < 0.7;
  return (
    <button
      type="button"
      onClick={onEdit}
      aria-label={`${field.label}: ${field.value}. ${t(lang, "common.change")}`}
      className={cn(
        "relative flex h-full min-h-20 w-full flex-col items-start justify-between gap-1 overflow-hidden rounded-sm border-2 bg-surface px-3 pt-2 pb-2.5 text-left",
        issue?.severity === "error" ? "border-danger" : active ? "border-neel" : low ? "border-dashed border-warning" : "border-line",
      )}
    >
      <span aria-hidden className="absolute inset-x-0 bottom-0 h-1" style={{ background: s.color }} />
      <span className="flex w-full items-center justify-between gap-2 text-sm text-ink-soft">
        <span className="truncate">{field.label}</span>
        <Pencil aria-hidden className="size-3.5 shrink-0 text-muted" />
      </span>
      <span className={cn("min-w-0 break-words text-ink", /^[\d.,]+$/.test(field.value) ? "num text-3xl leading-none" : "text-lg font-semibold leading-tight")}>{field.value}</span>
      {issue ? (
        <span className={cn("flex items-start gap-1 text-xs font-semibold", issue.severity === "error" ? "text-danger" : "text-warning")}>
          <AlertTriangle aria-hidden className="mt-0.5 size-3.5 shrink-0" />
          {issue.message}
        </span>
      ) : low ? (
        <span className="flex items-center gap-1 text-xs font-semibold text-warning">
          <AlertTriangle aria-hidden className="size-3.5" />
          {voiceText(lang, "check")}
        </span>
      ) : field.manual ? (
        <span className="text-xs text-muted">
          <Keyboard aria-hidden className="mr-1 inline size-3.5" />
          {t(lang, "voice.typeInstead")}
        </span>
      ) : null}
    </button>
  );
}
