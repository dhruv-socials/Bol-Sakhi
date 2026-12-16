"use client";

import * as React from "react";
import { CheckCircle2, Flag, History, ListPlus, MessageSquareQuote, HelpCircle, Send, Info } from "lucide-react";
import type { Lang } from "@/lib/domain/types";
import { t } from "@/lib/i18n";
import { cn } from "@/components/ui/cn";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/field";
import { Badge, StatusPill } from "@/components/ui/status";
import { Notice, Skeleton, ErrorState } from "@/components/ui/feedback";
import { EvidenceTranscript, type EvidenceField } from "@/components/voice/EvidenceTranscript";
import { fmtDate, reviewLabel, reviewStatus } from "@/components/labels";
import type { FeedbackView, ReviewStatus } from "@/components/types";

export interface RecordConcern {
  id: string;
  /** Plain description, for example "Weight 0.4 kg lower than last visit". */
  label: string;
  /** Where it came from: "Worker reported" / "Automatic check". */
  source: string;
  status: "open" | "reviewed" | "closed";
}

export interface RecordVersion {
  version: number;
  at: string;
  by: string;
  reason?: string;
  /** Field-level changes from the previous version. */
  changes: { label: string; from: string; to: string }[];
}

export interface RecordDetailProps {
  lang: Lang;
  title: string;
  subtitle: string;
  date: string;
  review: ReviewStatus;
  /** What was saved, formatted. */
  values: { label: string; value: string }[];
  /** Worker's original words; omitted for manual entries. */
  transcript?: string;
  /** Evidence spans for the transcript. */
  fields?: EvidenceField[];
  /** Observations as reported (plain words). */
  observations?: string[];
  concerns?: RecordConcern[];
  /** Newest first. */
  versions?: RecordVersion[];
  feedback?: FeedbackView[];
  status?: "ready" | "loading" | "error";
  onRetry?: () => void;
  onMarkReviewed?: () => void;
  onRequestClarification?: (text: string) => void;
  onSendFeedback?: (text: string) => void;
  onAssignFollowUp?: () => void;
  onCloseConcern?: (id: string) => void;
  /** Busy flag for the composer actions. */
  sending?: boolean;
  sendError?: string;
  className?: string;
}

/**
 * Everything a supervisor needs to trust or question a record: the worker's
 * own words with evidence, what was saved, flagged observations framed as
 * "needs review" (never diagnoses), version changes, and a reply box.
 */
