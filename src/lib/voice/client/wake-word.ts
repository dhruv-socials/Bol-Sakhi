/**
 * "Sakhi" wake word for Voice mode, using the browser's own speech recognition.
 *
 * Runs only while the app is open, Voice mode is on and Sakhi is asleep (the dock
 * shows "Listening for Sakhi"). Nothing is recorded or sent by this app: the
 * browser recogniser streams to its vendor (Chrome: Google) and needs internet.
 * Where it is unavailable the dock simply asks for a tap instead.
 */
import type { Lang } from "@/lib/domain/types";
import { acquireAudioFocus } from "./audio-focus";
import { ctor, TAG, type RecognitionLike } from "./browser-stt";

const WAKE = /\b(sakhi|sakhee|saki|sakhi ji)\b|सखी|सखि|சகி|சக்கி|సఖి|సఖీ/i;

export function isWakeWordAvailable(): boolean {
  return !!ctor();
}

/** True when a transcript contains the wake word. Exported for tests. */
export function hasWakeWord(text: string): boolean {
  return WAKE.test(text);
}

/**
 * Listens until the wake word is heard, then calls `onWake` and stops.
 * Returns a stop function. Restarts the recogniser when the browser ends it.
 */
export function listenForWakeWord(lang: Lang, onWake: () => void): () => void {
  const C = ctor();
  if (!C) return () => undefined;
  let stopped = false;
  let rec: RecognitionLike | null = null;
  let restarts = 0;
  let release: () => void = () => undefined;

  const stop = () => {
    if (stopped) return;
    stopped = true;
    release();
    try { rec?.abort(); } catch { /* ignore */ }
  };

  const begin = () => {
    if (stopped) return;
    rec = new C();
    rec.lang = TAG[lang];
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 3;
    rec.onresult = (ev) => {
      for (let i = 0; i < ev.results.length; i++) {
        const result = ev.results[i];
        for (let j = 0; j < result.length; j++) {
          if (hasWakeWord(result[j]?.transcript ?? "")) {
            stop();
            onWake();
            return;
          }
        }
      }
    };
    rec.onerror = (ev) => {
      // Permission refused or no service: give up quietly; the tap still works.
      if (ev.error === "not-allowed" || ev.error === "service-not-allowed" || ev.error === "language-not-supported") stop();
    };
    rec.onend = () => {
      if (stopped) return;
      // Chrome ends continuous sessions after a while; keep listening, but not forever.
      if (++restarts > 40) { stop(); return; }
      setTimeout(begin, 250);
    };
    try { rec.start(); } catch { stop(); }
  };

  release = acquireAudioFocus("mic", stop);
  begin();
  return stop;
}
