import { afterEach, describe, expect, it, vi } from "vitest";
import { SlidingWindowLimiter } from "@/lib/voice/server/rate-limit";
import { normalizeSimulationFlags, simulatedFailure, isSimulated } from "@/lib/voice/server/simulation";
import { voiceConfig } from "@/lib/voice/server/config";
import { pickMimeType, mapGetUserMediaError } from "@/lib/voice/client/capture";
import { pickVoice } from "@/lib/voice/client/speak";
import { transcribeAudio } from "@/lib/voice/client/transcribe-client";
import { mapRecognitionError } from "@/lib/voice/client/browser-stt";
import { acquireAudioFocus, audioFocusOwner, resetAudioFocus } from "@/lib/voice/client/audio-focus";

describe("SlidingWindowLimiter", () => {
  it("allows N per window per key and slides", () => {
    let now = 0;
    const l = new SlidingWindowLimiter(3, 60_000, () => now);
    expect([l.check("u1").ok, l.check("u1").ok, l.check("u1").ok]).toEqual([true, true, true]);
    const denied = l.check("u1");
    expect(denied.ok).toBe(false);
    if (!denied.ok) expect(denied.retryAfterMs).toBe(60_000);
    expect(l.check("u2").ok).toBe(true); // independent keys
    now = 30_000;
    expect(l.check("u1").ok).toBe(false);
    now = 60_001;
    expect(l.check("u1").ok).toBe(true);
  });
});

describe("simulation + config", () => {
  it("normalises untrusted flag objects", () => {
    expect(normalizeSimulationFlags({ sttAllFail: true, evil: 1, ttsFail: "yes" })).toEqual({
      sttPrimaryTimeout: false,
      sttAllFail: true,
      llmFail: false,
      ttsFail: false,
      syncFail: false,
    });
    expect(normalizeSimulationFlags(null).sttAllFail).toBe(false);
  });

  it("injects only for the right layer/index", () => {
    const f = { ...normalizeSimulationFlags({}), sttPrimaryTimeout: true };
    expect(simulatedFailure(f, "stt", "sarvam", 0)?.kind).toBe("timeout");
    expect(isSimulated(simulatedFailure(f, "stt", "sarvam", 0))).toBe(true);
    expect(simulatedFailure(f, "stt", "groq", 1)).toBeNull();
    expect(simulatedFailure(f, "tts", "sarvam", 0)).toBeNull();
    expect(simulatedFailure(undefined, "stt", "sarvam", 0)).toBeNull();
  });

  it("reads orders, timeouts and caps from env with safe defaults", () => {
    const c = voiceConfig({ STT_ORDER: " groq , Sarvam ", VOICE_STT_TIMEOUT_MS: "5000", VOICE_MAX_RETRIES: "5", VOICE_MAX_REQUESTS_PER_MINUTE: "abc" });
    expect(c.sttOrder).toEqual(["groq", "sarvam"]);
    expect(c.sttTimeoutMs).toBe(5000);
    expect(c.maxRetries).toBe(1);
    expect(c.maxRequestsPerMinute).toBe(30);
    expect(c.maxAudioBytes).toBeLessThan(4_500_000);
    expect(voiceConfig({}).ttsTimeoutMs).toBe(8000);
  });
});

describe("client helpers", () => {
  it("picks the first supported recording mime type", () => {
    expect(pickMimeType((t) => t.startsWith("audio/webm"))).toBe("audio/webm;codecs=opus");
    expect(pickMimeType((t) => t === "audio/mp4")).toBe("audio/mp4"); // Safari
    expect(pickMimeType(() => false)).toBeUndefined();
  });

  it("maps getUserMedia errors", () => {
    expect(mapGetUserMediaError({ name: "NotAllowedError" }).error).toBe("permission_denied");
    expect(mapGetUserMediaError({ name: "NotFoundError" }).error).toBe("no_microphone");
    expect(mapGetUserMediaError({ name: "NotReadableError" }).error).toBe("mic_busy");
  });

  it("chooses an Indian voice and refuses a wrong-language fallback", () => {
    const voices = [
      { lang: "en-US", name: "US", localService: true },
      { lang: "en-IN", name: "IN", localService: false },
      { lang: "hi_IN", name: "Hindi", localService: true },
    ];
    expect(pickVoice(voices, "en")?.name).toBe("IN");
    expect(pickVoice(voices, "hi")?.name).toBe("Hindi");
    expect(pickVoice(voices, "ta")).toBeNull();
  });

  it("maps Web Speech errors", () => {
    expect(mapRecognitionError("not-allowed")).toBe("permission_denied");
    expect(mapRecognitionError("network")).toBe("network");
    expect(mapRecognitionError("weird")).toBe("unknown");
  });

  it("audio focus is half-duplex", () => {
    resetAudioFocus();
    const lost = vi.fn();
    acquireAudioFocus("mic", lost);
    const release = acquireAudioFocus("speaker", () => {});
    expect(lost).toHaveBeenCalledOnce();
    expect(audioFocusOwner()).toBe("speaker");
    release();
    expect(audioFocusOwner()).toBeNull();
  });
});

describe("transcribeAudio client", () => {
  afterEach(() => vi.useRealTimers());
  const blob = new Blob([new Uint8Array([1])], { type: "audio/webm" });

  it("returns the server's TranscribeResponse", async () => {
    const body = { ok: true, transcript: "hi", provider: "sarvam", model: "saaras:v4", latencyMs: 5, attempts: [] };
    const fetchImpl = vi.fn(async (_u: RequestInfo | URL, init?: RequestInit) => {
      const form = init!.body as FormData;
      expect(form.get("lang")).toBe("hi");
      expect(form.get("durationMs")).toBe("1500");
      return Response.json(body);
    });
    expect(await transcribeAudio(blob, "hi", { fetchImpl: fetchImpl as typeof fetch, durationMs: 1500 })).toEqual(body);
  });

  it("returns typed errors instead of throwing", async () => {
    const net = vi.fn(async () => {
      throw new TypeError("Failed to fetch");
    });
    expect(await transcribeAudio(blob, "hi", { fetchImpl: net as typeof fetch })).toMatchObject({ ok: false, error: "network" });

    const all = vi.fn(async () =>
      Response.json({ ok: false, error: "quota_exhausted", message: "x", attempts: [{ provider: "sarvam", ok: false, kind: "quota_exhausted", latencyMs: 3 }] }, { status: 502 }),
    );
    const r = await transcribeAudio(blob, "hi", { fetchImpl: all as typeof fetch });
    expect(r).toMatchObject({ ok: false, error: "quota_exhausted", status: 502 });
    if (!r.ok) expect(r.attempts).toHaveLength(1);

    const unauth = vi.fn(async () => Response.json({ ok: false, error: "unauthenticated" }, { status: 401 }));
    expect(await transcribeAudio(blob, "hi", { fetchImpl: unauth as typeof fetch })).toMatchObject({ error: "session_expired" });
  });

  it("times out after the configured deadline", async () => {
    vi.useFakeTimers();
    const hang = vi.fn(
      (_u: RequestInfo | URL, init?: RequestInit) =>
        new Promise<Response>((_, reject) => init!.signal!.addEventListener("abort", () => reject(Object.assign(new Error("a"), { name: "AbortError" })))),
    );
    const p = transcribeAudio(blob, "hi", { fetchImpl: hang as typeof fetch, timeoutMs: 20_000 });
    await vi.advanceTimersByTimeAsync(20_001);
    expect(await p).toMatchObject({ ok: false, error: "timeout" });
  });
});
