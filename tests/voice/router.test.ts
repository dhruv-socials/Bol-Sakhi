import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ProviderError, type LlmProvider, type ProviderId, type SttProvider, type TtsProvider } from "@/lib/voice/types";
import { voiceConfig } from "@/lib/voice/server/config";
import { AllProvidersFailedError, VoiceRouter, createVoiceRouter } from "@/lib/voice/server/router";
import { NO_SIMULATION } from "@/lib/voice/server/simulation";
import type { ProviderEvent } from "@/lib/voice/server/health";
import type { ExtractionResult } from "@/lib/domain/types";

type Behavior = (call: number, signal?: AbortSignal) => Promise<string>;

function fakeStt(id: ProviderId, behavior: Behavior, o: { configured?: boolean; langs?: string[] } = {}) {
  let calls = 0;
  const p: SttProvider & { calls: () => number } = {
    id,
    model: `${id}-model`,
    isConfigured: () => o.configured ?? true,
    supports: (lang) => !o.langs || o.langs.includes(lang),
    async transcribe(req) {
      calls++;
      const transcript = await behavior(calls, req.signal);
      return { transcript, model: `${id}-model` };
    },
    calls: () => calls,
  };
  return p;
}

const ok = (t: string): Behavior => async () => t;
const fail = (id: ProviderId, kind: ProviderError["kind"], retryable = false): Behavior => async () => {
  throw new ProviderError(id, kind, kind, retryable);
};
const hang: Behavior = (_c, signal) =>
  new Promise((_, reject) => signal?.addEventListener("abort", () => reject(Object.assign(new Error("aborted"), { name: "AbortError" }))));

const cfg = (over: Partial<ReturnType<typeof voiceConfig>> = {}) => ({ ...voiceConfig({}), sttOrder: ["sarvam", "groq", "openai"] as ProviderId[], ...over });

function makeRouter(stt: SttProvider[], over: Partial<ReturnType<typeof voiceConfig>> = {}, sink?: (e: ProviderEvent) => void) {
  return new VoiceRouter({ stt, tts: [], llm: [], config: cfg(over), sink });
}

const audio = { audio: new ArrayBuffer(8), mimeType: "audio/webm", lang: "hi" as const };

