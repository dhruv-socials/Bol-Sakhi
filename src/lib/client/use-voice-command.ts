"use client";

/**
 * One spoken or typed command turn for the worker app:
 * capture -> cloud STT (-> browser STT -> typed) -> parseCommand -> act -> answer.
 *
 * Never invents a transcript, never saves data: record commands hand the words to
 * /w/talk, where the conversation flow keeps read-back and explicit confirmation.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useSpeaker } from "@/hooks/voice/useSpeaker";
import { useVoiceCapture } from "@/hooks/voice/useVoiceCapture";
import { ASSIST_DRAFT, briefing, classifyConfirmation, matchBeneficiary, parseCommand, type AssistAction, type AssistFacts, saysGoAhead, spokenOrdinal, type BeneficiaryCandidate, type Command, type Lang, type NavTarget } from "@/lib/domain";
import { api } from "@/lib/client/api";
import { DOCK_COPY, listNames, VOICE_MODE_COPY } from "@/lib/i18n/voice-commands";
import { useCurrentVoiceScreen } from "@/lib/client/voice-screen";
import { useVoiceMode } from "@/lib/client/voice-mode";
import { isWakeWordAvailable, listenForWakeWord } from "@/lib/voice/client/wake-word";
import { isBrowserSttAvailable, recognizeOnce } from "@/lib/voice/client/browser-stt";
import { transcribeAudio } from "@/lib/voice/client/transcribe-client";
import { dueVisitNames, type WorkerData } from "@/app/w/_data";
import { isWaiting, useWorkerQueue } from "@/app/w/_queue";

export type DockPhase = "idle" | "listening" | "browser" | "thinking" | "answer" | "choosing" | "typing" | "sleeping";

const PATHS: Record<NavTarget, string> = {
  home: "/w",
  tasks: "/w/tasks",
  followups: "/w/tasks?filter=followups",
  beneficiaries: "/w/beneficiaries",
  records: "/w/records",
  settings: "/w/settings",
};

const TALK_KIND = { daily_record: "daily", home_visit: "visit", register_beneficiary: "registration" } as const;

export interface VoiceCommandState {
  phase: DockPhase;
  heard: string;
  reply: string;
  /** Example phrases to show after help or an unknown command. */
  examples: boolean;
  choices: BeneficiaryCandidate[];
  /** Sakhi is reading an answer aloud. */
  speaking: boolean;
  stopSpeaking: () => void;
  subscribeLevel: (cb: (level: number) => void) => () => void;
  listen: () => Promise<void>;
  stop: () => void;
  submitText: (text: string) => Promise<void>;
  choose: (id: string) => void;
  openTyping: () => void;
  dismiss: () => void;
  /** Voice mode: the app is driven hands-free (listen after every answer). */
  voiceMode: boolean;
  setVoiceMode: (on: boolean) => Promise<void>;
  /** The browser can listen for "Sakhi" while asleep. */
  wakeWord: boolean;
}

