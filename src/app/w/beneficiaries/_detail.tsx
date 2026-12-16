"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ErrorState, Notice } from "@/components/ui/feedback";
import { BeneficiaryDetail } from "@/components/worker/BeneficiaryDetail";
import { TaskList } from "@/components/worker/TaskList";
import { categoryKey, fmtDate } from "@/components/labels";
import { useApi } from "@/lib/client/api";
import { useWorker } from "@/lib/client/worker-data";
import { VoiceScreenHint } from "@/lib/client/voice-screen";
import { VOICE_MODE_COPY } from "@/lib/i18n/voice-commands";
import { t } from "@/lib/i18n";
import type { beneficiaryHistory } from "@/server/services/supervisor";
import { offlineDetailHref, openWorkerDetail } from "../_offline-route";
import { copy } from "../_copy";
import { isDenied, recordHref, talkHref, taskHref, taskOpen, toBeneficiaryView, toTaskView, toVisitView } from "../_data";
import { WorkerLoading } from "../_ui";

type History = Awaited<ReturnType<typeof beneficiaryHistory>>;

export function Details({ id }: { id: string }) {
  const { data, sync } = useWorker();
  const router = useRouter();
  const detail = useApi<History>(sync.online ? "/api/beneficiaries/" + encodeURIComponent(id) : null);
  if (!data) return null;
  const lang = data.me.lang;
  const cached = data.beneficiaries.find((item) => item.id === id);
  const live = detail.data?.beneficiary.id === id ? detail.data : null;
  const back = <Button asChild variant="ghost" className="justify-self-start"><Link href="/w/beneficiaries"><ArrowLeft aria-hidden size={18} />{t(lang, "beneficiaries.title")}</Link></Button>;

  if (isDenied(detail.error)) {
    return <>{back}<ErrorState title={t(lang, detail.error?.status === 403 ? "errors.unauthorized" : "errors.notFoundTitle")} /></>;
  }
  if (!cached && !live) {
    return <>{back}{detail.loading ? <WorkerLoading /> : <ErrorState title={t(lang, !sync.online ? "errors.network" : "errors.loadFailed")} onRetry={() => void detail.reload()} />}</>;
  }

  const idData = live ? {
    ...live.beneficiary,
    ageMonths: live.beneficiary.ageMonths ?? undefined,
    lastVisit: live.visits[0] ? { date: live.visits[0].visitDate, weightKg: live.visits[0].weightKg } : null,
    assignedAt: cached?.assignedAt ?? live.beneficiary.createdAt,
  } : cached!;
  const visitHref = talkHref("visit", { beneficiaryId: id });
  const visits = live?.visits ?? data.visits.filter((visit) => visit.beneficiaryId === id);
  const visitIds = new Set(visits.map((visit) => visit.id));
  const tasks = data.tasks.filter((task) => task.beneficiaryId === id && taskOpen(task));
  const feedback = data.feedback.filter((review) => review.recordType === "home_visit" && visitIds.has(review.recordId) && review.feedback);

  const voiceLang = data.prefs?.responseLang ?? lang;
  return <>
    <VoiceScreenHint summary={VOICE_MODE_COPY[voiceLang].person({ name: idData.name, category: t(voiceLang, categoryKey[idData.category]) })}
      primary={data.centre ? { href: visitHref, label: VOICE_MODE_COPY[voiceLang].visitTo(idData.name) } : undefined} />
    {back}
    {detail.error && <Notice tone="offline" title={copy(lang, "cached")} />}
    <BeneficiaryDetail lang={lang} beneficiary={toBeneficiaryView(idData, data)} visits={visits.map(toVisitView)}
      onStartVisit={data.centre ? () => sync.online ? router.push(visitHref) : window.location.assign(visitHref) : undefined} />
    <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-ink-soft">
      <p>{copy(lang, "assigned")}</p>
      {cached?.assignedAt && <p>{t(lang, "beneficiaries.addedOn", { date: fmtDate(lang, String(cached.assignedAt)) })}</p>}
      {idData.expectedDeliveryDate && <p>{t(lang, "beneficiaries.deliveryDateLabel")} · {fmtDate(lang, idData.expectedDeliveryDate)}</p>}
    </div>
    {!!live?.concerns.length && <Notice tone="warning" title={t(lang, "supervisor.needsReview")} />}
    <TaskList lang={lang} today={data.summary.today} tasks={tasks.map((task) => toTaskView(task, data))} heading={copy(lang, "active")} onOpen={(taskId) => openWorkerDetail(sync.online, taskHref(taskId), router.push)} />
    {!!feedback.length && <section className="grid gap-3 rounded-md border border-line bg-surface p-4">
      <h2 className="text-lg font-semibold">{t(lang, "supervisor.feedback")}</h2>
      <ul className="grid gap-3">
        {feedback.map((item) => <li key={item.id}>
          <Link href={sync.online ? recordHref(item.recordType, item.recordId) : offlineDetailHref(recordHref(item.recordType, item.recordId))} className="block min-h-11 rounded-sm bg-neel-wash/50 p-3 hover:bg-neel-wash">
            <p className="text-sm text-neel">{item.supervisorName} · {fmtDate(lang, String(item.createdAt))}</p>
            <p className="break-words">{item.feedback}</p>
          </Link>
        </li>)}
      </ul>
    </section>}
  </>;
}
