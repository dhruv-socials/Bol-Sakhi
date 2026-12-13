"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, CheckCircle2, ClipboardCheck, House, MessageSquareQuote, UserPlus, Volume2, VolumeX } from "lucide-react";
import { SakhiVoice } from "@/components/voice/SakhiVoice";
import { TaskList } from "@/components/worker/TaskList";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/feedback";
import { fmtDate } from "@/components/labels";
import { useWorker } from "@/lib/client/worker-data";
import { useSpeaker } from "@/hooks/voice/useSpeaker";
import { submit } from "@/lib/offline/sync";
import { t } from "@/lib/i18n";
import { offlineDetailHref, openWorkerDetail } from "./_offline-route";
import { copy } from "./_copy";
import { recordHref, talkHref, taskHref, taskOpen, toTaskView } from "./_data";
import { isWaiting, useWorkerQueue } from "./_queue";

export default function WorkerHomePage() {
  const { data, status, sync, refresh } = useWorker();
  const router = useRouter();
  const queue = useWorkerQueue(data?.me.id);
  const { speaking, lastResult, speak, interrupt } = useSpeaker();
  const [seen, setSeen] = useState<string>();
  const [feedbackError, setFeedbackError] = useState(false);

  if (!data) return null;
  const { me, centre, prefs, summary, feedback } = data;
  const lang = me.lang;
  const recordQueued = queue?.rows.some((row) => isWaiting(row) && row.op.type === "daily_record.create" && row.op.payload.date === summary.today);
  const recordDone = summary.dailyRecordDone || recordQueued;
  const dailyLabel = recordDone ? "home.dailyRecordDone" : "home.dailyRecordPending";
  const topTasks = data.tasks.filter(taskOpen);
  const latest = feedback.find((review) => !!review.feedback);
  const queuedSeen = latest && queue?.rows.some((row) => row.status !== "needs_attention" && row.op.type === "feedback.seen" && row.op.payload.reviewIds.includes(latest.id));
  const todayRecord = data.dailyRecords.find((record) => record.recordDate === summary.today);
  const todayHref = todayRecord ? recordHref("daily_record", todayRecord.id) : null;
  const dailyHref = todayHref ? (sync.online ? todayHref : offlineDetailHref(todayHref)) : recordDone ? "/w/records" : talkHref("daily");
  const briefingLang = prefs?.responseLang ?? lang;

  const briefingText = [
    t(briefingLang, "home.visitsDueCount", { count: summary.visitsDue }),
    t(briefingLang, "home.followUps") + " " + summary.followUps,
    recordQueued && !summary.dailyRecordDone ? t(briefingLang, "records.savedOffline") : t(briefingLang, dailyLabel),
  ].join(". ") + ".";

  async function acknowledge(id: string) {
    setFeedbackError(false);
    try {
      const outcome = await submit({ type: "feedback.seen", clientOpId: crypto.randomUUID(), payload: { reviewIds: [id] } }, copy(lang, "feedbackSeen"));
      if (outcome.result?.status === "rejected" || outcome.result?.status === "conflict") {
        setFeedbackError(true);
        return;
      }
      setSeen(id);
      if (!outcome.queued) await refresh();
    } catch {
      setFeedbackError(true);
    }
  }

  return <>
    <header className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <p className="font-semibold text-neel">{centre ? `${centre.name} (${centre.code})` : copy(lang, "centreMissing")}</p>
        <h1 className="mt-1 text-3xl font-bold leading-tight">{t(lang, "home.greeting", { name: me.name })}</h1>
        <p className="mt-1 text-ink-soft">{fmtDate(lang, summary.today, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</p>
      </div>
    </header>

    <div className="grid gap-5 md:grid-cols-[1.2fr_1fr]">
      <section aria-labelledby="briefing" className="overflow-hidden rounded-md border border-line bg-surface">
        <div className="border-b border-neel/15 bg-neel-wash p-4 sm:p-5">
          <h2 id="briefing" className="text-xl font-bold leading-tight">{copy(lang, "briefing")}</h2>
          <p lang={briefingLang} className="mt-2 text-ink-soft">{briefingText}</p>
          {!prefs?.quietMode && <Button type="button" className="mt-3" variant="secondary" icon={speaking ? <VolumeX aria-hidden size={20} /> : <Volume2 aria-hidden size={20} />} onClick={() => speaking ? interrupt() : void speak(briefingText, briefingLang)}>
            {copy(lang, speaking ? "stop" : "listen")}
          </Button>}
          {lastResult && !lastResult.spoken && !speaking && !prefs?.quietMode && <p className="mt-2 text-sm text-ink-soft" role="status">{copy(lang, "speakerError")}</p>}
        </div>
        <ul className="divide-y divide-line">
          {[
            { label: t(lang, "home.visitsDue"), value: summary.visitsDue, href: sync.online ? "/w/tasks?filter=visits" : "/w/tasks#visits" },
            { label: t(lang, "home.followUps"), value: summary.followUps, href: sync.online ? "/w/tasks?filter=followups" : "/w/tasks#followups" },
            { label: recordQueued && !summary.dailyRecordDone ? t(lang, "sync.queued") : t(lang, dailyLabel), value: null, href: dailyHref },
          ].map(({ label, value, href }) => <li key={href}>
            <Link href={href} className="flex min-h-15 items-center gap-3 px-4 py-2 font-semibold hover:bg-surface-sunk">
              <span className="flex w-10 justify-center text-neel">{value ?? (recordDone ? <CheckCircle2 aria-hidden size={22} /> : <ClipboardCheck aria-hidden size={22} />)}</span>
              <span className="flex-1">{label}</span><ArrowRight aria-hidden size={18} className="text-muted" />
            </Link>
          </li>)}
        </ul>
      </section>

      <section className="grid content-center gap-3 rounded-md border border-line bg-surface p-4" aria-label={t(lang, "records.dailyRecord")}>
        {centre ? <>
          <SakhiVoice lang={lang} state={sync.online ? "idle" : "offline"} mode="hands_free" onPress={() => { interrupt(); if (sync.online) router.push(talkHref("daily")); else window.location.assign(talkHref("daily")); }}
          />
          <div className="flex flex-wrap justify-center gap-2">
            <Button asChild variant="secondary"><Link href={talkHref("visit")}><House aria-hidden size={18} />{copy(lang, "homeVisit")}</Link></Button>
            <Button asChild variant="ghost"><Link href={talkHref("registration")}><UserPlus aria-hidden size={18} />{t(lang, "beneficiaries.register")}</Link></Button>
          </div>
        </> : <Notice tone="warning" title={copy(lang, "centreMissing")} />}
      </section>
    </div>

    {latest && <section aria-label={t(lang, "supervisor.feedback")} className="rounded-md border border-neel/20 bg-neel-wash/60 p-4">
      <h2 className="flex items-center gap-2 font-bold"><MessageSquareQuote aria-hidden size={20} className="text-neel" />{t(lang, "supervisor.feedback")}</h2>
      <p className="mt-1 text-sm text-muted">{latest.supervisorName}, {fmtDate(lang, String(latest.createdAt))}</p>
      <p className="mt-1 break-words">{latest.feedback}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        <Button asChild variant="ghost" size="md"><Link href={sync.online ? recordHref(latest.recordType, latest.recordId) : offlineDetailHref(recordHref(latest.recordType, latest.recordId))}>{t(lang, "records.title")}</Link></Button>
        {!latest.seenByWorkerAt && !queuedSeen && seen !== latest.id && <Button type="button" variant="secondary" size="md" onClick={() => void acknowledge(latest.id)}>{copy(lang, "feedbackSeen")}</Button>}
      </div>
      {feedbackError && <p className="text-danger" role="alert">{t(lang, "errors.generic")}</p>}
    </section>}

    <TaskList tasks={topTasks.slice(0, 3).map((task) => toTaskView(task, data))} lang={lang} today={summary.today} heading={t(lang, "tasks.title")}
      onOpen={(id) => openWorkerDetail(sync.online, taskHref(id), router.push)} />
    {topTasks.length > 3 && <Button asChild variant="ghost" className="justify-self-start"><Link href="/w/tasks">{t(lang, "home.viewAll")}</Link></Button>}
    {status === "offline-cache" && sync.online && <Button type="button" variant="secondary" className="justify-self-start" onClick={() => void refresh()}>{t(lang, "common.retry")}</Button>}
  </>;
}
