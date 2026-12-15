"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { ArrowRight, BookOpen, CheckCircle2, ClipboardList, House, UserRoundPlus } from "lucide-react";
import { categoryKey, fmtDate, obsLabel } from "@/components/labels";
import { Button } from "@/components/ui/button";
import { Notice, Skeleton } from "@/components/ui/feedback";
import { Field, Input, Textarea } from "@/components/ui/field";
import { ConfirmationCard, DisambiguationChooser, PermissionDenied, VoiceSession } from "@/components/worker";
import type { EvidenceField } from "@/components/voice/EvidenceTranscript";
import type { SakhiState } from "@/components/voice/voice-states";
import type { BeneficiaryCandidate, BeneficiaryCategory, Draft, DraftKind, FieldKey, Lang, Observation } from "@/lib/domain";
import { FIELD_LABELS, KIND_FIELDS, renderPrompt, REQUIRED_FIELDS, toAsciiDigits } from "@/lib/domain";
import { isOpenTask } from "@/lib/domain/tasks";
import { useSakhiSession } from "@/lib/client/use-sakhi-session";
import { useWorker } from "@/lib/client/worker-data";
import { useVoiceMode } from "@/lib/client/voice-mode";
import { t, type MessageKey } from "@/lib/i18n";
import type { WorkerBootstrap } from "@/server/services/worker";
import { dueVisitNames, recordHref } from "../_data";

const flows = {
  daily_record: { icon: ClipboardList, title: "tasks.typeDailyRecord" },
  home_visit: { icon: House, title: "tasks.typeHomeVisit" },
  register_beneficiary: { icon: UserRoundPlus, title: "beneficiaries.register" },
} as const satisfies Record<DraftKind, { icon: typeof House; title: MessageKey }>;

const incomingKinds: Record<string, DraftKind> = { daily: "daily_record", visit: "home_visit", registration: "register_beneficiary" };
const countFields = new Set<FieldKey>(["attendance", "hotMeals", "thrDistributed", "weightKg", "ageMonths"]);
const dateFields = new Set<FieldKey>(["date", "visitDate", "expectedDeliveryDate"]);
const categories = ["child", "pregnant", "lactating"] as const;

