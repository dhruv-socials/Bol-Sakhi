"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Lang } from "@/lib/domain/types";
import { Speaker, type SpeakMode, type SpeakOptions, type SpeakResult } from "@/lib/voice/client/speak";

export interface UseSpeaker {
  speaking: boolean;
  lastResult: SpeakResult | null;
  /** Resolves when playback ends/falls back; `{ spoken:false }` means show the visual read-back. */
  speak: (text: string, lang: Lang, opts?: SpeakOptions) => Promise<SpeakResult>;
  /** Stop immediately so the worker can talk. */
  interrupt: () => void;
}

export function useSpeaker(defaults: { mode?: SpeakMode; onEnd?: (r: SpeakResult) => void } = {}): UseSpeaker {
  const [speaker] = useState(() => new Speaker());
  const defaultsRef = useRef(defaults);
  useEffect(() => {
    defaultsRef.current = defaults;
  });
  const [speaking, setSpeaking] = useState(false);
  const [lastResult, setLastResult] = useState<SpeakResult | null>(null);

  useEffect(() => {
    return () => speaker.interrupt();
  }, [speaker]);

  const speak = useCallback(async (text: string, lang: Lang, opts: SpeakOptions = {}) => {
    const d = defaultsRef.current;
    setSpeaking(true);
    const r = await speaker.speak(text, lang, { mode: d.mode, onEnd: d.onEnd, ...opts });
    if (!speaker.speaking) setSpeaking(false);
    setLastResult(r);
    return r;
  }, [speaker]);

  const interrupt = useCallback(() => {
    speaker.interrupt();
    setSpeaking(false);
  }, [speaker]);

  return { speaking, lastResult, speak, interrupt };
}
