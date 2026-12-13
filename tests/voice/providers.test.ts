import { afterEach, describe, expect, it, vi } from "vitest";
import { createSarvamProviders, defaultSarvamSpeaker } from "@/lib/voice/server/providers/sarvam";
import { createGroqProviders } from "@/lib/voice/server/providers/groq";
import { createOpenAIProviders } from "@/lib/voice/server/providers/openai";
import { mapHttpError, mapThrown, extForMime } from "@/lib/voice/server/http";
import { ProviderError } from "@/lib/voice/types";
import type { ExtractionResult } from "@/lib/domain/types";

type Call = { url: string; init: RequestInit };

function mockFetch(respond: (call: Call) => Response | Promise<Response>) {
  const calls: Call[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init: RequestInit) => {
      const c = { url: String(url), init };
      calls.push(c);
      return respond(c);
    }),
  );
  return calls;
}

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const audio = { audio: new Blob([new Uint8Array([1, 2, 3])], { type: "audio/webm" }), mimeType: "audio/webm;codecs=opus" };
const det: ExtractionResult = {
  transcript: "aaj 25 bacche aaye",
  normalized: "aaj 25 bacche aaye",
  scripts: ["latin"],
  intent: "unknown",
  intentConfidence: 0,
  fields: {},
  observations: [],
  selfCorrected: [],
  unassignedNumbers: [],
  method: "deterministic",
};

afterEach(() => vi.unstubAllGlobals());

describe("unconfigured providers", () => {
  it("report isConfigured() === false without keys", () => {
    const s = createSarvamProviders({});
    const g = createGroqProviders({});
    const o = createOpenAIProviders({});
    for (const p of [s.stt, s.tts, s.llm, g.stt, g.llm, o.stt, o.tts, o.llm]) expect(p.isConfigured()).toBe(false);
  });

  it("throw not_configured instead of calling the network", async () => {
    const calls = mockFetch(() => json({}));
    await expect(createSarvamProviders({}).stt.transcribe({ ...audio, lang: "hi" })).rejects.toMatchObject({ kind: "not_configured" });
    expect(calls).toHaveLength(0);
  });
});

