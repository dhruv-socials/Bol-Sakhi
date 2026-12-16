"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Pencil } from "lucide-react";
import { EvidenceTranscript } from "@/components/voice/EvidenceTranscript";
import type { RecordEvidence } from "@/server/db/schema";
import { Button } from "@/components/ui/button";
import { EmptyState, ErrorState, Notice } from "@/components/ui/feedback";
import { StatusPill } from "@/components/ui/status";
import { fmtDate, reviewLabel, reviewStatus } from "@/components/labels";
import type { ReviewStatus } from "@/components/types";
import { useApi } from "@/lib/client/api";
import { useWorker } from "@/lib/client/worker-data";
import { t } from "@/lib/i18n";
import type { recordDetail } from "@/server/services/worker";
import { copy } from "../_copy";
import { isDenied, taskOpen } from "../_data";
import { isWaiting, useWorkerQueue } from "../_queue";
import { PageHeading, WorkerLoading } from "../_ui";
import { CorrectionForm } from "./_correction";
import { RecordFields, type RecordKind, type RecordValues } from "./_values";

type RecordRow = Omit<RecordValues, "date"> & {
  id: string;
  recordDate?: string;
  taskId?: string | null;
  workerId: string;
  version: number;
  reviewStatus: ReviewStatus;
  evidence?: RecordEvidence | null;
};
type Details = Omit<Awaited<ReturnType<typeof recordDetail>>, "record" | "beneficiary"> & {
  record: RecordRow;
  beneficiary: { id: string; name: string; displayId: string } | null;
};