export function useVoiceCommand({ data, online, refresh }: { data: WorkerData; online: boolean; refresh: () => Promise<void> }): VoiceCommandState {
  const router = useRouter();
  const capture = useVoiceCapture();
  const { speak, interrupt, speaking } = useSpeaker();
  const [phase, setPhase] = useState<DockPhase>("idle");
  const [heard, setHeard] = useState("");
  const [reply, setReply] = useState("");
  const [examples, setExamples] = useState(false);
  const [choices, setChoices] = useState<BeneficiaryCandidate[]>([]);
  const turn = useRef<AbortController | null>(null);
  const lastReply = useRef("");
  const pathname = usePathname();
  const queue = useWorkerQueue(data.me.id);
  const pendingSync = queue?.rows.filter(isWaiting).length ?? 0;
  const screen = useCurrentVoiceScreen();
  const [voiceMode, setVoiceModeState] = useVoiceMode();
  const loop = useRef(voiceMode);
  loop.current = voiceMode;
  const misses = useRef(0);
  /** Voice mode: listen again once the screen we moved to has opened. */
  const listenAfterMove = useRef(false);
  const startedOnce = useRef(false);
  const [wakeWord] = useState(() => typeof window !== "undefined" && isWakeWordAvailable());

  const lang: Lang = data.me.lang;
  const responseLang: Lang = data.prefs?.responseLang ?? lang;
  const quiet = data.prefs?.quietMode ?? false;

  const go = useCallback((href: string) => {
    if (online) router.push(href);
    else window.location.assign(href);
  }, [online, router]);

  const answer = useCallback(async (text: string, opts: { examples?: boolean; speakIn?: Lang; keepOpen?: boolean } = {}) => {
    lastReply.current = text;
    setReply(text);
    setExamples(!!opts.examples);
    setPhase("answer");
    if (!quiet) await speak(text, opts.speakIn ?? responseLang).catch(() => undefined);
    // Voice mode keeps the conversation going without a tap.
    if (loop.current && !opts.keepOpen) void listenRef.current?.();
  }, [quiet, responseLang, speak]);
  const listenRef = useRef<(() => Promise<void>) | null>(null);

  const candidates: BeneficiaryCandidate[] = data.beneficiaries.map((b) => ({
    ...b,
    aliases: b.aliases ?? undefined,
    guardianName: b.guardianName ?? undefined,
  }));

  /** Moving to another screen: the new screen announces itself in Voice mode. */
  function navigate(text: string, href: string) {
    setReply(text);
    setPhase("answer");
    listenAfterMove.current = loop.current;
    go(href);
    setTimeout(() => setPhase((p) => (p === "answer" ? "idle" : p)), 600);
  }

  /** Screen-level words first: "first"/"doosra", "yes"/"start"/"agla". Returns true when handled. */
  async function actOnScreen(said: string): Promise<boolean> {
    if (!screen) return false;
    const vm = VOICE_MODE_COPY[responseLang];
    const position = spokenOrdinal(said);
    if (position >= 0 && screen.items) {
      const item = screen.items[position];
      if (item) navigate(DOCK_COPY[responseLang].opening(item.name), item.href);
      else await answer(vm.noItem);
      return true;
    }
    const yes = classifyConfirmation(said, lang) === "confirm" || saysGoAhead(said);
    if (yes) {
      if (screen.primary) navigate(DOCK_COPY[responseLang].opening(screen.primary.label), screen.primary.href);
      else await answer(vm.noNext);
      return true;
    }
    return false;
  }

  async function act(command: Command) {
    const copy = DOCK_COPY[responseLang];
    const vm = VOICE_MODE_COPY[responseLang];
    switch (command.kind) {
      case "go":
        navigate(copy.opening(copy.places[command.to]), PATHS[command.to]);
        return;
      case "back":
        setReply(vm.goingBack);
        setPhase("answer");
        listenAfterMove.current = loop.current;
        router.back();
        setTimeout(() => setPhase((p) => (p === "answer" ? "idle" : p)), 600);
        return;
      case "voice_mode":
        await setVoiceMode(command.on);
        return;
      case "noisy":
        try {
          await api("/api/me/preferences", { method: "PUT", json: { noisyMode: command.on } });
          await refresh();
          await answer(command.on ? vm.noisyOn : vm.noisyOff);
        } catch {
          await answer(copy.failed);
        }
        return;
      case "sleep":
        if (!loop.current) { dismiss(); return; }
        await answer(vm.sleepNow, { keepOpen: true });
        sleep();
        return;
      case "wake":
        await answer(vm.awake, { keepOpen: !loop.current });
        if (!loop.current) void listen();
        return;
      case "describe":
        await answer(screen ? screen.summary : vm.nothingToRead);
        return;
      case "open_beneficiary":
        if (command.match.kind === "unique") {
          navigate(copy.opening(command.match.candidate.name), `/w/beneficiaries/${command.match.candidate.id}`);
        } else {
          setChoices(command.match.candidates);
          const text = copy.whichOne(command.match.candidates[0]?.name.split(" ")[0] ?? "");
          lastReply.current = text;
          setReply(text);
          setPhase("choosing");
          if (!quiet) await speak(text, responseLang).catch(() => undefined);
          if (loop.current) void listen();
        }
        return;
      case "start":
        navigate(copy.starting, `/w/talk?${new URLSearchParams({ kind: TALK_KIND[command.draft], say: command.seed })}`);
        return;
      case "resume":
        navigate(copy.resuming, "/w/talk?resume=1");
        return;
      case "briefing":
        await answer(briefing(responseLang, {
          visitsDue: data.summary.visitsDue,
          followUps: data.summary.followUps,
          dailyPending: !data.summary.dailyRecordDone,
          overdue: data.summary.overdue,
          names: dueVisitNames(data, 3),
        }));
        return;
      case "who_to_visit": {
        const names = dueVisitNames(data);
        await answer(names.length ? copy.visitsIntro(names.length, listNames(responseLang, names)) : copy.noVisits);
        return;
      }
      case "repeat":
        await answer(lastReply.current || copy.nothingToRepeat);
        return;
      case "set_language":
        try {
          await api("/api/me/preferences", { method: "PUT", json: { uiLang: command.lang, responseLang: command.lang } });
          await refresh();
          await answer(DOCK_COPY[command.lang].languageSet, { speakIn: command.lang });
        } catch {
          await answer(copy.failed);
        }
        return;
      case "quiet":
        try {
          await api("/api/me/preferences", { method: "PUT", json: { quietMode: command.on } });
          await refresh();
          const text = command.on ? copy.quietOn : copy.quietOff;
          lastReply.current = text;
          setReply(text);
          setExamples(false);
          setPhase("answer");
          if (!command.on) await speak(text, responseLang).catch(() => undefined);
          if (loop.current) void listen();
        } catch {
          await answer(copy.failed);
        }
        return;
      case "help":
        await answer(copy.help, { examples: true });
        return;
      case "unknown":
        await answer(copy.unknown, { examples: true });
        return;
    }
  }

  async function handle(text: string, signal: AbortSignal) {
    const said = text.trim().slice(0, 500);
    if (!said || signal.aborted) return;
    setHeard(said);
    setChoices([]);
    setPhase("thinking");
    misses.current = 0;
    // What was said is read as a command first ("काम शुरू करो" opens tasks,
    // "naya registration shuru karo" starts a registration). Only when it is not a
    // command do the screen words apply: "first"/"doosra", "yes"/"agla".
    const command = parseCommand(said, { lang, today: data.summary.today, candidates });
    if (command.kind === "unknown" && await actOnScreen(said)) return;
    if (command.kind !== "unknown") { await act(command); return; }
    // Not in the built-in grammar: Sakhi's assistant layer works out what was meant.
    const helped = online ? await assist(said, signal) : null;
    if (signal.aborted) return;
    if (!helped) { await act({ kind: "unknown" }); return; }
    if ("say" in helped) { await answer(helped.say || DOCK_COPY[responseLang].unknown, { examples: !helped.say }); return; }
    if ("pick" in helped) {
      const item = screen?.items?.[helped.pick];
      if (item) navigate(DOCK_COPY[responseLang].opening(item.name), item.href);
      else await answer(VOICE_MODE_COPY[responseLang].noItem);
      return;
    }
    await act(helped);
  }

  /** What the assistant layer may know: the worker's own day, in numbers and names. */
  function facts(): AssistFacts {
    const due = dueVisitNames(data, 10);
    const count = (c: string) => data.beneficiaries.filter((b) => b.category === c).length;
    return {
      today: data.summary.today,
      screen: pathname,
      screenItems: (screen?.items ?? []).slice(0, 20).map((i) => i.name),
      visitsDue: data.summary.visitsDue,
      dueNames: due,
      followUps: data.summary.followUps,
      overdue: data.summary.overdue,
      dailyRecordDone: data.summary.dailyRecordDone,
      peopleRegistered: data.beneficiaries.length,
      children: count("child"),
      pregnant: count("pregnant"),
      lactating: count("lactating"),
      recordsWaitingToSync: pendingSync,
      draftInProgress: false,
      quietMode: quiet,
      noisyMode: data.prefs?.noisyMode ?? false,
      language: responseLang,
    };
  }

  /**
   * Reasoning layer for free-form requests ("let's finish today's visits", "how many
   * children are registered?"). The server checks the action against the worker's
   * permissions and the facts; here it becomes a command, a screen pick or a reply.
   */
  async function assist(said: string, signal: AbortSignal): Promise<Command | { say: string } | { pick: number } | null> {
    try {
      const response = await fetch("/api/voice/assist", {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        signal: AbortSignal.any([signal, AbortSignal.timeout(7_000)]),
        body: JSON.stringify({ transcript: said, lang: responseLang, facts: facts() }),
      });
      if (!response.ok) return null;
      const result = await response.json() as { used?: boolean; action?: AssistAction };
      const a = result.used ? result.action : undefined;
      if (!a) return null;
      const draft = ASSIST_DRAFT[a.action];
      if (draft) return { kind: "start", draft, seed: said };
      switch (a.action) {
        case "navigate": return { kind: "go", to: a.target as NavTarget };
        case "open_person": {
          const match = matchBeneficiary(a.target ?? "", candidates);
          return match.kind === "none" ? { say: VOICE_MODE_COPY[responseLang].notFound(a.target ?? "") } : { kind: "open_beneficiary", match };
        }
        case "continue_draft": return { kind: "resume" };
        case "pick_item": return { pick: Number(a.target) - 1 };
        case "back": case "briefing": case "who_to_visit": case "describe": case "repeat": case "help": case "sleep":
          return { kind: a.action };
        case "set_language": return { kind: "set_language", lang: a.target as Lang };
        case "quiet_on": case "quiet_off": return { kind: "quiet", on: a.action === "quiet_on" };
        case "noisy_on": case "noisy_off": return { kind: "noisy", on: a.action === "noisy_on" };
        case "voice_mode_off": return { kind: "voice_mode", on: false };
        default: return { say: a.reply };
      }
    } catch {
      return null;
    }
  }

  function begin() {
    turn.current?.abort();
    capture.cancel();
    interrupt();
    const controller = new AbortController();
    turn.current = controller;
    return controller.signal;
  }

  async function listen() {
    const signal = begin();
    setHeard("");
    setReply("");
    setExamples(false);
    setChoices([]);
    if (!online) {
      setReply(DOCK_COPY[responseLang].offline);
      setPhase("typing");
      return;
    }
    setPhase("listening");
    const result = await capture.start({ mode: "hands_free", noisy: data.prefs?.noisyMode ?? false });
    if (signal.aborted) return;
    if (result.kind === "cancelled") { setPhase("idle"); return; }
    if (result.kind === "error" && result.error === "permission_denied") {
      setReply(DOCK_COPY[responseLang].micDenied);
      setPhase("typing");
      return;
    }
    if (result.kind === "no_speech") {
      if (loop.current) {
        // Quiet for a while: go to sleep until "Sakhi" or a tap.
        if (++misses.current >= 2) sleep();
        else void listen();
        return;
      }
      setReply(DOCK_COPY[responseLang].sttFailed);
      setPhase("answer");
      return;
    }
    if (result.kind === "audio") {
      setPhase("thinking");
      const reading = await transcribeAudio(result.blob, lang, { signal, durationMs: result.durationMs });
      if (signal.aborted) return;
      if (reading.ok && reading.transcript.trim()) {
        await handle(reading.transcript, signal);
        return;
      }
    }
    // Cloud speech failed: ask once more through the browser recogniser, then fall back to typing.
    if (isBrowserSttAvailable()) {
      setPhase("browser");
      const reading = await recognizeOnce(lang, { signal });
      if (signal.aborted) return;
      if (reading.ok) {
        await handle(reading.transcript, signal);
        return;
      }
    }
    setReply(DOCK_COPY[responseLang].sttFailed);
    setPhase("typing");
  }

  function sleep() {
    begin();
    misses.current = 0;
    setPhase("sleeping");
  }

  async function setVoiceMode(on: boolean) {
    const vm = VOICE_MODE_COPY[responseLang];
    setVoiceModeState(on);
    loop.current = on;
    startedOnce.current = true; // the confirmation below already starts listening
    await answer(on ? vm.turnedOn : vm.turnedOff);
    if (!on) setTimeout(() => setPhase((p) => (p === "answer" ? "idle" : p)), 1500);
  }

  async function submitText(text: string) {
    const signal = begin();
    await handle(text, signal);
  }

  function choose(id: string) {
    const person = choices.find((c) => c.id === id);
    if (!person) return;
    setChoices([]);
    setReply(DOCK_COPY[responseLang].opening(person.name));
    go(`/w/beneficiaries/${id}`);
    setTimeout(() => setPhase("idle"), 600);
  }

  function openTyping() {
    begin();
    setPhase("typing");
  }

  function dismiss() {
    begin();
    setPhase(loop.current ? "sleeping" : "idle");
    setHeard("");
    setReply("");
    setChoices([]);
    setExamples(false);
  }

  listenRef.current = listen;

  // Voice mode: nothing is read out on arrival. Once a spoken command has opened
  // the next screen, Sakhi simply listens for the next instruction.
  useEffect(() => {
    if (!listenAfterMove.current || !voiceMode) return;
    listenAfterMove.current = false;
    const timer = setTimeout(() => void listenRef.current?.(), 350);
    return () => clearTimeout(timer);
  }, [pathname, voiceMode]);

  // Voice mode on when the app (or this part of it) opens: wait for an instruction.
  useEffect(() => {
    if (startedOnce.current || !voiceMode) return;
    startedOnce.current = true;
    const timer = setTimeout(() => void listenRef.current?.(), 600);
    return () => clearTimeout(timer);
  }, [voiceMode]);

  // Only while the app is on screen: never listen in the background.
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const update = () => setVisible(document.visibilityState === "visible");
    update();
    document.addEventListener("visibilitychange", update);
    return () => document.removeEventListener("visibilitychange", update);
  }, []);

  /** Heard "Sakhi": act on what followed her name, or chime and listen for the request. */
  const woken = useRef<(rest: string) => void>(() => undefined);
  woken.current = (rest: string) => {
    misses.current = 0;
    if (rest.trim().split(/\s+/).length >= 2) {
      setHeard(rest);
      void submitText(rest);
      return;
    }
    chime();
    // Give the browser recogniser a moment to let go of the microphone.
    setTimeout(() => void listenRef.current?.(), 250);
  };

  // Not already listening: listen for "Sakhi" (browser recogniser).
  useEffect(() => {
    if ((phase !== "sleeping" && phase !== "idle") || !voiceMode || !online || !wakeWord || !visible) return;
    return listenForWakeWord(lang, (rest) => woken.current(rest));
  }, [phase, voiceMode, online, wakeWord, lang, visible]);

  return {
    phase, heard, reply, examples, choices, speaking, stopSpeaking: interrupt,
    subscribeLevel: capture.subscribeLevel,
    listen, stop: capture.stop, submitText, choose, openTyping, dismiss,
    voiceMode, setVoiceMode, wakeWord,
  };
}

/** A short two-note "I'm listening" sound, much faster than a spoken reply. */
function chime() {
  try {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    const gain = ctx.createGain();
    gain.connect(ctx.destination);
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.22);
    [660, 880].forEach((hz, i) => {
      const osc = ctx.createOscillator();
      osc.frequency.value = hz;
      osc.connect(gain);
      osc.start(ctx.currentTime + i * 0.09);
      osc.stop(ctx.currentTime + 0.09 + i * 0.09);
    });
    setTimeout(() => void ctx.close(), 400);
  } catch { /* sound is optional */ }
}
