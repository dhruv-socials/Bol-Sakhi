/**
 * Sarvam AI adapters (docs.sarvam.ai, verified 2026-12):
 *  STT  POST {base}/speech-to-text        multipart: file, model, language_code, mode   header api-subscription-key
 *  TTS  POST {base}/text-to-speech        JSON: text, language_code, model, speaker, speech_sample_rate, output_audio_codec → { audios: [base64] }
 *  LLM  POST {base}/v1/chat/completions   OpenAI-shaped, Authorization: Bearer
 */
import type { Lang } from "@/lib/domain/types";
import { ProviderError, type LlmProvider, type SttProvider, type TtsProvider } from "@/lib/voice/types";
import { sarvamConfig, type Env } from "../config";
import { BCP47, extForMime, providerFetch, readJson, toBlob } from "../http";
import { chatJson, llmExtractVia, type ChatJsonOptions } from "../llm-extract";

/** Content types for Sarvam's output_audio_codec values the browser can play. */
const TTS_MIME: Record<string, string> = {
  mp3: "audio/mpeg",
  wav: "audio/wav",
  opus: "audio/ogg",
  aac: "audio/aac",
  flac: "audio/flac",
};

const LANGS: Lang[] = ["en", "hi", "ta", "te"];

/** Default speaker per model. Speakers are model-specific (mismatch → HTTP 400), so only set one for bulbul:v3. */
export function defaultSarvamSpeaker(model: string): string | undefined {
  return model.startsWith("bulbul:v3") ? "priya" : undefined;
}

export function createSarvamProviders(env: Env = process.env) {
  const cfg = () => sarvamConfig(env);
  const key = () => cfg().apiKey;

  const stt: SttProvider = {
    id: "sarvam",
    get model() {
      return cfg().sttModel;
    },
    isConfigured: () => !!key(),
    supports: (lang) => lang === "auto" || LANGS.includes(lang),
    async transcribe(req) {
      const c = cfg();
      if (!c.apiKey) throw new ProviderError("sarvam", "not_configured", "SARVAM_API_KEY missing");
      const form = new FormData();
      form.append("file", toBlob(req.audio, req.mimeType), `audio.${extForMime(req.mimeType)}`);
      form.append("model", c.sttModel);
      form.append("language_code", req.lang === "auto" ? "unknown" : BCP47[req.lang]);
      if (c.sttModel.startsWith("saaras")) form.append("mode", c.sttMode);
      const res = await providerFetch("sarvam", `${c.baseUrl}/speech-to-text`, {
        method: "POST",
        headers: { "api-subscription-key": c.apiKey },
        body: form,
        signal: req.signal,
      });
      const body = await readJson<{ transcript?: unknown; language_code?: unknown }>("sarvam", res);
      if (typeof body.transcript !== "string") throw new ProviderError("sarvam", "invalid_response", "No transcript field");
      return {
        transcript: body.transcript.trim(),
        detectedLang: typeof body.language_code === "string" ? body.language_code : undefined,
        model: c.sttModel,
      };
    },
  };

  const tts: TtsProvider = {
    id: "sarvam",
    get model() {
      return cfg().ttsModel;
    },
    isConfigured: () => !!key(),
    supports: (lang) => LANGS.includes(lang),
    async synthesize(req) {
      const c = cfg();
      if (!c.apiKey) throw new ProviderError("sarvam", "not_configured", "SARVAM_API_KEY missing");
      const speaker = c.ttsSpeaker ?? defaultSarvamSpeaker(c.ttsModel);
      const payload: Record<string, unknown> = {
        text: req.text,
        language_code: BCP47[req.lang],
        model: c.ttsModel,
        speech_sample_rate: c.ttsSampleRate,
        output_audio_codec: c.ttsCodec,
      };
      if (speaker) payload.speaker = speaker;
      if (c.ttsPace) payload.pace = c.ttsPace;
      const res = await providerFetch("sarvam", `${c.baseUrl}/text-to-speech`, {
        method: "POST",
        headers: { "api-subscription-key": c.apiKey, "content-type": "application/json" },
        body: JSON.stringify(payload),
        signal: req.signal,
      });
      const body = await readJson<{ audios?: unknown }>("sarvam", res);
      const b64 = Array.isArray(body.audios) ? body.audios[0] : undefined;
      if (typeof b64 !== "string" || !b64) throw new ProviderError("sarvam", "invalid_response", "No audio in response");
      const buf = Buffer.from(b64, "base64");
      if (buf.length === 0) throw new ProviderError("sarvam", "invalid_response", "Empty audio");
      return { audio: buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer, mimeType: TTS_MIME[c.ttsCodec] ?? "audio/wav", model: c.ttsModel };
    },
  };

  const llm: LlmProvider = {
    id: "sarvam",
    get model() {
      return cfg().llmModel;
    },
    isConfigured: () => !!key(),
    async extract(req) {
      const c = cfg();
      if (!c.apiKey) throw new ProviderError("sarvam", "not_configured", "SARVAM_API_KEY missing");
      return llmExtractVia(
        {
          provider: "sarvam",
          url: `${c.baseUrl}/v1/chat/completions`,
          headers: { authorization: `Bearer ${c.apiKey}`, "api-subscription-key": c.apiKey },
          model: c.llmModel,
          format: "json_object",
          // null disables reasoning (latency); documented on the chat-completions reference.
          extra: { reasoning_effort: null, temperature: 0, max_tokens: 800 },
          signal: req.signal,
        },
        req.transcript,
        req.lang,
        req.deterministic,
      );
    },
    async chat(req) {
      const c = cfg();
      if (!c.apiKey) throw new ProviderError("sarvam", "not_configured", "SARVAM_API_KEY missing");
      const base: Omit<ChatJsonOptions, "messages"> = {
          provider: "sarvam",
          url: `${c.baseUrl}/v1/chat/completions`,
          headers: { authorization: `Bearer ${c.apiKey}`, "api-subscription-key": c.apiKey },
          model: c.llmModel,
          format: "json_object",
          // null disables reasoning (latency); documented on the chat-completions reference.
          extra: { reasoning_effort: null, temperature: 0, max_tokens: 800 },
          signal: req.signal,
        };
      return chatJson({
        ...base,
        extra: { ...base.extra, ...(req.maxTokens ? { max_tokens: req.maxTokens } : {}) },
        messages: req.messages,
        schema: req.schema,
        schemaName: req.schemaName,
      });
    },
  };

  return { stt, tts, llm };
}