const copy = {
  en: {
    title: "Talk to Sakhi", guide: "Fill in by hand", send: "Send", transcript: "Your words",
    continue: "Continue", resume: "Resume unfinished work", next: "Start another record", fields: "Record details",
    mic: "Microphone unavailable. Enter your words or fill in the fields.",
    repeatInBrowser: "Repeat your reply. Your browser is listening.",
    typeInstead: "Speech could not be transcribed. Enter your words or fill in the fields.",
    visualOnly: "Audio is unavailable. Read Sakhi’s reply here.",
    draftUnavailable: "Your device could not store the draft.",
    invalid: "Enter a valid value.", taskUnavailable: "This assignment is no longer available.",
    absent: "Absent",
    saved: "Saved", savedOffline: "Saved on this phone. It will be sent when the internet is back.", nextUp: "Next", backToday: "Back to today", another: "Start another record", alreadyToday: "Today\u2019s record is already saved", alreadyTodayBody: "Open it to check or change the numbers.", openToday: "Open today\u2019s record", male: "Boy", female: "Girl", years: "Years", months: "Months",
  },
  hi: {
    title: "सखी से बात करें", guide: "फ़ॉर्म भरें", send: "भेजें", transcript: "आपकी बात",
    continue: "आगे बढ़ें", resume: "अधूरा काम जारी रखें", next: "नया रिकॉर्ड शुरू करें", fields: "रिकॉर्ड का विवरण",
    mic: "माइक उपलब्ध नहीं है। अपनी बात लिखें या फ़ॉर्म भरें।",
    repeatInBrowser: "अपनी बात दोहराएँ। ब्राउज़र सुन रहा है।",
    typeInstead: "आवाज़ समझ नहीं आई। अपनी बात लिखें या फ़ॉर्म भरें।",
    visualOnly: "आवाज़ उपलब्ध नहीं है। सखी का जवाब यहाँ पढ़ें।",
    draftUnavailable: "फ़ोन पर अधूरा रिकॉर्ड नहीं रखा जा सका।",
    invalid: "सही जानकारी भरें।", taskUnavailable: "यह काम अब उपलब्ध नहीं है।",
    absent: "नहीं है",
    saved: "सेव हो गया", savedOffline: "फ़ोन में सेव है। इंटरनेट आने पर भेज दिया जाएगा।", nextUp: "अगला", backToday: "आज पर लौटें", another: "नया रिकॉर्ड शुरू करें", alreadyToday: "आज का रिकॉर्ड पहले से सेव है", alreadyTodayBody: "संख्या देखनी या बदलनी हो तो उसे खोलें।", openToday: "आज का रिकॉर्ड खोलें", male: "लड़का", female: "लड़की", years: "साल", months: "महीने",
  },
  ta: {
    title: "சகியிடம் பேசுங்கள்", guide: "படிவத்தை நிரப்புங்கள்", send: "அனுப்பு", transcript: "உங்கள் சொற்கள்",
    continue: "தொடருங்கள்", resume: "பாதியில் விட்ட வேலையைத் தொடருங்கள்", next: "புதிய பதிவைத் தொடங்குங்கள்", fields: "பதிவு விவரங்கள்",
    mic: "ஒலிவாங்கி கிடைக்கவில்லை. எழுதுங்கள் அல்லது படிவத்தை நிரப்புங்கள்.",
    repeatInBrowser: "மீண்டும் சொல்லுங்கள். உலாவி கேட்கிறது.",
    typeInstead: "பேச்சைப் புரிந்துகொள்ள முடியவில்லை. எழுதுங்கள் அல்லது படிவத்தை நிரப்புங்கள்.",
    visualOnly: "ஒலி கிடைக்கவில்லை. சகியின் பதிலை இங்கே படியுங்கள்.",
    draftUnavailable: "வரைவை இந்தச் சாதனத்தில் சேமிக்க முடியவில்லை.",
    invalid: "சரியான மதிப்பை உள்ளிடுங்கள்.", taskUnavailable: "இந்தப் பணி இப்போது கிடைக்கவில்லை.",
    absent: "இல்லை",
    saved: "சேமிக்கப்பட்டது", savedOffline: "இந்த போனில் சேமிக்கப்பட்டது. இணையம் வந்ததும் அனுப்பப்படும்.", nextUp: "அடுத்து", backToday: "இன்றுக்குத் திரும்பு", another: "புதிய பதிவைத் தொடங்கு", alreadyToday: "இன்றைய பதிவு ஏற்கனவே சேமிக்கப்பட்டது", alreadyTodayBody: "எண்களைப் பார்க்க அல்லது மாற்ற அதைத் திறக்கவும்.", openToday: "இன்றைய பதிவைத் திற", male: "பையன்", female: "பெண்", years: "வருடம்", months: "மாதம்",
  },
  te: {
    title: "సఖితో మాట్లాడండి", guide: "ఫారం పూరించండి", send: "పంపండి", transcript: "మీ మాటలు",
    continue: "కొనసాగించండి", resume: "మిగిలిన పనిని కొనసాగించండి", next: "కొత్త రికార్డు ప్రారంభించండి", fields: "రికార్డు వివరాలు",
    mic: "మైక్ అందుబాటులో లేదు. మీ మాటలను రాయండి లేదా ఫారం పూరించండి.",
    repeatInBrowser: "మీ సమాధానం మళ్లీ చెప్పండి. బ్రౌజర్ వింటోంది.",
    typeInstead: "మాటలను చదవలేకపోయాం. రాయండి లేదా ఫారం పూరించండి.",
    visualOnly: "ఆడియో అందుబాటులో లేదు. సఖి జవాబును ఇక్కడ చదవండి.",
    draftUnavailable: "ఈ పరికరంలో ముసాయిదాను భద్రపరచలేకపోయాం.",
    invalid: "సరైన విలువను నమోదు చేయండి.", taskUnavailable: "ఈ పని ఇప్పుడు అందుబాటులో లేదు.",
    absent: "లేదు",
    saved: "సేవ్ అయింది", savedOffline: "ఈ ఫోన్‌లో సేవ్ అయింది. ఇంటర్నెట్ వచ్చాక పంపబడుతుంది.", nextUp: "తర్వాత", backToday: "ఈరోజుకు తిరిగి", another: "కొత్త రికార్డు ప్రారంభించండి", alreadyToday: "ఈరోజు నమోదు ఇప్పటికే సేవ్ అయింది", alreadyTodayBody: "సంఖ్యలు చూడాలంటే లేదా మార్చాలంటే దాన్ని తెరవండి.", openToday: "ఈరోజు నమోదు తెరవండి", male: "అబ్బాయి", female: "అమ్మాయి", years: "సంవత్సరాలు", months: "నెలలు",
  },
};