describe("VoiceRouter STT", () => {
  it("uses providers in priority order", async () => {
    const a = fakeStt("sarvam", ok("from sarvam"));
    const b = fakeStt("groq", ok("from groq"));
    const r = await makeRouter([b, a]).transcribe(audio);
    expect(r.provider).toBe("sarvam");
    expect(r.transcript).toBe("from sarvam");
    expect(b.calls()).toBe(0);
    expect(r.attempts).toEqual([{ provider: "sarvam", ok: true, latencyMs: expect.any(Number) }]);
  });

  it("respects a custom order from config", async () => {
    const a = fakeStt("sarvam", ok("s"));
    const b = fakeStt("groq", ok("g"));
    const r = await makeRouter([a, b], { sttOrder: ["groq", "sarvam"] }).transcribe(audio);
    expect(r.provider).toBe("groq");
  });

  it("skips unconfigured providers", async () => {
    const a = fakeStt("sarvam", ok("s"), { configured: false });
    const b = fakeStt("groq", ok("g"));
    const r = await makeRouter([a, b]).transcribe(audio);
    expect(r.provider).toBe("groq");
    expect(a.calls()).toBe(0);
    expect(r.attempts).toHaveLength(1);
  });

  it("filters by language support", async () => {
    const a = fakeStt("sarvam", ok("s"), { langs: ["hi"] });
    const b = fakeStt("groq", ok("g"));
    const router = makeRouter([a, b]);
    expect((await router.transcribe({ ...audio, lang: "ta" })).provider).toBe("groq");
    expect((await router.transcribe({ ...audio, lang: "hi" })).provider).toBe("sarvam");
    expect(router.candidates("stt", "ta")).toEqual(["groq"]);
  });

  it("throws not_configured when nothing is configured (never fabricates)", async () => {
    const err = await makeRouter([fakeStt("sarvam", ok("x"), { configured: false })])
      .transcribe(audio)
      .catch((e) => e);
    expect(err).toBeInstanceOf(AllProvidersFailedError);
    expect(err.kind).toBe("not_configured");
    expect(err.attempts).toEqual([]);
  });

  describe("with fake timers", () => {
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => vi.useRealTimers());

    it("times out the primary and falls back to the secondary", async () => {
      const a = fakeStt("sarvam", hang);
      const b = fakeStt("groq", ok("fallback"));
      const p = makeRouter([a, b], { sttTimeoutMs: 12_000 }).transcribe(audio);
      await vi.advanceTimersByTimeAsync(12_001);
      const r = await p;
      expect(r.provider).toBe("groq");
      expect(r.attempts[0]).toMatchObject({ provider: "sarvam", ok: false, kind: "timeout" });
      expect(r.attempts[0].latencyMs).toBeGreaterThanOrEqual(12_000);
      expect(a.calls()).toBe(1); // timeouts are not retried
    });

    it("times out even if the provider ignores the abort signal", async () => {
      const a = fakeStt("sarvam", () => new Promise(() => {}));
      const b = fakeStt("groq", ok("g"));
      const p = makeRouter([a, b], { sttTimeoutMs: 1000 }).transcribe(audio);
      await vi.advanceTimersByTimeAsync(1001);
      expect((await p).provider).toBe("groq");
    });

    it("opens the circuit after 3 consecutive failures and half-opens after cooldown", async () => {
      const a = fakeStt("sarvam", fail("sarvam", "auth_failed"));
      const b = fakeStt("groq", ok("g"));
      const router = makeRouter([a, b], { breakerThreshold: 3, breakerCooldownMs: 60_000 });
      for (let i = 0; i < 3; i++) await router.transcribe(audio);
      expect(a.calls()).toBe(3);
      expect(router.healthSnapshot().find((h) => h.id === "sarvam")?.circuit).toBe("open");

      const r = await router.transcribe(audio);
      expect(a.calls()).toBe(3); // skipped while open
      expect(r.attempts.map((x) => x.provider)).toEqual(["groq"]);

      await vi.advanceTimersByTimeAsync(60_000);
      expect(router.healthSnapshot().find((h) => h.id === "sarvam")?.circuit).toBe("half_open");
      await router.transcribe(audio); // probe fails → re-open
      expect(a.calls()).toBe(4);
      expect(router.healthSnapshot().find((h) => h.id === "sarvam")?.circuit).toBe("open");

      await vi.advanceTimersByTimeAsync(60_000);
      let n = 0;
      a.transcribe = async () => {
        n++;
        return { transcript: "back", model: "m" };
      };
      const healed = await router.transcribe(audio);
      expect(healed.provider).toBe("sarvam");
      expect(n).toBe(1);
      expect(router.healthSnapshot().find((h) => h.id === "sarvam")?.circuit).toBe("closed");
    });
  });

  it("falls back on 429 rate limiting without retrying the same provider", async () => {
    const a = fakeStt("sarvam", fail("sarvam", "rate_limited"));
    const b = fakeStt("groq", ok("g"));
    const r = await makeRouter([a, b]).transcribe(audio);
    expect(r.provider).toBe("groq");
    expect(a.calls()).toBe(1);
    expect(r.attempts[0]).toMatchObject({ provider: "sarvam", ok: false, kind: "rate_limited" });
  });

  it("retries a retryable error at most once on the same provider", async () => {
    const a = fakeStt("sarvam", async (call) => {
      if (call === 1) throw new ProviderError("sarvam", "network", "502", true);
      return "second try";
    });
    const r = await makeRouter([a]).transcribe(audio);
    expect(r.transcript).toBe("second try");
    expect(r.attempts.map((x) => x.ok)).toEqual([false, true]);

    const c = fakeStt("sarvam", fail("sarvam", "network", true));
    const d = fakeStt("groq", ok("g"));
    const r2 = await makeRouter([c, d]).transcribe(audio);
    expect(c.calls()).toBe(2);
    expect(r2.provider).toBe("groq");
  });

  it("throws an aggregated error with all attempts when everything fails", async () => {
    const a = fakeStt("sarvam", fail("sarvam", "auth_failed"));
    const b = fakeStt("groq", fail("groq", "quota_exhausted"));
    const err = await makeRouter([a, b])
      .transcribe(audio)
      .catch((e) => e);
    expect(err).toBeInstanceOf(AllProvidersFailedError);
    expect(err.attempts.map((x: { provider: string; kind: string }) => [x.provider, x.kind])).toEqual([
      ["sarvam", "auth_failed"],
      ["groq", "quota_exhausted"],
    ]);
    expect(err.kind).toBe("quota_exhausted");
  });

  it("maps raw thrown errors (network TypeError) through the same path", async () => {
    const a = fakeStt("sarvam", async () => {
      throw new TypeError("fetch failed");
    });
    const b = fakeStt("groq", ok("g"));
    const r = await makeRouter([a, b], { maxRetries: 0 }).transcribe(audio);
    expect(r.attempts[0]).toMatchObject({ kind: "network" });
  });

  it("reports health and emits sink events", async () => {
    const events: ProviderEvent[] = [];
    const a = fakeStt("sarvam", fail("sarvam", "auth_failed"));
    const b = fakeStt("groq", ok("g"));
    const router = makeRouter([a, b], {}, (e) => events.push(e));
    await router.transcribe(audio);
    expect(events.map((e) => [e.provider, e.ok, e.errorKind])).toEqual([
      ["sarvam", false, "auth_failed"],
      ["groq", true, undefined],
    ]);
    const h = router.healthSnapshot();
    expect(h.find((x) => x.id === "groq")).toMatchObject({ layer: "stt", configured: true, requests: 1, failures: 0, circuit: "closed" });
    expect(h.find((x) => x.id === "sarvam")).toMatchObject({ failures: 1, lastErrorKind: "auth_failed" });
    expect(JSON.stringify(h)).not.toMatch(/key/i);
  });

  it("a throwing sink never breaks the request", async () => {
    const r = await makeRouter([fakeStt("sarvam", ok("s"))], {}, () => {
      throw new Error("db down");
    }).transcribe(audio);
    expect(r.transcript).toBe("s");
  });
});

