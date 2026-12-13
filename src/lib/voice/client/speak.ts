/**
 * Spoken prompts: cloud TTS (/api/voice/speak) → device speechSynthesis → visual read-back.
 * Half-duplex: acquiring the speaker cancels any open microphone capture (see audio-focus.ts),
 * and the worker starting to talk interrupts playback.
 */
import type { Lang } from "@/lib/domain/types";
import type { ProviderId } from "@/lib/voice/types";
import { acquireAudioFocus } from "./audio-focus";

/** cloud = server TTS first; device = speechSynthesis only (offline/data-saver); silent = never speak. */
export type SpeakMode = "cloud" | "device" | "silent";

export interface SpeakResult {
  spoken: boolean;
  via: "cloud" | "browser" | "none";
  provider?: ProviderId;
  interrupted?: boolean;
  /** Why we fell back (diagnostics). */
  fallbackReason?: string;
}

export interface SpeakOptions {
  mode?: SpeakMode;
  /** Server TTS request timeout before falling back to the device voice. */
  timeoutMs?: number;
  /** Called once playback ends (not when interrupted) — hands-free mode auto-listens here. */
  onEnd?: (r: SpeakResult) => void;
  fetchImpl?: typeof fetch;
}

export const BCP47_TAG: Record<Lang, string> = { en: "en-IN", hi: "hi-IN", ta: "ta-IN", te: "te-IN" };

/** Pick the best device voice; null when there is none for this language (never read Tamil with an English voice). */
export function pickVoice(voices: readonly Pick<SpeechSynthesisVoice, "lang" | "name" | "localService">[], lang: Lang) {
  const tag = BCP47_TAG[lang].toLowerCase();
  const norm = (v: { lang: string }) => v.lang.replace("_", "-").toLowerCase();
  const exact = voices.filter((v) => norm(v) === tag);
  if (exact.length) return exact.find((v) => v.localService) ?? exact[0];
  const sameLang = voices.filter((v) => norm(v).split("-")[0] === lang);
  if (!sameLang.length) return null;
  if (lang === "en") return sameLang.find((v) => /-(in|gb)$/.test(norm(v))) ?? sameLang[0];
  return sameLang[0];
}

function getVoices(timeoutMs = 1000): Promise<SpeechSynthesisVoice[]> {
  const synth = window.speechSynthesis;
  const now = synth.getVoices();
  if (now.length) return Promise.resolve(now);
  return new Promise((resolve) => {
    const done = () => {
      synth.removeEventListener?.("voiceschanged", done);
      resolve(synth.getVoices());
    };
    synth.addEventListener?.("voiceschanged", done);
    setTimeout(done, timeoutMs);
  });
}

export function deviceSpeechAvailable(): boolean {
  return typeof window !== "undefined" && !!window.speechSynthesis && typeof SpeechSynthesisUtterance !== "undefined";
}

export class Speaker {
  private audio?: HTMLAudioElement;
  private objectUrl?: string;
  private fetchCtrl?: AbortController;
  private releaseFocus?: () => void;
  private finishCurrent?: (r: SpeakResult) => void;
  private generation = 0;

  get speaking(): boolean {
    return !!this.finishCurrent;
  }

  /** Stop any playback immediately (the worker wants to talk). */
  interrupt() {
    this.generation++;
    this.fetchCtrl?.abort();
    if (this.audio) {
      this.audio.pause();
      this.audio.src = "";
    }
    if (deviceSpeechAvailable()) window.speechSynthesis.cancel();
    const f = this.finishCurrent;
    this.finishCurrent = undefined;
    this.cleanup();
    f?.({ spoken: false, via: "none", interrupted: true });
  }

  async speak(text: string, lang: Lang, opts: SpeakOptions = {}): Promise<SpeakResult> {
    this.interrupt();
    const mode = opts.mode ?? "cloud";
    if (mode === "silent" || !text.trim()) return { spoken: false, via: "none", fallbackReason: "silent" };
    const gen = ++this.generation;
    // Taking the speaker stops any open microphone; if the mic takes focus back we stop talking.
    this.releaseFocus = acquireAudioFocus("speaker", () => this.interrupt());

    let reason: string | undefined;
    const offline = typeof navigator !== "undefined" && navigator.onLine === false;
    if (mode === "cloud" && !offline) {
      const r = await this.playCloud(text, lang, opts, gen);
      if (gen !== this.generation) return { spoken: false, via: "none", interrupted: true };
      if (r.ok) return this.deliver(r.result, opts);
      reason = r.reason;
    } else if (offline) reason = "offline";

    const d = await this.playDevice(text, lang, gen);
    if (gen !== this.generation) return { spoken: false, via: "none", interrupted: true };
    return this.deliver({ ...d, fallbackReason: d.fallbackReason ?? reason }, opts);
  }