export function RecordDetail(p: RecordDetailProps) {
  const { lang } = p;
  const [text, setText] = React.useState("");
  if (p.status === "loading")
    return (
      <div className={cn("flex flex-col gap-4 rounded-md border border-line bg-surface p-5", p.className)}>
        <Skeleton className="h-7 w-1/2" />
        <Skeleton lines={4} />
        <Skeleton className="h-24" />
      </div>
    );
  if (p.status === "error")
    return (
      <div className={cn("rounded-md border border-line bg-surface", p.className)}>
        <ErrorState title={t(lang, "errors.loadFailed")} onRetry={p.onRetry} />
      </div>
    );
  const openConcerns = (p.concerns ?? []).filter((c) => c.status === "open");
  return (
    <article className={cn("flex flex-col overflow-hidden rounded-md border border-line bg-surface", p.className)}>
      <header className="flex flex-wrap items-start gap-3 border-b border-line px-5 py-4">
        <div className="min-w-0 flex-1">
          <h2 className="text-xl font-semibold leading-tight">{p.title}</h2>
          <p className="text-sm text-ink-soft">
            {p.subtitle}, {fmtDate(lang, p.date, { day: "numeric", month: "short", year: "numeric" })}
          </p>
        </div>
        <StatusPill tone={reviewStatus[p.review].tone}>{reviewLabel(lang, p.review)}</StatusPill>
      </header>

      <div className="grid gap-6 px-5 py-5 xl:grid-cols-[1.2fr_1fr]">
        <div className="flex flex-col gap-6">
          {openConcerns.length > 0 && (
            <section aria-labelledby="concerns-h" className="rounded-md border-2 border-warning/40 bg-warning-wash/60 px-4 py-3">
              <h3 id="concerns-h" className="flex items-center gap-2 font-semibold text-warning">
                <Flag aria-hidden className="size-4" />
                {t(lang, "supervisor.needsReview")}
              </h3>
              <ul className="mt-2 flex flex-col gap-2">
                {openConcerns.map((c) => (
                  <li key={c.id} className="flex items-start gap-3">
                    <div className="flex-1">
                      <p className="font-semibold">{c.label}</p>
                      <p className="text-xs text-ink-soft">{c.source}</p>
                    </div>
                    {p.onCloseConcern && (
                      <Button size="sm" variant="ghost" onClick={() => p.onCloseConcern?.(c.id)}>
                        {t(lang, "supervisor.closeConcern")}
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
              <p className="mt-2 flex items-start gap-2 text-xs text-ink-soft">
                <Info aria-hidden className="mt-0.5 size-3.5 shrink-0" />
                Operational flags from the worker&apos;s report and simple checks. They are not medical findings.
              </p>
            </section>
          )}

          <section aria-labelledby="saved-h">
            <h3 id="saved-h" className="mb-2 text-sm font-semibold text-ink-soft">
              Saved values
            </h3>
            <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-sm border border-line bg-line sm:grid-cols-3">
              {p.values.map((v) => (
                <div key={v.label} className="bg-surface px-3 py-2.5">
                  <dt className="text-xs text-muted">{v.label}</dt>
                  <dd className="num text-2xl">{v.value}</dd>
                </div>
              ))}
            </dl>
            {p.observations && p.observations.length > 0 && (
              <p className="mt-2 text-sm">
                <span className="text-ink-soft">{t(lang, "records.observations")}: </span>
                <span className="font-semibold">{p.observations.join(", ")}</span>
              </p>
            )}
          </section>

          {p.transcript && (
            <section aria-labelledby="evidence-h">
              <h3 id="evidence-h" className="mb-2 text-sm font-semibold text-ink-soft">
                What the worker said
              </h3>
              <div className="rounded-sm bg-surface-sunk px-4 py-3">
                <EvidenceTranscript transcript={p.transcript} fields={p.fields ?? []} size="md" />
              </div>
            </section>
          )}
        </div>

        <div className="flex flex-col gap-6">
          {p.versions && p.versions.length > 0 && (
            <section aria-labelledby="ver-h">
              <h3 id="ver-h" className="mb-2 flex items-center gap-2 text-sm font-semibold text-ink-soft">
                <History aria-hidden className="size-4" />
                Version history
              </h3>
              <ol className="flex flex-col gap-3">
                {p.versions.map((v) => (
                  <li key={v.version} className="rounded-sm border border-line px-3 py-2.5">
                    <p className="flex flex-wrap items-baseline gap-2 text-sm">
                      <Badge tone={v.version === p.versions![0].version ? "accent" : "neutral"}>v{v.version}</Badge>
                      <span className="font-semibold">{v.by}</span>
                      <span className="text-muted">{fmtDate(lang, v.at)}</span>
                    </p>
                    {v.reason && <p className="mt-1 text-sm text-ink-soft">{v.reason}</p>}
                    {v.changes.length > 0 && (
                      <ul className="mt-2 flex flex-col gap-1 text-sm">
                        {v.changes.map((c) => (
                          <li key={c.label} className="flex flex-wrap items-baseline gap-x-2">
                            <span className="text-ink-soft">{c.label}</span>
                            <del className="num text-base text-danger decoration-2">{c.from}</del>
                            <span aria-hidden className="text-muted">to</span>
                            <ins className="num text-base text-success no-underline">{c.to}</ins>
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                ))}
              </ol>
            </section>
          )}

          {p.feedback && p.feedback.length > 0 && (
            <section aria-labelledby="fb-h">
              <h3 id="fb-h" className="mb-2 text-sm font-semibold text-ink-soft">
                {t(lang, "supervisor.feedback")}
              </h3>
              <ul className="flex flex-col gap-2">
                {p.feedback.map((f, i) => (
                  <li key={i} className="flex gap-2 rounded-sm border-l-4 border-neel bg-neel-wash/60 px-3 py-2 text-sm">
                    <MessageSquareQuote aria-hidden className="mt-0.5 size-4 shrink-0 text-neel" />
                    <p>
                      <span className="font-semibold">{f.from}</span> <span className="text-muted">{fmtDate(lang, f.at)}</span>
                      <br />
                      {f.text}
                    </p>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section aria-labelledby="reply-h" className="flex flex-col gap-2">
            <label id="reply-h" htmlFor="reply" className="text-sm font-semibold text-ink-soft">
              Reply to worker
            </label>
            <Textarea id="reply" value={text} onChange={(e) => setText(e.target.value)} placeholder="Short and specific. The worker can have it read aloud." />
            {p.sendError && <Notice tone="danger" title={p.sendError} />}
            <div className="flex flex-wrap gap-2">
              {p.onSendFeedback && (
                <Button
                  size="md"
                  variant="secondary"
                  disabled={!text.trim()}
                  loading={p.sending}
                  icon={<Send aria-hidden className="size-4" />}
                  onClick={() => {
                    p.onSendFeedback?.(text.trim());
                    setText("");
                  }}
                >
                  {t(lang, "supervisor.feedback")}
                </Button>
              )}
              {p.onRequestClarification && (
                <Button
                  size="md"
                  variant="secondary"
                  disabled={!text.trim() || p.sending}
                  icon={<HelpCircle aria-hidden className="size-4" />}
                  onClick={() => p.onRequestClarification?.(text.trim())}
                >
                  {t(lang, "supervisor.requestClarification")}
                </Button>
              )}
            </div>
          </section>

          <div className="flex flex-wrap gap-2 border-t border-line pt-4">
            {p.onMarkReviewed && p.review !== "reviewed" && (
              <Button size="md" icon={<CheckCircle2 aria-hidden className="size-4" />} onClick={p.onMarkReviewed} disabled={p.sending}>
                {t(lang, "supervisor.markReviewed")}
              </Button>
            )}
            {p.onAssignFollowUp && (
              <Button size="md" variant="ghost" icon={<ListPlus aria-hidden className="size-4" />} onClick={p.onAssignFollowUp}>
                Assign follow-up
              </Button>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
