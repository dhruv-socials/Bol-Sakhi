"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ClipboardList, CloudUpload } from "lucide-react";
import { RecordDetails } from "./_detail";
import { detailHash, offlineDetailHref, openWorkerDetail, useWorkerHash } from "../_offline-route";
import { Button } from "@/components/ui/button";
import { EmptyState, Notice, Skeleton } from "@/components/ui/feedback";
import { StatusPill } from "@/components/ui/status";
import { RecordHistory } from "@/components/worker/RecordHistory";
import { fmtDate, fmtTime, syncLabel } from "@/components/labels";
import type { RecordView } from "@/components/types";
import { retryAll, dismissOp } from "@/lib/offline/sync";
import type { QueuedOp } from "@/lib/offline/db";
import { useWorker } from "@/lib/client/worker-data";
import { VoiceScreenHint } from "@/lib/client/voice-screen";
import { VOICE_MODE_COPY } from "@/lib/i18n/voice-commands";
import { t } from "@/lib/i18n";
import { copy } from "../_copy";
import { recordHref, type WorkerData } from "../_data";
import { useWorkerQueue } from "../_queue";
import { PageHeading } from "../_ui";

function history(data: WorkerData, queue: QueuedOp[]): RecordView[] {
  const lang = data.me.lang;
  const people = new Map(data.beneficiaries.map((b) => [b.id, b.name]));
  const feedback = new Map<string, NonNullable<RecordView["feedback"]>>();
  for (const row of data.feedback) {
    const key = recordHref(row.recordType, row.recordId);
    if (row.feedback && !feedback.has(key)) feedback.set(key, { from: row.supervisorName, text: row.feedback, at: String(row.createdAt) });
  }
  const corrections = new Map<string, RecordView["sync"]>();
  for (const row of queue) {
    if (row.op.type !== "record.correct" || row.status === "done") continue;
    const { recordType, recordId } = row.op.payload;
    const key = recordHref(recordType, recordId);
    if (!corrections.has(key)) corrections.set(key, row.status);
  }
  const daily = data.dailyRecords.map((r): RecordView => {
    const id = recordHref("daily_record", r.id);
    return {
      id, kind: "daily_record", title: t(lang, "records.dailyRecord"),
      summary: [
        t(lang, "records.attendance") + " " + r.attendance,
        t(lang, "records.hotMeals") + " " + r.hotMeals,
        r.thrDistributed != null ? t(lang, "records.thr") + " " + r.thrDistributed : "",
      ].filter(Boolean).join(" · "),
      date: r.recordDate, sync: corrections.get(id) ?? "synced", review: r.reviewStatus, version: r.version, feedback: feedback.get(id),
    };
  });
  const visits = data.visits.map((r): RecordView => {
    const id = recordHref("home_visit", r.id);
    return {
      id, kind: "home_visit", title: people.get(r.beneficiaryId) ?? t(lang, "tasks.typeHomeVisit"),
      summary: r.weightKg == null ? t(lang, "tasks.typeHomeVisit") : t(lang, "records.weight") + " " + r.weightKg,
      date: r.visitDate, sync: corrections.get(id) ?? "synced", review: r.reviewStatus, version: r.version, feedback: feedback.get(id),
    };
  });
  return [...daily, ...visits].sort((a, b) => b.date.localeCompare(a.date));
}