describe("Sarvam", () => {
  const env = { SARVAM_API_KEY: "sk-test" };

  it("STT request shape: endpoint, header, multipart fields, default model + codemix", async () => {
    const calls = mockFetch(() => json({ request_id: "r", transcript: " aaj 25 bacche ", language_code: "hi-IN" }));
    const r = await createSarvamProviders(env).stt.transcribe({ ...audio, lang: "hi" });
    expect(r).toEqual({ transcript: "aaj 25 bacche", detectedLang: "hi-IN", model: "saaras:v4" });
    const { url, init } = calls[0];
    expect(url).toBe("https://api.sarvam.ai/speech-to-text");
    expect((init.headers as Record<string, string>)["api-subscription-key"]).toBe("sk-test");
    const form = init.body as FormData;
    expect(form.get("model")).toBe("saaras:v4");
    expect(form.get("language_code")).toBe("hi-IN");
    expect(form.get("mode")).toBe("codemix");
    expect((form.get("file") as File).name).toBe("audio.webm");
  });

  it("STT uses 'unknown' for auto language and honours model env; no mode for saarika", async () => {
    const calls = mockFetch(() => json({ transcript: "x" }));
    await createSarvamProviders({ ...env, SARVAM_STT_MODEL: "saarika:v2.5" }).stt.transcribe({ ...audio, lang: "auto" });
    const form = calls[0].init.body as FormData;
    expect(form.get("language_code")).toBe("unknown");
    expect(form.get("model")).toBe("saarika:v2.5");
    expect(form.get("mode")).toBeNull();
  });

  it("STT rejects a response without transcript as invalid_response", async () => {
    mockFetch(() => json({ foo: 1 }));
    await expect(createSarvamProviders(env).stt.transcribe({ ...audio, lang: "hi" })).rejects.toMatchObject({ kind: "invalid_response" });
  });

  it("STT maps malformed JSON to invalid_response", async () => {
    mockFetch(() => new Response("<html>oops", { status: 200 }));
    await expect(createSarvamProviders(env).stt.transcribe({ ...audio, lang: "hi" })).rejects.toMatchObject({ kind: "invalid_response" });
  });

  it("TTS request shape and base64 decoding", async () => {
    const wav = Buffer.from("RIFFxxxxWAVE");
    const calls = mockFetch(() => json({ request_id: "r", audios: [wav.toString("base64")] }));
    const r = await createSarvamProviders(env).tts.synthesize({ text: "नमस्ते", lang: "ta" });
    expect(r.mimeType).toBe("audio/mpeg");
    expect(Buffer.from(r.audio).toString()).toBe("RIFFxxxxWAVE");
    expect(calls[0].url).toBe("https://api.sarvam.ai/text-to-speech");
    const body = JSON.parse(String(calls[0].init.body));
    expect(body).toMatchObject({ text: "नमस्ते", language_code: "ta-IN", model: "bulbul:v4-flash", output_audio_codec: "mp3" });
    expect(body).not.toHaveProperty("speaker");
  });

  it("TTS omits speaker for models without a known default", () => {
    expect(defaultSarvamSpeaker("bulbul:v4-flash")).toBeUndefined();
    expect(defaultSarvamSpeaker("bulbul:v3")).toBe("priya");
  });

  it("LLM uses chat completions with bearer auth and parses JSON content", async () => {
    const content = '<think>hmm</think>```json\n{"intent":"daily_record","fields":[{"key":"attendance","number":25,"text":null,"evidence":"25 bacche"}],"observations":[]}\n```';
    const calls = mockFetch(() => json({ choices: [{ message: { content } }] }));
    const r = await createSarvamProviders(env).llm.extract({ transcript: det.transcript, lang: "hi", deterministic: det });
    expect(r.intent).toBe("daily_record");
    expect(r.fields?.attendance?.value).toBe(25);
    expect(calls[0].url).toBe("https://api.sarvam.ai/v1/chat/completions");
    expect((calls[0].init.headers as Record<string, string>).authorization).toBe("Bearer sk-test");
    const body = JSON.parse(String(calls[0].init.body));
    expect(body.model).toBe("sarvam-105b");
    expect(body.response_format).toEqual({ type: "json_object" });
    expect(body.reasoning_effort).toBeNull();
  });

  it("LLM non-JSON completion → invalid_response", async () => {
    mockFetch(() => json({ choices: [{ message: { content: "sorry, I cannot" } }] }));
    await expect(createSarvamProviders(env).llm.extract({ transcript: "x", lang: "hi", deterministic: det })).rejects.toMatchObject({
      kind: "invalid_response",
    });
  });
});

describe("Groq", () => {
  const env = { GROQ_API_KEY: "gk" };
  it("STT request shape (OpenAI-compatible)", async () => {
    const calls = mockFetch(() => json({ text: " hello " }));
    const r = await createGroqProviders(env).stt.transcribe({ ...audio, mimeType: "audio/mp4", lang: "te" });
    expect(r).toEqual({ transcript: "hello", model: "whisper-large-v3" });
    expect(calls[0].url).toBe("https://api.groq.com/openai/v1/audio/transcriptions");
    expect((calls[0].init.headers as Record<string, string>).authorization).toBe("Bearer gk");
    const form = calls[0].init.body as FormData;
    expect(form.get("model")).toBe("whisper-large-v3");
    expect(form.get("language")).toBe("te");
    expect(form.get("response_format")).toBe("json");
    expect((form.get("file") as File).name).toBe("audio.m4a");
  });

  it("STT omits language for auto", async () => {
    const calls = mockFetch(() => json({ text: "x" }));
    await createGroqProviders({ ...env, GROQ_STT_MODEL: "whisper-large-v3-turbo" }).stt.transcribe({ ...audio, lang: "auto" });
    const form = calls[0].init.body as FormData;
    expect(form.get("language")).toBeNull();
    expect(form.get("model")).toBe("whisper-large-v3-turbo");
  });

  it("LLM uses strict json_schema for gpt-oss", async () => {
    const calls = mockFetch(() => json({ choices: [{ message: { content: '{"intent":"unknown","fields":[],"observations":[]}' } }] }));
    await createGroqProviders(env).llm.extract({ transcript: "x", lang: "en", deterministic: det });
    const body = JSON.parse(String(calls[0].init.body));
    expect(body.model).toBe("openai/gpt-oss-20b");
    expect(body.response_format.type).toBe("json_schema");
    expect(body.response_format.json_schema.strict).toBe(true);
    expect(body.response_format.json_schema.schema.additionalProperties).toBe(false);
  });

  it("maps 429 and 401 responses", async () => {
    mockFetch(() => json({ error: { message: "Rate limit reached", type: "requests" } }, 429));
    await expect(createGroqProviders(env).stt.transcribe({ ...audio, lang: "hi" })).rejects.toMatchObject({ kind: "rate_limited" });
    mockFetch(() => json({ error: { message: "Invalid API Key" } }, 401));
    await expect(createGroqProviders(env).stt.transcribe({ ...audio, lang: "hi" })).rejects.toMatchObject({ kind: "auth_failed" });
  });
});

