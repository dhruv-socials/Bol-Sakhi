"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useSpeaker } from "@/hooks/voice/useSpeaker";
import { useVoiceCapture } from "@/hooks/voice/useVoiceCapture";
import { todayIST } from "@/lib/dates";
import { briefing, classifyConfirmation, DEFAULT_LIMITS, extract, initialContext, renderPrompt, step } from "@/lib/domain";
import type { BeneficiaryCandidate, BriefingSummary, Draft, DraftKind, ExtractionResult, FlowContext, FlowEvent, Lang } from "@/lib/domain";
import { localDb, type StoredDraft } from "@/lib/offline/db";
import { submit } from "@/lib/offline/sync";
import { recognizeOnce, isBrowserSttAvailable } from "@/lib/voice/client/browser-stt";
import { transcribeAudio } from "@/lib/voice/client/transcribe-client";
import { draftToOp } from "./draft-to-op";

interface SessionOptions {
  userId: string;
  lang: Lang;
  responseLang: Lang;
  candidates: BeneficiaryCandidate[];
  briefingSummary: BriefingSummary;
  quiet: boolean;
  noisy: boolean;
  handsFree: boolean;
  /** Dates that already have a daily record (no duplicates). */
  existingDailyDates: string[];
  /** People whose visit is due today or earlier, most urgent first. */
  dueCandidates: BeneficiaryCandidate[];
}

type TurnStatus = "recording" | "transcribing" | "browser" | "interpreting" | null;
type SessionNotice = "mic" | "repeatInBrowser" | "typeInstead" | "visualOnly" | "draftUnavailable" | null;

const destination = {
  tasks: "/w/tasks",
  followups: "/w/tasks?filter=followups",
  home: "/w",
  briefing: "/w?briefing=1",
} as const;

function warrantsAssist(extraction: ExtractionResult, ctx: FlowContext) {
  if (ctx.state === "disambiguating" || ctx.state === "awaiting_confirmation" || ctx.state === "recovering") return false;
  const control = classifyConfirmation(extraction.transcript, ctx.lang);
  if (control === "confirm" || control === "cancel" || control === "repeat") return false;
  if (["briefing", "show_tasks", "show_followups", "stop", "resume", "deny"].includes(extraction.intent)) return false;
  if (ctx.pendingField && extraction.fields[ctx.pendingField]) return false;
  return extraction.intent === "unknown" || extraction.unassignedNumbers.length > 0 ||
    extraction.intentConfidence < 0.65 || Object.values(extraction.fields).some((field) => field && field.confidence < 0.65);
}

async function refine(extraction: ExtractionResult, lang: Lang, signal: AbortSignal): Promise<ExtractionResult> {
  try {
    const response = await fetch("/api/voice/interpret", {
      method: "POST",
      credentials: "same-origin",
      headers: { "content-type": "application/json" },
      signal: AbortSignal.any([signal, AbortSignal.timeout(5_000)]),
      body: JSON.stringify({ transcript: extraction.transcript, lang, deterministic: extraction }),
    });
    if (!response.ok) return extraction;
    const result = await response.json() as { used: boolean; refined?: Partial<ExtractionResult> };
    if (!result.used || !result.refined) return extraction;
    const { fields = {}, observations = [], intent, intentConfidence } = result.refined;
    const added = Object.fromEntries(Object.entries(fields).filter(([key, field]) => (
      !extraction.fields[key as keyof ExtractionResult["fields"]] && field?.evidence.length
    ))) as ExtractionResult["fields"];
    const assistedObservations = observations.filter((item) => !extraction.observations.some((existing) => existing.code === item.code));
    const assistedIntent = extraction.intent === "unknown" && intent && intent !== "unknown";
    if (!assistedIntent && Object.keys(added).length === 0 && assistedObservations.length === 0) return extraction;
    return {
      ...extraction,
      intent: assistedIntent ? intent : extraction.intent,
      intentConfidence: assistedIntent ? (intentConfidence ?? 0.65) : extraction.intentConfidence,
      fields: { ...extraction.fields, ...added },
      observations: [...extraction.observations, ...assistedObservations],
      unassignedNumbers: extraction.unassignedNumbers.filter((number) => !Object.values(added).some((field) =>
        field?.evidence.some((span) => span.start <= number.evidence.start && span.end >= number.evidence.end),
      )),
      method: "llm",
    };
  } catch {
    return extraction;
  }
}