describe("failure simulation flows through the real router path", () => {
  it("sttPrimaryTimeout forces fallback to the secondary", async () => {
    const a = fakeStt("sarvam", ok("s"));
    const b = fakeStt("groq", ok("g"));
    const r = await makeRouter([a, b]).transcribe(audio, { sim: { ...NO_SIMULATION, sttPrimaryTimeout: true } });
    expect(r.provider).toBe("groq");
    expect(r.attempts[0]).toMatchObject({ provider: "sarvam", ok: false, kind: "timeout" });
    expect(a.calls()).toBe(0);
  });

  it("sttPrimaryTimeout applies to the first ATTEMPTED provider", async () => {
    const a = fakeStt("sarvam", ok("s"), { configured: false });
    const b = fakeStt("groq", ok("g"));
    const c = fakeStt("openai", ok("o"));
    const r = await makeRouter([a, b, c]).transcribe(audio, { sim: { ...NO_SIMULATION, sttPrimaryTimeout: true } });
    expect(r.provider).toBe("openai");
  });

  it("sttAllFail fails every cloud STT provider", async () => {
    const err = await makeRouter([fakeStt("sarvam", ok("s")), fakeStt("groq", ok("g"))])
      .transcribe(audio, { sim: { ...NO_SIMULATION, sttAllFail: true } })
      .catch((e) => e);
    expect(err).toBeInstanceOf(AllProvidersFailedError);
    expect(err.kind).toBe("simulated_failure");
    expect(err.attempts).toHaveLength(2);
  });

  it("simulated failures do not trip the circuit breaker", async () => {
    const a = fakeStt("sarvam", ok("s"));
    const router = makeRouter([a, fakeStt("groq", ok("g"))]);
    for (let i = 0; i < 5; i++) await router.transcribe(audio, { sim: { ...NO_SIMULATION, sttPrimaryTimeout: true } });
    expect((await router.transcribe(audio)).provider).toBe("sarvam");
  });

  it("ttsFail and llmFail fail their layers", async () => {
    const tts: TtsProvider = {
      id: "sarvam",
      model: "bulbul",
      isConfigured: () => true,
      supports: () => true,
      synthesize: async () => ({ audio: new ArrayBuffer(4), mimeType: "audio/wav", model: "bulbul" }),
    };
    const llm: LlmProvider = { id: "groq", model: "m", isConfigured: () => true, extract: async () => ({}) };
    const router = new VoiceRouter({ stt: [], tts: [tts], llm: [llm], config: { ...cfg(), ttsOrder: ["sarvam"], llmOrder: ["groq"] } });
    expect((await router.synthesize({ text: "hi", lang: "hi" })).provider).toBe("sarvam");
    await expect(router.synthesize({ text: "hi", lang: "hi" }, { sim: { ...NO_SIMULATION, ttsFail: true } })).rejects.toMatchObject({
      kind: "simulated_failure",
    });
    const det = { transcript: "x" } as ExtractionResult;
    await expect(router.extract({ transcript: "x", lang: "hi", deterministic: det }, { sim: { ...NO_SIMULATION, llmFail: true } })).rejects.toBeInstanceOf(
      AllProvidersFailedError,
    );
  });
});

describe("createVoiceRouter from env", () => {
  it("reports every provider unconfigured when no keys exist", () => {
    const router = createVoiceRouter({});
    expect(router.candidates("stt")).toEqual([]);
    expect(router.candidates("tts")).toEqual([]);
    expect(router.candidates("llm")).toEqual([]);
    expect(router.healthSnapshot().every((h) => !h.configured)).toBe(true);
  });

  it("enables providers whose key is set, in env order", () => {
    const router = createVoiceRouter({ GROQ_API_KEY: "g", SARVAM_API_KEY: "s", STT_ORDER: "groq,sarvam" });
    expect(router.candidates("stt")).toEqual(["groq", "sarvam"]);
    expect(router.candidates("tts", "ta")).toEqual(["sarvam"]);
  });
});