export function RecordDetails({ id, kind }: { id: string; kind: RecordKind }) {
  const { data, sync, refresh } = useWorker();
  const detail = useApi<Details>(sync.online ? "/api/records/" + kind + "/" + encodeURIComponent(id) : null);
  const queue = useWorkerQueue(data?.me.id);
  const [editing, setEditing] = useState(false);
  const [saved, setSaved] = useState<"queued" | "synced" | "conflict">();
  if (!data) return null;
  const lang = data.me.lang;
  const daily = kind === "daily_record";
  const cached = daily
    ? data.dailyRecords.find((record) => record.id === id)
    : data.visits.find((record) => record.id === id);
  const live = detail.data?.record.id === id ? detail.data : null;
  const row: RecordRow | undefined = live?.record ?? cached;
  const back = <Button asChild variant="ghost" className="justify-self-start"><Link href="/w/records"><ArrowLeft aria-hidden size={18} />{t(lang, "records.title")}</Link></Button>;

  if (isDenied(detail.error)) {
    return <>{back}<ErrorState title={t(lang, detail.error?.status === 403 ? "errors.unauthorized" : "errors.notFoundTitle")} /></>;
  }
  if (!row) {
    return <>{back}{detail.loading ? <WorkerLoading /> : <ErrorState title={t(lang, sync.online ? "errors.loadFailed" : "errors.network")} onRetry={() => void detail.reload()} />}</>;
  }

  const people = new Map(data.beneficiaries.map((b) => [b.id, b.name + " (" + b.displayId + ")"]));
  // A supervisor's "please check this record" task is completed by the correction.
  const clarificationTaskId = data.feedback.find((review) => review.recordId === id && review.followUpTaskId &&
    data.tasks.some((task) => task.id === review.followUpTaskId && task.type === "record_clarification" && taskOpen(task)))?.followUpTaskId ?? undefined;
  if (live?.beneficiary) {
    people.set(live.beneficiary.id, live.beneficiary.name + " (" + live.beneficiary.displayId + ")");
  }
  const recordValues: RecordValues = {
    ...row,
    ...(daily ? { date: row.recordDate } : {}),
  };
  const feedback = live?.reviews ?? data.feedback.filter((item) => item.recordId === id && item.recordType === kind);
  const correctionWaiting = queue?.rows.some((item) => isWaiting(item) && item.op.type === "record.correct" && item.op.payload.recordId === id && item.op.payload.recordType === kind);
  const title = daily ? t(lang, "records.dailyRecord") : people.get(row.beneficiaryId ?? "") ?? t(lang, "tasks.typeHomeVisit");
  const currentConcerns = live?.concerns.filter((item) => !item.supersededAt) ?? [];

  async function savedCorrection(queued: boolean) {
    setEditing(false);
    setSaved(queued ? "queued" : "synced");
    if (!queued) await Promise.all([detail.reload(), refresh()]);
  }

  return <>
    {back}
    <PageHeading title={title} />
    <section className="grid gap-4 rounded-md border border-line bg-surface p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl font-semibold">{copy(lang, "currentVersion")}</h2>
        <div className="flex flex-wrap gap-2">
          <StatusPill tone="neutral">{t(lang, "records.version", { number: row.version })}</StatusPill>
          <StatusPill tone={reviewStatus[row.reviewStatus].tone}>{reviewLabel(lang, row.reviewStatus)}</StatusPill>
        </div>
      </div>
      <p className="text-sm text-muted">{t(lang, "records.recordedBy", { name: live?.worker?.name ?? data.me.name })}</p>
      <RecordFields lang={lang} kind={kind} values={recordValues} people={people} />
      {row.evidence?.transcripts?.length ? <details className="rounded-sm bg-surface-sunk p-3">
        <summary className="min-h-11 cursor-pointer content-center font-semibold">{copy(lang, "evidence")}</summary>
        <ul className="grid gap-3">{row.evidence.transcripts.map((item, index) => {
          const labels: Record<string, string> = {
            attendance: t(lang, "records.attendance"),
            hotMeals: t(lang, "records.hotMeals"),
            thrDistributed: t(lang, "records.thr"),
            visitDate: t(lang, "records.visitDate"),
            date: copy(lang, "date"),
            weightKg: t(lang, "records.weight"),
            notes: t(lang, "records.notes"),
            beneficiaryId: t(lang, "beneficiaries.title"),
          };
          const fields = Object.entries(row.evidence?.fields ?? {}).flatMap(([key, field]) => {
            const matching = field.spans.filter((span) => item.text.slice(span.start, span.end) === span.text);
            return matching.length && labels[key] ? [{
              key,
              label: labels[key],
              value: typeof field.value === "string" || typeof field.value === "number" ? String(field.value) : "",
              evidence: matching,
            }] : [];
          });
          return <li key={item.at + index}><EvidenceTranscript transcript={item.text} fields={fields} lang={lang} /></li>;
        })}</ul>
      </details> : null}
      {currentConcerns.length > 0 && <Notice tone="warning" title={t(lang, "supervisor.needsReview")} />}
      {saved === "synced" && <Notice tone="success" title={t(lang, "records.corrected")} />}
      {saved === "conflict" && <Notice tone="warning" title={t(lang, "sync.conflict")}>{t(lang, "sync.conflictHelp")}</Notice>}
      {(correctionWaiting || (!queue && saved === "queued")) && <Notice tone="offline" title={t(lang, "sync.queued")} action={<Link href="/w/records#sync" className="underline">{copy(lang, "syncQueue")}</Link>} />}
      {!editing && !correctionWaiting && row.workerId === data.me.id && <Button type="button" variant="secondary" className="justify-self-start"
        icon={<Pencil aria-hidden size={18} />} onClick={() => { setSaved(undefined); setEditing(true); }}>{copy(lang, "correction")}</Button>}
    </section>

    {editing && <CorrectionForm key={row.version} id={id} version={row.version} kind={kind} taskId={clarificationTaskId} values={recordValues} lang={lang} today={data.summary.today} people={people}
      chooseBeneficiary={!!live && live.record.taskId === null && !daily && people.size > 1}
      onCancel={() => setEditing(false)} onSaved={(queued) => void savedCorrection(queued)}
      onConflict={() => { setSaved("conflict"); setEditing(false); void detail.reload(); }} />}

    <section className="grid gap-3 rounded-md border border-line bg-surface p-4 sm:p-5">
      <h2 className="text-xl font-semibold">{copy(lang, "versionHistory")}</h2>
      {!live && (detail.loading ? <WorkerLoading /> : <Notice tone="offline" title={copy(lang, "historyOffline")}
        action={sync.online && <Button type="button" variant="ghost" size="md" onClick={() => void detail.reload()}>{t(lang, "common.retry")}</Button>} />)}
      {live?.versions.map((item) => <details key={item.version} className="rounded-sm border border-line p-3" open={item.version === row.version || undefined}>
        <summary className="min-h-11 cursor-pointer content-center font-semibold">
          {t(lang, "records.version", { number: item.version })} · {t(lang, item.version === 1 ? "records.original" : "records.corrected")}
        </summary>
        <p className="mb-2 text-sm text-muted">{copy(lang, "changedBy")} {item.changedByName} · {fmtDate(lang, String(item.createdAt))}</p>
        {item.reason && item.reason !== "correction" && item.version > 1 && <p className="mb-2 break-words">{item.reason}</p>}
        <RecordFields lang={lang} kind={kind} values={item.data as RecordValues} people={people} />
      </details>)}
    </section>

    <section className="grid gap-3 rounded-md border border-line bg-surface p-4 sm:p-5">
      <h2 className="text-xl font-semibold">{t(lang, "supervisor.feedback")}</h2>
      {!feedback.length && <EmptyState title={t(lang, "records.reviewStatusPending")} className="!p-2 !items-start" />}
      {feedback.map((item) => <article key={item.id} className="rounded-sm bg-neel-wash/50 p-3">
        <p className="text-sm text-neel">{item.supervisorName} · {fmtDate(lang, String(item.createdAt))} · {t(lang, "records.version", { number: item.recordVersion })}</p>
        <p className="mt-1 whitespace-pre-wrap break-words">{item.feedback ?? t(lang, item.action === "clarification_requested" ? "records.reviewStatusClarification" : "records.reviewStatusReviewed")}</p>
      </article>)}
    </section>
  </>;
}