export function RecordList() {
  const { data, sync } = useWorker();
  const queue = useWorkerQueue(data?.me.id);
  const router = useRouter();
  const [filter, setFilter] = useState<"all" | RecordView["kind"]>("all");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [removing, setRemoving] = useState<string>();
  const [kind, id] = detailHash(useWorkerHash());
  if (!data) return null;
  if (id && (kind === "daily_record" || kind === "home_visit")) return <RecordDetails key={kind + id} id={id} kind={kind} />;
  const lang = data.me.lang;
  const records = history(data, queue?.rows ?? []).filter((r) => filter === "all" || r.kind === filter);
  const rows = queue?.rows.filter((r) => r.status !== "done") ?? [];

  async function syncNow() {
    setBusy(true);
    setError(false);
    try {
      await retryAll();
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    try {
      await dismissOp(id);
      setRemoving(undefined);
    } catch {
      setError(true);
    }
  }

  const voiceLang = data.prefs?.responseLang ?? lang;
  return <>
    <VoiceScreenHint summary={VOICE_MODE_COPY[voiceLang].records({ count: records.length })}
      items={records.slice(0, 5).map((record) => ({ name: `${record.title}, ${fmtDate(voiceLang, record.date)}`, href: recordHref(record.kind, record.id) }))} />
    <PageHeading title={t(lang, "records.title")} action={<Button asChild variant="ghost" size="md"><Link href="#sync"><CloudUpload aria-hidden size={18} />{copy(lang, "syncQueue")}</Link></Button>} />
    <div role="group" aria-label={t(lang, "supervisor.filters")} className="flex flex-wrap gap-2">
      {([
        ["all", t(lang, "common.all")],
        ["daily_record", t(lang, "records.dailyRecord")],
        ["home_visit", t(lang, "tasks.typeHomeVisit")],
      ] as const).map(([key, label]) => <Button key={key} type="button" variant={filter === key ? "primary" : "secondary"} size="md" aria-pressed={filter === key} onClick={() => setFilter(key)}>{label}</Button>)}
    </div>
    <RecordHistory lang={lang} records={records} onOpen={(href) => openWorkerDetail(sync.online, href, router.push)} onRetrySync={() => void syncNow()} />
    <section id="sync" tabIndex={-1} aria-labelledby="queue-title" className="scroll-mt-4 overflow-hidden rounded-md border border-line bg-surface">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-line p-4">
        <div>
          <h2 id="queue-title" className="text-xl font-semibold">{copy(lang, "syncQueue")}</h2>
          {!!sync.lastSyncAt && <p className="text-sm text-muted">{t(lang, "sync.lastSynced", { time: fmtTime(lang, sync.lastSyncAt) })}</p>}
        </div>
        <Button type="button" variant="secondary" size="md" disabled={!sync.online || sync.syncing || !rows.some((r) => r.status === "failed" || r.status === "pending")}
          loading={busy} onClick={() => void syncNow()}>{t(lang, "sync.syncNow")}</Button>
      </header>
      {(error || queue?.error) && <Notice className="m-4" tone="danger" title={t(lang, "sync.syncFailed")} />}
      {!queue ? <div className="p-4" role="status"><span className="sr-only">{t(lang, "common.loading")}</span><Skeleton lines={3} /></div>
        : !queue.error && !rows.length ? <EmptyState icon={<ClipboardList aria-hidden />} title={copy(lang, "emptyQueue")} />
        : <ul className="divide-y divide-line">
          {rows.map((row) => {
            const { op } = row;
            const details = op.type === "daily_record.create" ? fmtDate(lang, op.payload.date)
              : op.type === "home_visit.create" ? fmtDate(lang, op.payload.visitDate) : "";
            const label = syncLabel(lang, row.status === "done" ? "synced" : row.status);
            const conflict = row.result?.status === "conflict";
            return <li key={row.clientOpId} className="grid gap-2 p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <h3 className="min-w-0 break-words font-semibold">{row.label}</h3>
                <StatusPill tone={label.tone} busy={label.busy}>{row.status === "needs_attention" ? copy(lang, "actionNeeded") : label.label}</StatusPill>
              </div>
              {details && <p className="text-sm text-muted">{details}</p>}
              {row.status === "failed" && <p className="text-sm text-muted">{t(lang, "sync.syncFailed")}</p>}
              {row.status === "needs_attention" && <>
                <p className="break-words text-sm text-ink-soft">{row.lastError?.code === "version_conflict" ? t(lang, "sync.conflict") : row.lastError?.message ?? t(lang, "errors.generic")}</p>
                {conflict && op.type === "record.correct" && <Link className="w-fit min-h-11 content-center font-semibold text-neel underline underline-offset-4" href={sync.online ? recordHref(op.payload.recordType, op.payload.recordId) : offlineDetailHref(recordHref(op.payload.recordType, op.payload.recordId))}>{copy(lang, "resolution")}</Link>}
                {removing === row.clientOpId
                  ? <div className="grid gap-2">
                    <p>{copy(lang, "dismissConfirm")}</p>
                    <div className="flex flex-wrap gap-2">
                      <Button type="button" variant="danger" size="md" onClick={() => void remove(row.clientOpId)}>{t(lang, "common.confirm")}</Button>
                      <Button type="button" variant="ghost" size="md" onClick={() => setRemoving(undefined)}>{t(lang, "common.cancel")}</Button>
                    </div>
                  </div>
                  : <Button type="button" variant="ghost" size="md" className="justify-self-start" onClick={() => setRemoving(row.clientOpId)}>{copy(lang, "dismissItem")}</Button>}
              </>}
            </li>;
          })}
        </ul>}
    </section>
    {sync.online && <div className="flex flex-wrap gap-x-4">
      <a href="/api/export/daily" className="inline-flex min-h-12 items-center font-semibold text-neel underline underline-offset-4">{t(lang, "supervisor.exportCsv")}</a>
      <Link href="/w/records/print" className="inline-flex min-h-12 items-center font-semibold text-neel underline underline-offset-4">{t(lang, "supervisor.manualEntrySheet")}</Link>
    </div>}
  </>;
}
