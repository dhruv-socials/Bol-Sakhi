"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ChevronDown, ChevronRight, FileText, MapPin, MessageSquareQuote, Pause, Play, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/feedback";
import { AnimatedNumber } from "@/components/ui/number";
import { cn } from "@/components/ui/cn";
import { fmtAge, fmtDate, obsLabel, taskTypeKey } from "@/components/labels";
import { useWorker } from "@/lib/client/worker-data";
import { useSpeaker } from "@/hooks/voice/useSpeaker";
import { submit } from "@/lib/offline/sync";
import { briefing, type Lang } from "@/lib/domain";
import { useVoiceScreen } from "@/lib/client/voice-screen";
import { useVoiceMode } from "@/lib/client/voice-mode";
import { VOICE_MODE_COPY } from "@/lib/i18n/voice-commands";
import { t } from "@/lib/i18n";
import { offlineDetailHref } from "./_offline-route";
import { copy } from "./_copy";
import { dueVisitNames, isObservationCode, recordHref, talkHref, taskHref, taskOpen, type WorkerData } from "./_data";
import { isWaiting, useWorkerQueue } from "./_queue";

/** Morning / afternoon / evening greeting by the phone's clock (worker's local time). */
function greetingKey() {
  const hour = new Date().getHours();
  return hour < 12 ? "home.greetingMorning" : hour < 17 ? "home.greetingAfternoon" : "home.greetingEvening";
}

function briefingFor(data: WorkerData, lang: Lang, recordDone: boolean) {
  return briefing(lang, {
    visitsDue: data.summary.visitsDue,
    followUps: data.summary.followUps,
    dailyPending: !recordDone,
    overdue: data.summary.overdue,
    names: dueVisitNames(data, 3),
  });
}

