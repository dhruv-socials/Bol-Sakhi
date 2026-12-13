"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  VoiceCapture,
  captureSupport,
  queryMicPermission,
  type CaptureErrorKind,
  type CaptureMode,
  type CaptureOptions,
  type CaptureResult,
  type CaptureStatus,
  type MicPermission,
} from "@/lib/voice/client/capture";
import type { VadConfig } from "@/lib/voice/client/vad";

export interface UseVoiceCaptureOptions {
  mode?: CaptureMode;
  noisy?: boolean;
  vad?: Partial<VadConfig>;
  /** Mirror the level into React state (~30 fps re-renders). Use subscribeLevel for meters instead. Default false. */
  trackLevel?: boolean;
  onSpeechStart?: () => void;
}

export interface UseVoiceCapture {
  status: CaptureStatus;
  permission: MicPermission;
  level: number;
  error: { error: CaptureErrorKind; message: string } | null;
  lastResult: CaptureResult | null;
  start: (override?: Partial<CaptureOptions>) => Promise<CaptureResult>;
  stop: () => void;
  cancel: () => void;
  subscribeLevel: (cb: (level: number) => void) => () => void;
  refreshPermission: () => Promise<MicPermission>;
}

export function useVoiceCapture(options: UseVoiceCaptureOptions = {}): UseVoiceCapture {
  const [capture] = useState(() => new VoiceCapture());
  const optsRef = useRef(options);
  useEffect(() => {
    optsRef.current = options;
  });

  const [status, setStatus] = useState<CaptureStatus>("idle");
  const [permission, setPermission] = useState<MicPermission>("prompt");
  const [level, setLevel] = useState(0);
  const [error, setError] = useState<UseVoiceCapture["error"]>(null);
  const [lastResult, setLastResult] = useState<CaptureResult | null>(null);

  const refreshPermission = useCallback(async () => {
    const p = await queryMicPermission();
    setPermission(p);
    return p;
  }, []);

  useEffect(() => {
    let alive = true;
    void queryMicPermission().then((p) => {
      if (alive) setPermission(p);
    });
    return () => {
      alive = false;
      capture.cancel();
    };
  }, [capture]);

  useEffect(() => {
    if (!options.trackLevel) return;
    return capture.subscribeLevel(setLevel);
  }, [capture, options.trackLevel]);

  const start = useCallback(async (override: Partial<CaptureOptions> = {}) => {
    const o = optsRef.current;
    setError(null);
    const support = captureSupport();
    if (!support.ok) {
      setPermission("unsupported");
      const r: CaptureResult = { kind: "error", error: support.error, message: support.message };
      setError({ error: support.error, message: support.message });
      setLastResult(r);
      return r;
    }
    const result = await capture.start({
      mode: o.mode ?? "push_to_talk",
      noisy: o.noisy,
      vad: o.vad,
      onSpeechStart: o.onSpeechStart,
      ...override,
      onStatus: (s) => {
        setStatus(s);
        override.onStatus?.(s);
      },
    });
    if (result.kind === "error") {
      setError({ error: result.error, message: result.message });
      if (result.error === "permission_denied") setPermission("denied");
    } else if (result.kind !== "cancelled") {
      setPermission("granted");
    }
    setLastResult(result);
    return result;
  }, [capture]);

  const stop = useCallback(() => capture.stop(), [capture]);
  const cancel = useCallback(() => capture.cancel(), [capture]);
  const subscribeLevel = useCallback((cb: (level: number) => void) => capture.subscribeLevel(cb), [capture]);

  return { status, permission, level, error, lastResult, start, stop, cancel, subscribeLevel, refreshPermission };
}
