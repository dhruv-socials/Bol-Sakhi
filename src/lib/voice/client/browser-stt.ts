/**
 * Level-3 STT fallback: the browser's Web Speech API (webkitSpeechRecognition).
 * NOTE: on Chrome/Android this usually streams audio to the vendor's cloud, so it typically
 * REQUIRES INTERNET and is not an offline fallback. Indic support varies by device.
 */
import type { Lang } from "@/lib/domain/types";
import { acquireAudioFocus } from "./audio-focus";

export const BROWSER_STT_REQUIRES_INTERNET = true;

export type BrowserSttResult =
  | { ok: true; transcript: string; provider: "browser"; confidence?: number }
  | { ok: false; error: "unsupported" | "no_speech" | "permission_denied" | "network" | "aborted" | "timeout" | "unknown"; message: string };

export interface RecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onresult: ((ev: { resultIndex?: number; results: ArrayLike<ArrayLike<{ transcript: string; confidence: number }> & { isFinal?: boolean }> }) => void) | null;
  onerror: ((ev: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  abort(): void;
}

type RecognitionCtor = new () => RecognitionLike;

export function ctor(): RecognitionCtor | undefined {
  if (typeof window === "undefined") return undefined;
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
}

export function isBrowserSttAvailable(): boolean {
  return !!ctor();
}

export const TAG: Record<Lang, string> = { en: "en-IN", hi: "hi-IN", ta: "ta-IN", te: "te-IN" };

export function mapRecognitionError(code: string): Extract<BrowserSttResult, { ok: false }>["error"] {
  switch (code) {
    case "no-speech":
      return "no_speech";
    case "not-allowed":
    case "service-not-allowed":
      return "permission_denied";
    case "network":
      return "network";
    case "aborted":
      return "aborted";
    case "language-not-supported":
      return "unsupported";
    default:
      return "unknown";
  }
}

/** Recognise one utterance. Resolves (never rejects). */
export function recognizeOnce(lang: Lang, opts: { timeoutMs?: number; signal?: AbortSignal } = {}): Promise<BrowserSttResult> {
  const C = ctor();
  if (!C) return Promise.resolve({ ok: false, error: "unsupported", message: "Speech recognition is not available in this browser" });
  if (opts.signal?.aborted) return Promise.resolve({ ok: false, error: "aborted", message: "Cancelled" });
  return new Promise((resolve) => {
    const rec = new C();
    rec.lang = TAG[lang];
    rec.interimResults = false;
    rec.continuous = false;
    rec.maxAlternatives = 1;
    let settled = false;
    let release: () => void = () => {};
    const done = (r: BrowserSttResult) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      opts.signal?.removeEventListener("abort", onAbort);
      release();
      try {
        rec.abort();
      } catch {
        /* ignore */
      }
      resolve(r);
    };
    const timer = setTimeout(() => done({ ok: false, error: "timeout", message: "Speech recognition timed out" }), opts.timeoutMs ?? 15_000);
    const onAbort = () => done({ ok: false, error: "aborted", message: "Cancelled" });
    opts.signal?.addEventListener("abort", onAbort, { once: true });
    rec.onresult = (ev) => {
      const alt = ev.results[0]?.[0];
      const transcript = alt?.transcript?.trim() ?? "";
      done(transcript ? { ok: true, transcript, provider: "browser", confidence: alt?.confidence } : { ok: false, error: "no_speech", message: "Nothing heard" });
    };
    rec.onerror = (ev) => done({ ok: false, error: mapRecognitionError(ev.error), message: ev.error });
    rec.onend = () => done({ ok: false, error: "no_speech", message: "Nothing heard" });
    release = acquireAudioFocus("mic", () => done({ ok: false, error: "aborted", message: "Interrupted" }));
    try {
      rec.start();
    } catch (e) {
      done({ ok: false, error: "unknown", message: e instanceof Error ? e.message : "Could not start" });
    }
  });
}