describe("OpenAI", () => {
  const env = { OPENAI_API_KEY: "ok" };
  it("STT + TTS request shape", async () => {
    const calls = mockFetch((c) =>
      c.url.endsWith("/audio/speech") ? new Response(new Uint8Array([9, 9]), { headers: { "content-type": "audio/wav" } }) : json({ text: "hi" }),
    );
    const p = createOpenAIProviders(env);
    expect((await p.stt.transcribe({ ...audio, lang: "hi" })).model).toBe("gpt-4o-mini-transcribe");
    expect((calls[0].init.body as FormData).get("language")).toBe("hi");
    const t = await p.tts.synthesize({ text: "hello", lang: "en" });
    expect(t.audio.byteLength).toBe(2);
    expect(t.mimeType).toBe("audio/wav");
    expect(JSON.parse(String(calls[1].init.body))).toEqual({ model: "gpt-4o-mini-tts", voice: "coral", input: "hello", response_format: "wav" });
  });

  it("gpt-transcribe does not receive the single-language param", async () => {
    const calls = mockFetch(() => json({ text: "x" }));
    await createOpenAIProviders({ ...env, OPENAI_STT_MODEL: "gpt-transcribe" }).stt.transcribe({ ...audio, lang: "hi" });
    expect((calls[0].init.body as FormData).get("language")).toBeNull();
  });

  it("429 insufficient_quota → quota_exhausted", async () => {
    mockFetch(() => json({ error: { message: "You exceeded your current quota", type: "insufficient_quota", code: "insufficient_quota" } }, 429));
    await expect(createOpenAIProviders(env).stt.transcribe({ ...audio, lang: "hi" })).rejects.toMatchObject({ kind: "quota_exhausted" });
  });
});

describe("error mapping", () => {
  it("maps HTTP statuses", () => {
    expect(mapHttpError("sarvam", 401, "").kind).toBe("auth_failed");
    expect(mapHttpError("sarvam", 403, "").kind).toBe("auth_failed");
    expect(mapHttpError("sarvam", 429, '{"error":{"code":"rate_limit_exceeded_error"}}').kind).toBe("rate_limited");
    expect(mapHttpError("sarvam", 429, '{"error":{"code":"insufficient_quota_error"}}').kind).toBe("quota_exhausted");
    const e5 = mapHttpError("sarvam", 503, "");
    expect([e5.kind, e5.retryable]).toEqual(["network", true]);
    expect(mapHttpError("groq", 413, "").kind).toBe("unsupported");
    expect(mapHttpError("groq", 400, "").retryable).toBe(false);
  });

  it("maps thrown errors", () => {
    expect(mapThrown("groq", Object.assign(new Error("x"), { name: "AbortError" })).kind).toBe("timeout");
    expect(mapThrown("groq", new TypeError("fetch failed"))).toMatchObject({ kind: "network", retryable: true });
    expect(mapThrown("groq", new SyntaxError("bad")).kind).toBe("invalid_response");
    const pe = new ProviderError("groq", "rate_limited", "x");
    expect(mapThrown("groq", pe)).toBe(pe);
  });

  it("network failure from fetch becomes retryable network error", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new TypeError("fetch failed"))));
    await expect(createGroqProviders({ GROQ_API_KEY: "k" }).stt.transcribe({ ...audio, lang: "hi" })).rejects.toMatchObject({
      kind: "network",
      retryable: true,
    });
  });

  it("chooses file extensions by mime", () => {
    expect(extForMime("audio/webm;codecs=opus")).toBe("webm");
    expect(extForMime("audio/ogg;codecs=opus")).toBe("ogg");
    expect(extForMime("audio/mp4")).toBe("m4a");
    expect(extForMime("audio/wav")).toBe("wav");
  });
});