function Loading() {
  return <div className="mx-auto max-w-xl space-y-4 p-5" aria-busy="true"><Skeleton className="h-11 w-48" /><Skeleton lines={3} /></div>;
}

export default function TalkPage() {
  return <Suspense fallback={<Loading />}><TalkRoute /></Suspense>;
}

function TalkRoute() {
  const search = useSearchParams();
  const { data, status, sync, refresh } = useWorker();
  if (status === "signed-out") return <Notice tone="warning" title={t("en", "errors.unauthorized")} />;
  if (status === "error" && !data) {
    return <div className="p-4"><Notice tone="danger" title={t("en", "errors.loadFailed")} action={<Button onClick={() => void refresh()}>{t("en", "common.retry")}</Button>} /></div>;
  }
  if (!data) return <Loading />;
  const kind = incomingKinds[search.get("kind") ?? ""];
  const taskId = search.get("taskId") ?? undefined;
  const beneficiaryId = search.get("beneficiaryId") ?? undefined;
  const say = search.get("say")?.trim().slice(0, 500) || undefined;
  const resume = search.get("resume") === "1";
  return (
    <Talk key={JSON.stringify([data.me.id, kind, taskId, beneficiaryId, say, resume])} data={data} kind={kind}
      taskId={taskId} beneficiaryId={beneficiaryId} say={say} resume={resume}
      offline={status === "offline-cache" || !sync.online} />
  );
}

function formatValue(lang: Lang, field: FieldKey, value: unknown) {
  if (value == null) return "";
  if (field === "category" && categories.includes(value as BeneficiaryCategory)) {
    return t(lang, categoryKey[value as BeneficiaryCategory]);
  }
  if (field === "observations") {
    return (value as Observation[]).map((observation) => (
      [obsLabel(lang, observation.code), observation.negated ? copy[lang].absent : ""].filter(Boolean).join(" ")
    )).join(", ");
  }
  if (dateFields.has(field)) return fmtDate(lang, String(value), { day: "numeric", month: "short", year: "numeric" });
  return String(value);
}

