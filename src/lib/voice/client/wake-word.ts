/**
 * "Sakhi" wake word for Voice mode, using the browser's own speech recognition.
 *
 * Runs only while the app is open and visible, Voice mode is on and Sakhi is not
 * already listening. Nothing is recorded or sent by this app: the browser
 * recogniser streams to its vendor (Chrome: Google) and needs internet.
 * Where it is unavailable the dock simply asks for a tap instead.
 */
import type { Lang } from "@/lib/domain/types";
import { findWake } from "@/lib/domain/wake";
import { acquireAudioFocus, audioFocusOwner } from "./audio-focus";
import { ctor, TAG, type RecognitionLike } from "./browser-stt";

export { hasWakeWord } from "@/lib/domain/wake";

export function isWakeWordAvailable(): boolean {
  return !!ctor();
}

/**
 * Listens until the wake word is heard, then calls `onWake` with whatever was
 * said after it ("Sakhi, go to profile" → "go to profile") and stops.
 *
 * Keeps itself alive: Chrome ends recognition after some silence, and Sakhi's
 * own speech takes the microphone away; both just pause the listener, which
 * starts again as soon as it can. Returns a stop function.
 */
export function listenForWakeWord(lang: Lang, onWake: (rest: string) => void): () => void {
  const C = ctor();
  if (!C) return () => undefined;
  let stopped = false;
  let rec: RecognitionLike | null = null;
  let quickEnds = 0;
  let startedAt = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let release: () => void = () => undefined;
  /** "Sakhi" heard in an unfinished phrase: wait briefly for the rest of the request. */
  let pending: { rest: string; at: number } | null = null;

  const later = (fn: () => void, ms: number) => {
    clearTimeout(timer);
    timer = setTimeout(fn, ms);
  };

  const stop = () => {
    if (stopped) return;
    stopped = true;
    clearTimeout(timer);
    release();
    try { rec?.abort(); } catch { /* ignore */ }
  };

  const fire = (rest: string) => {
    stop();
    onWake(rest);
  };

  /** Someone else (Sakhi speaking, a recording) took the microphone: wait, then resume. */
  const pause = () => {
    release = () => undefined;
    try { rec?.abort(); } catch { /* ignore */ }
    rec = null;
    const retry = () => {
      if (stopped) return;
      if (audioFocusOwner()) later(retry, 700);
      else begin();
    };
    later(retry, 700);
  };

  const begin = () => {
    if (stopped) return;
    release = acquireAudioFocus("mic", pause);
    const r = new C();
    rec = r;
    r.lang = TAG[lang];
    r.continuous = true;
    r.interimResults = true;
    r.maxAlternatives = 3;
    r.onresult = (ev) => {
      if (rec !== r) return;
      for (let i = ev.resultIndex ?? 0; i < ev.results.length; i++) {
        const result = ev.results[i];
        for (let j = 0; j < result.length; j++) {
          const hit = findWake(result[j]?.transcript ?? "");
          if (!hit) continue;
          // A finished phrase, or a request already said after the name: act now.
          if (result.isFinal || hit.rest.split(" ").length >= 3) { fire(hit.rest); return; }
          // Only the name so far: give the worker a moment to carry on talking.
          pending = { rest: hit.rest, at: Date.now() };
          later(() => { if (pending) fire(pending.rest); }, 900);
          return;
        }
      }
    };
    r.onerror = (ev) => {
      // Permission refused or no service: give up quietly; the tap still works.
      if (ev.error === "not-allowed" || ev.error === "service-not-allowed" || ev.error === "language-not-supported") stop();
    };
    r.onend = () => {
      if (stopped || rec !== r) return;
      if (pending) { fire(pending.rest); return; }
      // Chrome ends continuous sessions after a few seconds of silence: start again.
      // Back off only when it keeps failing immediately (no network, busy mic).
      quickEnds = Date.now() - startedAt < 1500 ? quickEnds + 1 : 0;
      release();
      later(begin, quickEnds > 3 ? Math.min(8_000, 1000 * quickEnds) : 150);
    };
    startedAt = Date.now();
    try { r.start(); } catch { release(); later(begin, 1000); }
  };

  begin();
  return stop;
}
