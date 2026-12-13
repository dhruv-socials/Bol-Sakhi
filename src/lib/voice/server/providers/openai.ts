/**
 * OpenAI adapters (developers.openai.com, verified 2026-12). Optional third tier.
 *  STT  POST {base}/audio/transcriptions  multipart: file, model, language, response_format=json → { text }
 *  TTS  POST {base}/audio/speech          JSON: model, voice, input (≤4096 chars), response_format=wav → audio bytes
 *  LLM  POST {base}/chat/completions      response_format json_schema strict
 * NOTE: OpenAI lists /v1/audio/speech models (tts-1, gpt-4o-mini-tts) for shutdown on 2027-01-06 and the
 * gpt-4o-*-transcribe models for 2027-02-26; override via env when migrating.
 */
import { ProviderError, type LlmProvider, type SttProvider, type TtsProvider } from "@/lib/voice/types";
import { openaiConfig, type Env } from "../config";
import { extForMime, providerFetch, readJson, toBlob } from "../http";
import { chatJson, llmExtractVia, type ChatJsonOptions } from "../llm-extract";

export function createOpenAIProviders(env: Env = process.env) {
  const cfg = () => openaiConfig(env);

  const stt: SttProvider = {
    id: "openai",
    get model() {
      return cfg().sttModel;
    },
    isConfigured: () => !!cfg().apiKey,
    supports: () => true,
    async transcribe(req) {
      const c = cfg();
      if (!c.apiKey) throw new ProviderError("openai", "not_configured", "OPENAI_API_KEY missing");
      const form = new FormData();
      form.append("file", toBlob(req.audio, req.mimeType), `audio.${extForMime(req.mimeType)}`);
      form.append("model", c.sttModel);
      form.append("response_format", "json");
      // gpt-transcribe takes a `languages` array instead of `language`; let it auto-detect.
      if (req.lang !== "auto" && !c.sttModel.startsWith("gpt-transcribe")) form.append("language", req.lang);
      const res = await providerFetch("openai", `${c.baseUrl}/audio/transcriptions`, {
        method: "POST",
        headers: { authorization: `Bearer ${c.apiKey}` },
        body: form,
        signal: req.signal,
      });
      const body = await readJson<{ text?: unknown }>("openai", res);
      if (typeof body.text !== "string") throw new ProviderError("openai", "invalid_response", "No text field");
      return { transcript: body.text.trim(), model: c.sttModel };
    },
  };

  const tts: TtsProvider = {
    id: "openai",
    get model() {
      return cfg().ttsModel;
    },
    isConfigured: () => !!cfg().apiKey,
    supports: () => true,
    async synthesize(req) {
      const c = cfg();
      if (!c.apiKey) throw new ProviderError("openai", "not_configured", "OPENAI_API_KEY missing");
      const res = await providerFetch("openai", `${c.baseUrl}/audio/speech`, {
        method: "POST",
        headers: { authorization: `Bearer ${c.apiKey}`, "content-type": "application/json" },
        body: JSON.stringify({ model: c.ttsModel, voice: c.ttsVoice, input: req.text, response_format: "wav" }),
        signal: req.signal,
      });
      const audio = await res.arrayBuffer();
      if (audio.byteLength === 0) throw new ProviderError("openai", "invalid_response", "Empty audio");
      return { audio, mimeType: res.headers.get("content-type")?.startsWith("audio/") ? res.headers.get("content-type")! : "audio/wav", model: c.ttsModel };
    },
  };

  const llm: LlmProvider = {
    id: "openai",
    get model() {
      return cfg().llmModel;
    },
    isConfigured: () => !!cfg().apiKey,
    async extract(req) {
      const c = cfg();
      if (!c.apiKey) throw new ProviderError("openai", "not_configured", "OPENAI_API_KEY missing");
      return llmExtractVia(
        {
          provider: "openai",
          url: `${c.baseUrl}/chat/completions`,
          headers: { authorization: `Bearer ${c.apiKey}` },
          model: c.llmModel,
          format: "json_schema",
          extra: c.llmReasoningEffort ? { reasoning_effort: c.llmReasoningEffort } : undefined,
          signal: req.signal,
        },
        req.transcript,
        req.lang,
        req.deterministic,
      );
    },
    async chat(req) {
      const c = cfg();
      if (!c.apiKey) throw new ProviderError("openai", "not_configured", "OPENAI_API_KEY missing");
      const base: Omit<ChatJsonOptions, "messages"> = {
          provider: "openai",
          url: `${c.baseUrl}/chat/completions`,
          headers: { authorization: `Bearer ${c.apiKey}` },
          model: c.llmModel,
          format: "json_schema",
          extra: c.llmReasoningEffort ? { reasoning_effort: c.llmReasoningEffort } : undefined,
          signal: req.signal,
        };
      return chatJson({
        ...base,
        extra: { ...base.extra, ...(req.maxTokens ? { max_completion_tokens: req.maxTokens } : {}) },
        messages: req.messages,
        schema: req.schema,
        schemaName: req.schemaName,
      });
    },
  };

  return { stt, tts, llm };
}