function Talk({ data, kind, taskId, beneficiaryId, say, resume, offline }: {
  data: WorkerBootstrap;
  kind?: DraftKind;
  taskId?: string;
  beneficiaryId?: string;
  /** Words already spoken to the dock ("28 bachche aaye"): replayed as the first turn. */
  say?: string;
  /** Open the most recent unfinished draft. */
  resume?: boolean;
  offline: boolean;
}) {
  const router = useRouter();
  const lang = data.me.lang;
  const words = copy[lang];
  const candidates: BeneficiaryCandidate[] = data.beneficiaries.map((candidate) => ({
    ...candidate,
    aliases: candidate.aliases ?? undefined,
    guardianName: candidate.guardianName ?? undefined,
  }));
  const task = data.tasks.find((item) => item.id === taskId && isOpenTask(item.status));
  const linkedKind = task ? (task.type === "daily_record" ? "daily_record" : "home_visit") : kind;
  const selected = candidates.find((candidate) => candidate.id === (task?.beneficiaryId ?? beneficiaryId));
  const unavailable = !!taskId && (!task || (task.type !== "daily_record" && !selected));
  // One daily record per centre per day: a colleague at the same centre may have saved it.
  const todayRecordId = data.dailyRecords.find((record) => record.recordDate === data.summary.today)?.id ?? data.summary.todayRecordId ?? undefined;
  const todayRecord = linkedKind === "daily_record" && todayRecordId ? { id: todayRecordId } : undefined;
  const [voiceMode] = useVoiceMode();
  const session = useSakhiSession({
    userId: data.me.id,
    lang,
    responseLang: data.prefs?.responseLang ?? lang,
    candidates,
    briefingSummary: {
      visitsDue: data.summary.visitsDue,
      followUps: data.summary.followUps,
      dailyPending: !data.summary.dailyRecordDone,
      overdue: data.summary.overdue,
      names: dueVisitNames(data, 3),
    },
    quiet: data.prefs?.quietMode ?? false,
    noisy: data.prefs?.noisyMode ?? false,
    handsFree: voiceMode || (data.prefs?.handsFree ?? true),
    existingDailyDates: [...data.dailyRecords.map((record) => record.recordDate), ...(data.summary.dailyRecordDone ? [data.summary.today] : [])],
    dueCandidates: data.tasks
      .filter((item) => item.beneficiaryId && (item.type === "home_visit" || item.type === "follow_up") && item.dueDate <= data.summary.today && isOpenTask(item.status))
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
      .flatMap((item) => candidates.filter((candidate) => candidate.id === item.beneficiaryId))
      .filter((candidate, index, all) => all.findIndex((other) => other.id === candidate.id) === index),
  });
  const [typed, setTyped] = useState(false);
  const [guided, setGuided] = useState(false);
  const [entry, setEntry] = useState("");
  const [editing, setEditing] = useState<FieldKey | null>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const initialized = useRef(false);
  // session.start/input/restore are recreated every render; the start-up effects
  // call them through this ref so they run once rather than on every render.
  const sessionRef = useRef(session);
  useEffect(() => {
    sessionRef.current = session;
  });
  const latestDraft = session.resumable[0];

  // Dock hand-over: replay the spoken words as the first turn, so the flow's own
  // extraction starts the right record pre-filled (read-back and confirm still apply).
  useEffect(() => {
    if (initialized.current || !say || taskId) return;
    const timer = setTimeout(() => {
      initialized.current = true;
      void sessionRef.current.input(say);
    }, 0);
    return () => clearTimeout(timer);
  }, [say, taskId]);

  useEffect(() => {
    if (initialized.current || !resume || !latestDraft) return;
    initialized.current = true;
    setEditing(null);
    sessionRef.current.restore(latestDraft);
  }, [resume, latestDraft]);

  useEffect(() => {
    if (initialized.current || !linkedKind || unavailable || (linkedKind === "daily_record" && todayRecordId) || (say && !taskId)) return;
    const timer = setTimeout(() => {
      initialized.current = true;
      void sessionRef.current.start(linkedKind, task?.id, selected?.id);
    }, 0);
    return () => clearTimeout(timer);
  }, [linkedKind, unavailable, todayRecordId, task?.id, taskId, say, selected?.id]);

  const { context, question } = session;
  const draft = context.draft ?? (context.state === "saved" ? session.savedDraft : null);
  const displayedKind = draft?.kind;
  const title = displayedKind ? t(lang, flows[displayedKind].title) : words.title;
  const visibleKeys = displayedKind ? KIND_FIELDS[displayedKind].filter((key) => key !== "beneficiaryId") : [];
  const saving = context.state === "saving";
  const saved = context.state === "saved";
  const required = displayedKind ? REQUIRED_FIELDS[displayedKind] : [];
  const complete = !!draft && !context.issues.some((issue) => issue.severity === "error");
  const showReview = ["awaiting_confirmation", "saving", "recovering"].includes(context.state) || (context.state === "paused" && complete);
  // The next job after saving: the first open task that isn't the one just done.
  const nextTask = saved ? data.tasks.find((item) => item.id !== task?.id && item.beneficiaryId && isOpenTask(item.status) && item.dueDate <= data.summary.today && (item.type === "home_visit" || item.type === "follow_up")) : undefined;
  const nextName = nextTask ? candidates.find((candidate) => candidate.id === nextTask.beneficiaryId)?.name : undefined;
  const editingField = editing ?? (guided && context.state === "clarifying" ? context.pendingField : undefined);
  const name = candidates.find((candidate) => candidate.id === draft?.fields.beneficiaryId?.value)?.name;
  const valueFor = (field: FieldKey) => field === "beneficiaryName" && name ? name : draft?.fields[field]?.value;
  const labelFor = (field: FieldKey) => FIELD_LABELS[lang][field] ?? field;
  const fields = visibleKeys.flatMap((key): EvidenceField[] => {
    const field = draft?.fields[key];
    if (!field || field.value == null) return [];
    return [{
      key,
      label: labelFor(key),
      value: formatValue(lang, key, valueFor(key)),
      confidence: field.confidence,
      manual: field.method === "manual",
      evidence: field.evidence.filter((span) => session.transcript.slice(span.start, span.end) === span.text),
    }];
  });
  const voiceState: SakhiState = session.status === "recording" || session.status === "browser" ? "listening"
    : session.status ? "processing"
      : session.speaking ? "speaking"
        : offline && context.state === "idle" ? "offline"
          : context.state;

  // Voice mode: after "Saved", go back to today, where Sakhi offers the next job.
  const speakingNow = session.speaking;
  useEffect(() => {
    if (!saved || !voiceMode || speakingNow) return;
    const timer = setTimeout(() => router.push("/w"), 1500);
    return () => clearTimeout(timer);
  }, [saved, voiceMode, speakingNow, router]);

  function openTyping() {
    session.pauseInput();
    setTyped(true);
    requestAnimationFrame(() => input.current?.focus());
  }

  function edit(field: FieldKey) {
    if (saved || saving) return;
    if (field === "observations") { openTyping(); return; }
    session.pauseInput();
    setEditing(field);
    setGuided(true);
  }

  function home() {
    if (offline) window.location.assign("/w");
    else router.push("/w");
  }

  return (
    <VoiceSession
      lang={lang}
      title={title}
      question={question || renderPrompt(data.prefs?.responseLang ?? lang, { key: "ask_intent" })}
      transcript={session.transcript}
      fields={showReview || saved ? [] : fields}
      missing={showReview || saved ? [] : required.filter((key) => !draft?.fields[key]).map((key) => ({ key, label: labelFor(key) }))}
      activeKey={context.pendingField}
      onEditField={saved || saving ? undefined : (key) => edit(key as FieldKey)}
      onClose={home}
      onRepeat={!data.prefs?.quietMode && question ? session.repeat : undefined}
      onTypeInstead={saving ? undefined : openTyping}
      voice={{
        state: voiceState,
        subscribeLevel: session.subscribeLevel,
        mode: session.handsFree ? "hands_free" : "push_to_talk",
        onPress: () => {
          if (session.status === "recording") session.stop();
          else void session.listen();
        },
        onRelease: session.stop,
        onCancel: session.status || session.speaking ? session.pauseInput : session.cancel,
      }}
    >
      {offline && <Notice tone="warning" title={t(lang, "sync.offline")}>{t(lang, "sync.offlineBody")}</Notice>}
      {unavailable && <Notice tone="warning" title={words.taskUnavailable} />}
      {task && !unavailable && !saved && <p className="text-sm text-ink-soft">{task.instructions}</p>}
      {session.notice === "mic" && session.permission === "denied" ? (
        <PermissionDenied lang={lang} onRetry={() => void session.listen()} onTypeInstead={openTyping} />
      ) : session.notice ? (
        <Notice tone={session.notice === "repeatInBrowser" || session.notice === "visualOnly" ? "info" : "warning"} title={words[session.notice]} />
      ) : null}

      {!draft && (
        <div className="grid gap-2 sm:grid-cols-3">
          {Object.entries(flows).map(([key, { title, icon: Icon }]) => (
            <Button key={key} variant="secondary" size="touch" icon={<Icon aria-hidden className="size-5" />}
              onClick={() => { setEditing(null); void session.start(key as DraftKind); }}>
              {t(lang, title)}
            </Button>
          ))}
        </div>
      )}
      {!draft && session.resumable.length > 0 && (
        <section className="grid gap-2">
          <h2 className="text-lg font-semibold">{words.resume}</h2>
          {session.resumable.map((item) => (
            <Button key={item.id} variant="secondary" size="touch" icon={<BookOpen aria-hidden className="size-5" />}
              onClick={() => { setEditing(null); session.restore(item); }}>
              {t(lang, flows[item.draft.kind].title)} · {fmtDate(lang, new Date(item.updatedAt).toISOString())}
            </Button>
          ))}
        </section>
      )}
      {!saving && !saved && (typed || offline || session.notice === "typeInstead" || session.notice === "mic") && (
        <form className="grid gap-2 rounded-md border border-line bg-surface p-4"
          onSubmit={(event) => { event.preventDefault(); if (entry.trim()) { void session.input(entry); setEntry(""); } }}>
          <Field label={words.transcript} id="voice-transcript">
            {({ id }) => <Textarea ref={input} id={id} value={entry} onChange={(event) => setEntry(event.target.value)} maxLength={2_000} rows={2} />}
          </Field>
          <Button type="submit" size="touch" disabled={!entry.trim()} className="justify-self-end">{words.send}</Button>
        </form>
      )}
      {context.state === "disambiguating" && context.pendingCandidates && (
        <DisambiguationChooser lang={lang} heardName={String(draft?.fields.beneficiaryName?.value ?? "")}
          candidates={context.pendingCandidates} onSelect={(id) => void session.send({ type: "SELECT_CANDIDATE", beneficiaryId: id })}
          onNoneOfThese={() => edit("beneficiaryName")} />
      )}
      {todayRecord && !draft && (
        <Notice tone="info" title={words.alreadyToday}
          action={<Button asChild size="touch"><Link href={recordHref("daily_record", todayRecord.id)}>{words.openToday}</Link></Button>}>
          {words.alreadyTodayBody}
        </Notice>
      )}
      {draft && !saved && !saving && !showReview && context.state !== "disambiguating" && !guided && (
        <Button variant="secondary" size="touch" className="self-start" onClick={() => { session.pauseInput(); setGuided(true); }}>
          {words.guide}
        </Button>
      )}
      {draft && guided && !saved && !saving && (
        <div className="grid gap-3 rounded-md border border-line bg-surface p-4">
          {editingField && editingField !== "beneficiaryId" && editingField !== "observations" ? (
            <ManualField key={editingField} lang={lang} field={editingField} draft={draft} candidates={candidates}
              onCommit={(value) => {
                setEditing(null);
                void session.send({ type: "MANUAL_EDIT", field: editingField, value });
              }}
              onCandidate={(id) => { setEditing(null); void session.send({ type: "SELECT_CANDIDATE", beneficiaryId: id }); }}
            />
          ) : (
            <div className="flex flex-wrap gap-2" aria-label={words.fields}>
              {visibleKeys.filter((key) => key !== "observations").map((key) => (
                <Button key={key} variant="secondary" size="touch" onClick={() => edit(key)}>{labelFor(key)}</Button>
              ))}
            </div>
          )}
        </div>
      )}
      {draft && showReview && !saved && !editing && (
        <ConfirmationCard
          lang={lang}
          title={title}
          items={fields.filter((field) => field.key !== "observations" && field.key !== "notes").map((field) => ({
            key: field.key,
            label: field.label,
            value: field.value,
            kind: countFields.has(field.key as FieldKey) ? "number" : "text",
            unit: field.key === "weightKg" ? "kg" : undefined,
          }))}
          notes={fields.filter((field) => field.key === "observations" || field.key === "notes").map((field) => field.value)}
          state={saving ? "saving" : saved ? (session.queued ? "saved_offline" : "saved") : context.state === "recovering" ? "error" : "idle"}
          errorMessage={session.error}
          onConfirm={() => { setEditing(null); void session.send({ type: "CONFIRM" }); }}
          onChange={(key) => key ? edit(key as FieldKey) : setGuided(true)}
        />
      )}
      {saved && (
        <section className="grid gap-3 rounded-[18px] border border-line bg-surface p-4" role="status">
          <p className="flex items-center gap-2 text-lg font-semibold text-success">
            <CheckCircle2 aria-hidden className="size-6 shrink-0" />{session.queued ? words.savedOffline : words.saved}
          </p>
          {nextTask && nextName && (
            <Button asChild size="touch" icon={<ArrowRight aria-hidden className="size-5" />}>
              <Link href={`/w/talk?${new URLSearchParams({ kind: "visit", taskId: nextTask.id, beneficiaryId: nextTask.beneficiaryId! })}`}>{words.nextUp}: {nextName}</Link>
            </Button>
          )}
          <div className="flex flex-wrap gap-2">
            <Button size="touch" variant={nextTask ? "secondary" : "primary"} onClick={home}>{words.backToday}</Button>
            <Button size="touch" variant="secondary" onClick={() => {
              setEditing(null);
              setGuided(false);
              if (linkedKind) {
                if (offline) window.location.assign("/w/talk");
                else router.replace("/w/talk");
              } else session.reset();
            }}>{words.another}</Button>
          </div>
        </section>
      )}
    </VoiceSession>
  );
}

