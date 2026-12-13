"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Mic } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ErrorState, Notice } from "@/components/ui/feedback";
import { StatusPill } from "@/components/ui/status";
import { fmtDate, priority, taskStatus, taskTypeKey } from "@/components/labels";
import { useWorker } from "@/lib/client/worker-data";
import { submit } from "@/lib/offline/sync";
import { t } from "@/lib/i18n";
import { offlineDetailHref } from "../_offline-route";
import { copy } from "../_copy";
import { recordHref, talkHref, taskOpen } from "../_data";
import { PageHeading } from "../_ui";

export function TaskDetail({ id }: { id: string }) {
  const { data, refresh, sync } = useWorker();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  if (!data) return null;
  const lang = data.me.lang;
  const task = data.tasks.find((entry) => entry.id === id);
  const back = <Button asChild variant="ghost" className="justify-self-start"><Link href="/w/tasks"><ArrowLeft aria-hidden size={18} />{t(lang, "tasks.title")}</Link></Button>;
  if (!task) return <>{back}<ErrorState title={t(lang, "errors.notFoundTitle")} onRetry={() => void refresh()} /></>;
  const beneficiary = data.beneficiaries.find((b) => b.id === task.beneficiaryId);
  const feedback = data.feedback.find((review) => review.followUpTaskId === task.id);
  const status = taskStatus[task.status];
  const urgency = priority[task.priority];
  const open = taskOpen(task);
  const activeHref = talkHref(task.type === "daily_record" ? "daily" : "visit", { taskId: id, beneficiaryId: task.beneficiaryId ?? undefined });
  const recorded = feedback ? recordHref(feedback.recordType, feedback.recordId)
    : task.completedRecordId ? recordHref(task.type === "daily_record" ? "daily_record" : "home_visit", task.completedRecordId)
    : null;
  const taskLabel = t(lang, taskTypeKey[task.type]);

  async function begin() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      if (task?.status !== "in_progress") {
        const outcome = await submit({ clientOpId: crypto.randomUUID(), type: "task.status", payload: { taskId: id, status: "in_progress" } }, taskLabel);
        if (outcome.result?.status === "rejected" || outcome.result?.status === "conflict") {
          setError(t(lang, "errors.generic"));
          return;
        }
      }
      if (sync.online) router.push(activeHref);
      else window.location.assign(activeHref);
    } catch {
      setError(t(lang, "errors.generic"));
    } finally {
      setBusy(false);
    }
  }

  return <>
    {back}
    <PageHeading title={taskLabel} />
    <section className="grid gap-4 rounded-md border border-line bg-surface p-5">
      <div className="flex flex-wrap gap-2">
        <StatusPill tone={status.tone}>{t(lang, status.key)}</StatusPill>
        <StatusPill tone={urgency.tone}>{t(lang, urgency.key)}</StatusPill>
        <StatusPill tone={open && task.dueDate < data.summary.today ? "warning" : "neutral"}>{t(lang, "tasks.dueOn", { date: fmtDate(lang, task.dueDate) })}</StatusPill>
      </div>
      <p className="text-ink-soft">{t(lang, "tasks.assignedBy", { name: task.createdByName })}</p>
      {beneficiary && <Link className="w-fit font-semibold text-neel underline underline-offset-4" href={sync.online ? "/w/beneficiaries/" + encodeURIComponent(beneficiary.id) : offlineDetailHref("/w/beneficiaries/" + encodeURIComponent(beneficiary.id))}>{beneficiary.name} ({beneficiary.displayId})</Link>}
      {task.instructions && <p className="whitespace-pre-wrap break-words">{task.instructions}</p>}
      {feedback?.feedback && <Notice tone="info" title={t(lang, "supervisor.feedback")}>{feedback.feedback}</Notice>}
      {recorded && <Button asChild variant="secondary" className="justify-self-start"><Link href={sync.online ? recorded : offlineDetailHref(recorded)}>{t(lang, "records.title")}</Link></Button>}
      {open && (task.type === "record_clarification"
        ? <Notice tone="info" title={copy(lang, "taskNeedsRecord")} action={!recorded && <Link className="underline" href="/w/records">{t(lang, "records.title")}</Link>} />
        : <Button type="button" loading={busy} className="justify-self-start" variant="voice" onClick={() => void begin()} icon={<Mic aria-hidden size={19} />}>{t(lang, "tasks.start")}</Button>)}
      {error && <Notice tone="danger" title={error} />}
    </section>
  </>;
}