  private deliver(r: SpeakResult, opts: SpeakOptions): SpeakResult {
    this.cleanup();
    if (!r.interrupted) opts.onEnd?.(r);
    return r;
  }

  private async playCloud(text: string, lang: Lang, opts: SpeakOptions, gen: number): Promise<{ ok: true; result: SpeakResult } | { ok: false; reason: string }> {
    const ctrl = new AbortController();
    this.fetchCtrl = ctrl;
    const timer = setTimeout(() => ctrl.abort(), opts.timeoutMs ?? 9000);
    let res: Response;
    try {
      res = await (opts.fetchImpl ?? fetch)("/api/voice/speak", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ text, lang }),
        signal: ctrl.signal,
        credentials: "same-origin",
      });
    } catch {
      clearTimeout(timer);
      return { ok: false, reason: "network" };
    }
    if (!res.ok || !(res.headers.get("content-type") ?? "").startsWith("audio/")) {
      clearTimeout(timer);
      return { ok: false, reason: `http_${res.status}` };
    }
    let blob: Blob;
    try {
      blob = await res.blob();
    } catch {
      clearTimeout(timer);
      return { ok: false, reason: "network" };
    }
    clearTimeout(timer);
    if (gen !== this.generation) return { ok: false, reason: "interrupted" };
    const provider = (res.headers.get("x-provider") ?? undefined) as ProviderId | undefined;

    this.objectUrl = URL.createObjectURL(blob);
    const audio = new Audio(this.objectUrl);
    this.audio = audio;
    return new Promise((resolve) => {
      this.finishCurrent = (r) => resolve({ ok: true, result: r });
      const end = (r: SpeakResult | null, reason?: string) => {
        if (gen !== this.generation || !this.finishCurrent) return;
        this.finishCurrent = undefined;
        resolve(r ? { ok: true, result: r } : { ok: false, reason: reason ?? "playback" });
      };
      audio.onended = () => end({ spoken: true, via: "cloud", provider });
      audio.onerror = () => end(null, "decode_error");
      // Autoplay policies can reject play() without a user gesture → fall back to device voice.
      audio.play().catch(() => end(null, "autoplay_blocked"));
    });
  }

  private async playDevice(text: string, lang: Lang, gen: number): Promise<SpeakResult> {
    if (!deviceSpeechAvailable()) return { spoken: false, via: "none", fallbackReason: "no_speech_synthesis" };
    const voice = pickVoice(await getVoices(), lang);
    if (gen !== this.generation) return { spoken: false, via: "none", interrupted: true };
    if (!voice) return { spoken: false, via: "none", fallbackReason: "no_voice_for_language" };
    const synth = window.speechSynthesis;
    return new Promise((resolve) => {
      const u = new SpeechSynthesisUtterance(text);
      u.voice = voice as SpeechSynthesisVoice;
      u.lang = voice.lang;
      u.rate = 0.95;
      let settled = false;
      const end = (r: SpeakResult) => {
        if (settled) return;
        settled = true;
        this.finishCurrent = undefined;
        resolve(r);
      };
      this.finishCurrent = end;
      u.onend = () => end({ spoken: true, via: "browser", provider: "browser" });
      u.onerror = (ev) =>
        end(ev.error === "interrupted" || ev.error === "canceled" ? { spoken: false, via: "none", interrupted: true } : { spoken: false, via: "none", fallbackReason: ev.error });
      synth.cancel();
      synth.speak(u);
    });
  }

  private cleanup() {
    if (this.objectUrl) URL.revokeObjectURL(this.objectUrl);
    this.objectUrl = undefined;
    this.audio = undefined;
    this.fetchCtrl = undefined;
    this.releaseFocus?.();
    this.releaseFocus = undefined;
  }
}