function ManualField({ lang, field, draft, candidates, onCommit, onCandidate }: {
  lang: Lang;
  field: FieldKey;
  draft: Draft;
  candidates: BeneficiaryCandidate[];
  onCommit: (value: unknown) => void;
  onCandidate: (id: string) => void;
}) {
  const initial = field === "beneficiaryName" ? draft.fields.beneficiaryId?.value : draft.fields[field]?.value;
  const child = draft.fields.category?.value === "child";
  const initialMonths = field === "ageMonths" && typeof initial === "number" ? initial : undefined;
  // Ages are entered in years (months for a baby under 2), stored in months.
  const [unit, setUnit] = useState<"years" | "months">(initialMonths != null && initialMonths < 24 && child ? "months" : "years");
  const [value, setValue] = useState(initialMonths != null && unit === "years" ? String(Math.round(initialMonths / 12)) : String(initial ?? ""));
  const [invalid, setInvalid] = useState(false);
  const words = copy[lang];
  const label = FIELD_LABELS[lang][field] ?? field;
  const numeric = countFields.has(field);
  const required = REQUIRED_FIELDS[draft.kind].includes(field);

  return (
    <form className="grid gap-2" onSubmit={(event) => {
      event.preventDefault();
      const cleaned = value.trim();
      if (field === "beneficiaryName") {
        if (!cleaned) { setInvalid(true); return; }
        onCandidate(cleaned);
        return;
      }
      if (!cleaned && !required) { onCommit(undefined); return; }
      const ascii = toAsciiDigits(cleaned);
      if (!cleaned || (numeric && !/^-?\d+(?:[.,]\d+)?$/.test(ascii))) { setInvalid(true); return; }
      const parsed = numeric ? Number(ascii.replace(",", ".")) : cleaned;
      onCommit(field === "ageMonths" && unit === "years" ? Math.round(Number(parsed) * 12) : parsed);
    }}>
      <Field label={label} id="manual-field" error={invalid ? words.invalid : undefined} required={required}>
        {({ id, describedBy }) => {
          if (field === "sex") {
            return <div role="radiogroup" aria-describedby={describedBy} className="grid grid-cols-2 gap-2">
              {(["male", "female"] as const).map((option) => (
                <button key={option} type="button" role="radio" aria-checked={value === option}
                  onClick={() => { setValue(option); setInvalid(false); }}
                  className={value === option ? "min-h-12 rounded-[12px] border border-neel bg-[#dfebdf] font-semibold text-neel" : "min-h-12 rounded-[12px] border border-line-strong bg-surface active:bg-surface-sunk"}>
                  {words[option]}
                </button>
              ))}
            </div>;
          }
          if (field === "ageMonths") {
            return <div className="flex gap-2">
              <Input id={id} inputMode="numeric" value={value} maxLength={4} aria-describedby={describedBy} className="min-w-0 flex-1"
                onChange={(event) => { setValue(event.target.value); setInvalid(false); }} />
              <select aria-label={label} value={unit} onChange={(event) => setUnit(event.target.value as "years" | "months")}
                className="min-h-12 rounded-sm border border-line-strong bg-surface px-3">
                <option value="years">{words.years}</option>
                <option value="months">{words.months}</option>
              </select>
            </div>;
          }
          if (field === "category" || field === "beneficiaryName") {
            return <select id={id} className="min-h-12 w-full rounded-sm border border-line-strong bg-surface px-3"
              value={value} onChange={(event) => { setValue(event.target.value); setInvalid(false); }} aria-describedby={describedBy}>
              <option value="">—</option>
              {field === "category" ? categories.map((category) => <option key={category} value={category}>{t(lang, categoryKey[category])}</option>) :
                candidates.map((candidate) => <option key={candidate.id} value={candidate.id}>{candidate.name} ({candidate.displayId})</option>)}
            </select>;
          }
          if (field === "notes") return <Textarea id={id} rows={3} maxLength={2_000} value={value} onChange={(event) => setValue(event.target.value)} />;
          return <Input id={id} type={dateFields.has(field) ? "date" : "text"}
            inputMode={field === "weightKg" ? "decimal" : numeric ? "numeric" : undefined}
            value={value} maxLength={120} aria-describedby={describedBy}
            onChange={(event) => { setValue(event.target.value); setInvalid(false); }} />;
        }}
      </Field>
      <Button type="submit" size="touch" className="justify-self-end">{words.continue}</Button>
    </form>
  );
}