export function useSakhiSession(options: SessionOptions) {
  const { userId, lang, responseLang, candidates, quiet, noisy } = options;
  const handsFree = options.handsFree && !noisy && !quiet;
  const router = useRouter();
  const { start: capture, stop, cancel: cancelCapture, permission, subscribeLevel } = useVoiceCapture();
  const { speak, interrupt, speaking } = useSpeaker();
  const [context, setContext] = useState(() => initialContext(lang, noisy ? "guided" : "conversational"));
  const current = useRef(context);
  const turn = useRef<AbortController | null>(null);
  const recording = useRef(false);
  const autoListen = useRef(false);
  const activeTask = useRef<string | undefined>(undefined);
  const [status, setStatus] = useState<TurnStatus>(null);
  const [notice, setNotice] = useState<SessionNotice>(null);
  const [error, setError] = useState<string | undefined>();
  const [transcript, setTranscript] = useState("");
  const [resumable, setResumable] = useState<StoredDraft[]>([]);
  const [savedDraft, setSavedDraft] = useState<Draft | null>(null);
  const [queued, setQueued] = useState(false);
  const [question, setQuestion] = useState("");

  useEffect(() => {
    let mounted = true;
    void localDb().drafts.where("userId").equals(userId).toArray().then((drafts) => {
      if (mounted) setResumable(drafts.sort((a, b) => b.updatedAt - a.updatedAt));
    }).catch(() => { if (mounted) setNotice("draftUnavailable"); });
    return () => {
      mounted = false;
      turn.current?.abort();
      cancelCapture();
      interrupt();
    };
  }, [userId, cancelCapture, interrupt]);

  function beginTurn() {
    turn.current?.abort();
    cancelCapture();
    interrupt();
    setStatus(null);
    const controller = new AbortController();
    turn.current = controller;
    return controller.signal;
  }

  function pauseInput() {
    if (current.current.state === "saving") return;
    autoListen.current = false;
    beginTurn();
  }

  async function send(event: FlowEvent, signal?: AbortSignal) {
    if (current.current.state === "saving" && event.type !== "SAVE_OK" && event.type !== "SAVE_FAILED") return;
    const live = signal ?? beginTurn();
    if (live.aborted) return;
    const today = todayIST();
    const next = step({ ...current.current, lang }, event, {
      candidates,
      responseLang,
      limits: DEFAULT_LIMITS,
      today,
      existingDailyDates: options.existingDailyDates,
      dueCandidates: options.dueCandidates,
      newId: () => crypto.randomUUID(),
      now: () => new Date().toISOString(),
    });
    current.current = next.ctx;
    setContext(next.ctx);
    if (event.type !== "SAVE_FAILED") setError(undefined);
    const taskId = activeTask.current;
    const prompt = next.effects.findLast((effect) => effect.type === "speak");
    if (prompt?.type === "speak") setQuestion(renderPrompt(responseLang, prompt.prompt));

    for (const effect of next.effects) {
      switch (effect.type) {
        case "persist_draft": {
          const row: StoredDraft = {
            id: effect.draft.id,
            userId,
            draft: effect.draft,
            taskId,
            flowState: next.ctx.state,
            updatedAt: Date.now(),
          };
          try {
            await localDb().drafts.put(row);
            if (!live.aborted) setResumable((drafts) => [row, ...drafts.filter((draft) => draft.id !== row.id)]);
          } catch {
            if (!live.aborted) setNotice("draftUnavailable");
          }
          break;
        }
        case "clear_draft":
          try {
            await localDb().drafts.delete(effect.draftId);
            if (!live.aborted) setResumable((drafts) => drafts.filter((draft) => draft.id !== effect.draftId));
          } catch {
            if (!live.aborted) setNotice("draftUnavailable");
          }
          break;
        case "save": {
          try {
            const { op, label } = draftToOp(effect.draft, today, { taskId });
            const saved = await submit(op, label);
            if (saved.result?.error) throw new Error(saved.result.error.message);
            if (live.aborted) {
              await localDb().drafts.delete(effect.draft.id).catch(() => undefined);
              return;
            }
            setSavedDraft(effect.draft);
            setQueued(saved.queued);
            // The worker data provider refreshes itself after every sync.
            await send({ type: "SAVE_OK", offline: saved.queued }, live);
          } catch (failure) {
            if (live.aborted) return;
            const reason = failure instanceof Error ? failure.message : "";
            setError(reason);
            await send({ type: "SAVE_FAILED", reason }, live);
          }
          break;
        }
        case "speak":
          if (!quiet && !live.aborted) {
            const result = await speak(renderPrompt(responseLang, effect.prompt), responseLang);
            if (!live.aborted && !result.spoken && !result.interrupted) setNotice((previous) => previous ?? "visualOnly");
          }
          break;
        case "listen":
          if (handsFree && autoListen.current && !live.aborted && !recording.current) void listen();
          break;
        case "navigate":
          if (effect.to === "briefing" && !live.aborted) {
            const summary = briefing(responseLang, options.briefingSummary);
            setQuestion(summary);
            if (!quiet) await speak(summary, responseLang);
          }
          if (!live.aborted) {
            if (navigator.onLine) router.push(destination[effect.to]);
            else window.location.assign(destination[effect.to]);
          }
          break;
        case "haptic":
          if (!live.aborted) navigator.vibrate?.(effect.pattern === "tick" ? 15 : effect.pattern === "success" ? [25, 40, 25] : 45);
          break;
      }
    }
  }

  async function acceptText(text: string, signal: AbortSignal) {
    const heard = text.trim().slice(0, 2_000);
    if (!heard || signal.aborted) return;
    setTranscript(heard);
    const ctx = current.current;
    let extraction = extract(heard, { lang, today: todayIST(), expecting: ctx.pendingField, draftKind: ctx.draft?.kind });
    if (!ctx.draft && extraction.intent === "resume" && resumable.length) {
      activeTask.current = resumable[0].taskId;
      await send({ type: "RESUME", draft: resumable[0].draft }, signal);
      return;
    }
    if (navigator.onLine && warrantsAssist(extraction, ctx)) {
      setStatus("interpreting");
      extraction = await refine(extraction, lang, signal);
    }
    if (signal.aborted) return;
    setStatus(null);
    await send({ type: "UTTERANCE", extraction }, signal);
  }

  async function listen() {
    if (current.current.state === "saving" || recording.current) return;
    const signal = beginTurn();
    setNotice(null);
    autoListen.current = handsFree;
    recording.current = true;
    setStatus("recording");
    let result;
    try {
      result = await capture({ mode: handsFree ? "hands_free" : "push_to_talk", noisy });
    } finally {
      recording.current = false;
    }
    if (signal.aborted) return;
    setStatus(null);
    if (result.kind === "cancelled") return;
    if (result.kind === "no_speech") {
      await send({ type: "SILENCE" }, signal);
      return;
    }
    if (result.kind === "audio") {
      setStatus("transcribing");
      const reading = await transcribeAudio(result.blob, lang, { signal, durationMs: result.durationMs });
      if (signal.aborted) return;
      if (reading.ok && reading.transcript.trim()) {
        await acceptText(reading.transcript, signal);
        return;
      }
    }
    const denied = result.kind === "error" && result.error === "permission_denied";
    if (!denied && navigator.onLine && isBrowserSttAvailable()) {
      setNotice("repeatInBrowser");
      setStatus("browser");
      const reading = await recognizeOnce(lang, { signal });
      if (signal.aborted) return;
      if (reading.ok) {
        setNotice(null);
        await acceptText(reading.transcript, signal);
        return;
      }
    }
    autoListen.current = false;
    setStatus(null);
    setNotice(result.kind === "error" ? "mic" : "typeInstead");
    await send({ type: "STT_FAILED" }, signal);
  }

  async function start(kind: DraftKind, taskId?: string, beneficiaryId?: string) {
    if (current.current.state === "saving") return;
    // Hands-free (Voice mode): answer the first question without tapping.
    autoListen.current = handsFree;
    const signal = beginTurn();
    activeTask.current = taskId;
    setTranscript("");
    setSavedDraft(null);
    current.current = initialContext(lang, noisy ? "guided" : "conversational");
    if (!beneficiaryId || kind !== "home_visit") {
      await send({ type: "START", kind }, signal);
      return;
    }
    // Preselect an assigned beneficiary for a linked task before presenting a question.
    const now = new Date().toISOString();
    const draft: Draft = { id: crypto.randomUUID(), kind, fields: {}, turns: [], createdAt: now, updatedAt: now };
    current.current = { ...current.current, draft };
    await send({ type: "SELECT_CANDIDATE", beneficiaryId }, signal);
  }

  function restore(row: StoredDraft) {
    if (current.current.state === "saving") return;
    autoListen.current = false;
    activeTask.current = row.taskId;
    setSavedDraft(null);
    setTranscript(row.draft.turns.findLast((entry) => entry.method !== "manual")?.transcript ?? "");
    void send({ type: "RESUME", draft: row.draft });
  }

  return {
    context,
    question,
    status,
    notice,
    error,
    transcript,
    resumable,
    savedDraft,
    queued,
    permission,
    subscribeLevel,
    speaking,
    handsFree,
    start,
    restore,
    reset: () => {
      if (current.current.state === "saving") return;
      activeTask.current = undefined;
      autoListen.current = false;
      setQuestion("");
      setTranscript("");
      setSavedDraft(null);
      setNotice(null);
      void send({ type: "RESET" });
    },
    listen,
    stop: () => { if (recording.current) stop(); },
    pauseInput,
    cancel: () => {
      autoListen.current = false;
      void send({ type: "CANCEL" });
    },
    input: (value: string) => {
      if (current.current.state === "saving") return;
      autoListen.current = false;
      setNotice(null);
      return acceptText(value, beginTurn());
    },
    repeat: () => {
      if (current.current.state !== "saving" && question && !quiet) {
        pauseInput();
        void speak(question, responseLang);
      }
    },
    send,
  };
}