export default function WorkerHomePage() {
  const { data, status, sync, refresh } = useWorker();
  const queue = useWorkerQueue(data?.me.id);
  const { speaking, lastResult, speak, interrupt } = useSpeaker();
  const [seen, setSeen] = useState<string>();
  const [feedbackError, setFeedbackError] = useState(false);
  const [open, setOpen] = useState(false);
  const autoPlayed = useRef(false);

  const recordQueued = !!data && !!queue?.rows.some((row) => isWaiting(row) && row.op.type === "daily_record.create" && row.op.payload.date === data.summary.today);
  const recordDone = !!data && (data.summary.dailyRecordDone || recordQueued);
  const briefingLang: Lang | undefined = data ? data.prefs?.responseLang ?? data.me.lang : undefined;
  const briefingText = data && briefingLang ? briefingFor(data, briefingLang, recordDone) : "";
  const quiet = data?.prefs?.quietMode ?? false;

  // The spoken briefing plays by itself once a day (spec §17), never in quiet mode.
  // Marked as heard only if it was actually spoken, so a blocked autoplay retries next visit.
  // In Voice mode the dock introduces the screen instead.
  const [voiceMode] = useVoiceMode();
  useEffect(() => {
    if (!data || !briefingLang || quiet || voiceMode || autoPlayed.current || !briefingText) return;
    const key = `bolsakhi:briefing:${data.me.id}:${data.summary.today}`;
    try { if (localStorage.getItem(key)) return; } catch { return; }
    autoPlayed.current = true;
    const timer = setTimeout(() => {
      void speak(briefingText, briefingLang).then((result) => {
        if (result.spoken) try { localStorage.setItem(key, "1"); } catch { /* private mode */ }
      });
    }, 900);
    return () => clearTimeout(timer);
  }, [data, briefingLang, briefingText, quiet, voiceMode, speak]);

  // Voice mode: what this screen says and what "yes" / "first" / "second" do.
  const voiceScreen = useMemo(() => {
    if (!data || !briefingLang) return null;
    const vm = VOICE_MODE_COPY[briefingLang];
    const due = data.tasks
      .filter((task) => taskOpen(task) && task.beneficiaryId && (task.type === "home_visit" || task.type === "follow_up") && task.dueDate <= data.summary.today)
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
      .flatMap((task) => {
        const who = data.beneficiaries.find((b) => b.id === task.beneficiaryId);
        return who ? [{ name: who.name, href: talkHref("visit", { taskId: task.id, beneficiaryId: who.id }) }] : [];
      });
    const primary = !recordDone
      ? { href: talkHref("daily"), label: vm.dailyRecord }
      : due[0] ? { href: due[0].href, label: vm.visitTo(due[0].name) } : undefined;
    return {
      summary: vm.home({ visits: data.summary.visitsDue, followUps: data.summary.followUps, dailyPending: !recordDone }),
      items: due,
      primary,
    };
  }, [data, briefingLang, recordDone]);
  useVoiceScreen(voiceScreen);

  if (!data || !briefingLang) return null;
  const { me, centre, summary, feedback } = data;
  const lang = me.lang;
  const latest = feedback.find((review) => !!review.feedback);
  const queuedSeen = latest && queue?.rows.some((row) => row.status !== "needs_attention" && row.op.type === "feedback.seen" && row.op.payload.reviewIds.includes(latest.id));
  const todayRecord = data.dailyRecords.find((record) => record.recordDate === summary.today);
  const todayHref = todayRecord ? recordHref("daily_record", todayRecord.id) : null;
  const dailyHref = todayHref ? (sync.online ? todayHref : offlineDetailHref(todayHref)) : recordDone ? "/w/records" : talkHref("daily");

  // The most urgent visit gets the first, largest space.
  const next = data.tasks
    .filter((task) => taskOpen(task) && task.type !== "daily_record" && task.beneficiaryId)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))[0];
  const person = next && data.beneficiaries.find((b) => b.id === next.beneficiaryId);
  const nextOverdue = next && next.dueDate < summary.today;
  // The next-visit card starts recording that visit directly (one tap, not two).
  const nextHref = next ? (sync.online ? talkHref(next.type === "daily_record" ? "daily" : "visit", { taskId: next.id, beneficiaryId: next.beneficiaryId ?? undefined }) : offlineDetailHref(taskHref(next.id))) : null;
  const latestObs = person && data.visits.find((v) => v.beneficiaryId === person.id)?.observations.find((o) => !o.negated);
  const nextDetail = next && [
    latestObs && isObservationCode(latestObs.code) ? `${obsLabel(lang, latestObs.code)} · ${t(lang, taskTypeKey[next.type])}` : t(lang, taskTypeKey[next.type]),
    person?.category === "child" ? fmtAge(person.ageMonths, lang) : undefined,
  ].filter(Boolean).join(" · ");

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

  const start = [
    { key: "daily", label: t(lang, "records.dailyRecord"), sub: copy(lang, "dailySub"), href: talkHref("daily"), Icon: FileText },
    { key: "visit", label: copy(lang, "homeVisit"), sub: copy(lang, "visitSub"), href: talkHref("visit"), Icon: MapPin },
    { key: "register", label: t(lang, "beneficiaries.register"), sub: copy(lang, "registerSub"), href: talkHref("registration"), Icon: Plus },
  ];

  return <>
    <header className="-mt-6">
      <p className="text-[13px] text-muted">{fmtDate(lang, summary.today, { weekday: "long", day: "numeric", month: "long" })}</p>
      <h1 className="mt-1 text-[34px] font-semibold leading-[1.2] tracking-[-0.03em] break-words [:lang(ta)_&]:text-[29px]">{t(lang, greetingKey(), { name: me.name })}</h1>
      <p className="mt-1 text-[13px] text-muted">{centre ? `${centre.name} (${centre.code})` : copy(lang, "centreMissing")}</p>
    </header>

    {!centre && <Notice tone="warning" title={copy(lang, "centreMissing")} />}

    {next && person && nextHref && (
      <Link href={nextHref} className="group block overflow-hidden rounded-[18px] bg-neel text-page">
        {/* eslint-disable-next-line @next/next/no-img-element -- local art, sized and compressed */}
        <img src="/art/visit.webp" alt="" aria-hidden width={1000} height={407} className="block aspect-[1000/407] w-full object-cover" />
        <div className="grid grid-cols-[1fr_auto] items-end gap-x-3 px-4 pt-3 pb-4">
          <div className="flex items-center justify-between gap-3 text-[13px]">
            <span className="text-[#cbddd1]">{copy(lang, "nextVisit")}</span>
            {nextOverdue && <span className="font-semibold text-[#ffdbb2]">{t(lang, "tasks.overdue")}</span>}
          </div>
          <span />
          <div className="min-w-0">
            <p className="text-[24px] font-semibold leading-tight tracking-[-0.02em] break-words">{person.name}</p>
            {nextDetail && <p className="mt-0.5 text-sm leading-snug text-[#e4ece6]">{nextDetail}</p>}
          </div>
          <span className="grid size-[30px] place-items-center rounded-full bg-[#dce9dc] text-neel transition-transform group-active:scale-90">
            <ChevronRight aria-hidden className="size-5" />
          </span>
        </div>
      </Link>
    )}

    <section aria-label={t(lang, "home.title")}>
      <div className="grid grid-cols-3 border-b border-line pb-3">
        <Link href={sync.online ? "/w/tasks?filter=visits" : "/w/tasks#visits"} className="min-w-0 py-1 pr-2">
          <AnimatedNumber value={summary.visitsDue} className="block text-[24px] leading-tight" />
          <span className="block text-[13px] leading-snug text-ink-soft [overflow-wrap:anywhere]">{t(lang, "home.visitsDue")}</span>
        </Link>
        <Link href={sync.online ? "/w/tasks?filter=followups" : "/w/tasks#followups"} className="min-w-0 py-1 pr-2">
          <AnimatedNumber value={summary.followUps} className="block text-[24px] leading-tight" />
          <span className="block text-[13px] leading-snug text-ink-soft [overflow-wrap:anywhere]">{t(lang, "home.followUps")}</span>
        </Link>
        <Link href={dailyHref} className="min-w-0 py-1">
          <FileText aria-hidden className="mt-1 mb-1.5 size-5 text-ink" />
          <span className="block text-[13px] leading-snug text-ink-soft [overflow-wrap:anywhere]">{t(lang, "records.dailyRecord")}</span>
          <span className={cn("block text-[12px] font-semibold", recordDone ? "text-success" : "text-warning")}>
            {recordQueued && !summary.dailyRecordDone ? t(lang, "sync.queued") : copy(lang, recordDone ? "done" : "notDone")}
          </span>
        </Link>
      </div>

      <div className="border-b border-line">
        <div className="flex min-h-12 items-center justify-between gap-3">
          <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-controls="briefing-text"
            className="flex min-h-12 min-w-0 items-center gap-1.5 text-[15px] font-semibold">
            {copy(lang, "briefing")}<ChevronDown aria-hidden className={cn("size-4 transition-transform", open && "rotate-180")} />
          </button>
          {!quiet && (
            <button type="button" onClick={() => speaking ? interrupt() : void speak(briefingText, briefingLang)}
              aria-label={copy(lang, speaking ? "stop" : "listen")} aria-pressed={speaking}
              className="inline-flex min-h-11 items-center gap-1.5 px-1 text-[15px] text-ink">
              {speaking ? <Pause aria-hidden className="size-4 fill-current" /> : <Play aria-hidden className="size-4" />}
              {copy(lang, speaking ? "stop" : "hear")}
            </button>
          )}
        </div>
        {open && <p id="briefing-text" lang={briefingLang} className="pb-3 text-[17px] leading-relaxed">{briefingText}</p>}
        {lastResult && !lastResult.spoken && !speaking && !quiet && <p className="pb-3 text-sm text-muted" role="status">{copy(lang, "speakerError")}</p>}
      </div>
    </section>

    {centre && (
      <section aria-labelledby="start-work">
        <h2 id="start-work" className="mb-1 text-[22px] font-semibold tracking-[-0.02em]">{copy(lang, "startWork")}</h2>
        <ul className="divide-y divide-line border-b border-line">
          {start.map(({ key, label, sub, href, Icon }) => (
            <li key={key}>
              <Link href={href} className="flex min-h-16 items-center gap-4 py-2.5 active:bg-surface-sunk">
                <Icon aria-hidden className="size-5 shrink-0 text-ink" />
                <span className="min-w-0 flex-1">
                  <span className="block text-[17px] font-semibold leading-snug break-words">{label}</span>
                  <span className="block text-[13px] leading-snug text-muted break-words">{sub}</span>
                </span>
                <ChevronRight aria-hidden className="size-5 shrink-0 text-[#586a5d]" />
              </Link>
            </li>
          ))}
        </ul>
      </section>
    )}

    {latest && (
      <section aria-label={t(lang, "supervisor.feedback")} className="card p-4">
        <div className="flex items-start gap-3">
          <MessageSquareQuote aria-hidden className="mt-0.5 size-5 shrink-0 text-neel" />
          <div className="min-w-0 flex-1">
            <h2 className="font-semibold">{t(lang, "supervisor.feedback")}</h2>
            <p className="text-[13px] text-muted">{latest.supervisorName} · {fmtDate(lang, String(latest.createdAt))}</p>
            <p className="mt-2 break-words">{latest.feedback}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button asChild variant="secondary" size="sm"><Link href={sync.online ? recordHref(latest.recordType, latest.recordId) : offlineDetailHref(recordHref(latest.recordType, latest.recordId))}>{t(lang, "records.title")}</Link></Button>
              {!latest.seenByWorkerAt && !queuedSeen && seen !== latest.id && <Button type="button" variant="plain" size="sm" onClick={() => void acknowledge(latest.id)}>{copy(lang, "feedbackSeen")}</Button>}
            </div>
            {feedbackError && <p className="mt-2 text-sm text-danger" role="alert">{t(lang, "errors.generic")}</p>}
          </div>
        </div>
      </section>
    )}

    {status === "offline-cache" && sync.online && <Button type="button" variant="secondary" className="justify-self-start" onClick={() => void refresh()}>{t(lang, "common.retry")}</Button>}
  </>;
}
