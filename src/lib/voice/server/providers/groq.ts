/**
 * Groq adapters (console.groq.com/docs, verified 2026-12):
 *  STT  POST {base}/audio/transcriptions  multipart: file, model, language (ISO-639-1), response_format=json → { text }
 *       25 MB direct-upload limit; flac/mp3/mp4/mpeg/mpga/m4a/ogg/wav/webm.
 *  LLM  POST {base}/chat/completions      strict json_schema on openai/gpt-oss-20b|120b.
 * Groq has no Indic TTS, so no TtsProvider.
 */
import { ProviderError, type LlmProvider, type SttProvider } from "@/lib/voice/types";
import { groqConfig, type Env } from "../config";
import { extForMime, providerFetch, readJson, toBlob } from "../http";
import { chatJson, llmExtractVia, type ChatJsonOptions } from "../llm-extract";

export function createGroqProviders(env: Env = process.env) {
  const cfg = () => groqConfig(env);

  const stt: SttProvider = {
    id: "groq",
    get model() {
      return cfg().sttModel;
    },
    isConfigured: () => !!cfg().apiKey,
    supports: () => true,
    async transcribe(req) {
      const c = cfg();
      if (!c.apiKey) throw new ProviderError("groq", "not_configured", "GROQ_API_KEY missing");
      const form = new FormData();
      form.append("file", toBlob(req.audio, req.mimeType), `audio.${extForMime(req.mimeType)}`);
      form.append("model", c.sttModel);
      form.append("response_format", "json");
      form.append("temperature", "0");
      if (req.lang !== "auto") form.append("language", req.lang);
      const res = await providerFetch("groq", `${c.baseUrl}/audio/transcriptions`, {
        method: "POST",
        headers: { authorization: `Bearer ${c.apiKey}` },
        body: form,
        signal: req.signal,
      });
      const body = await readJson<{ text?: unknown }>("groq", res);
      if (typeof body.text !== "string") throw new ProviderError("groq", "invalid_response", "No text field");
      return { transcript: body.text.trim(), model: c.sttModel };
    },
  };

  const llm: LlmProvider = {
    id: "groq",
    get model() {
      return cfg().llmModel;
    },
    isConfigured: () => !!cfg().apiKey,
    async extract(req) {
      const c = cfg();
      if (!c.apiKey) throw new ProviderError("groq", "not_configured", "GROQ_API_KEY missing");
      const strict = /gpt-oss-(20b|120b)|qwen3|muse-spark/.test(c.llmModel);
      return llmExtractVia(
        {
          provider: "groq",
          url: `${c.baseUrl}/chat/completions`,
          headers: { authorization: `Bearer ${c.apiKey}` },
          model: c.llmModel,
          format: strict ? "json_schema" : "json_object",
          extra: { temperature: 0, max_completion_tokens: 1024 },
          signal: req.signal,
        },
        req.transcript,
        req.lang,
        req.deterministic,
      );
    },
    async chat(req) {
      const c = cfg();
      if (!c.apiKey) throw new ProviderError("groq", "not_configured", "GROQ_API_KEY missing");
      const strict = /gpt-oss-(20b|120b)|qwen3|muse-spark/.test(c.llmModel);
      const base: Omit<ChatJsonOptions, "messages"> = {
          provider: "groq",
          url: `${c.baseUrl}/chat/completions`,
          headers: { authorization: `Bearer ${c.apiKey}` },
          model: c.llmModel,
          format: strict ? "json_schema" : "json_object",
          extra: { temperature: 0, max_completion_tokens: 1024 },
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

  return { stt, llm };
}
