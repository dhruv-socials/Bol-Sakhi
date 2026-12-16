/**
 * Gnani (Vachana) speech-to-text adapter (docs.gnani.ai, verified 2026-12):
 *  STT  POST {base}/stt/v3   multipart: audio_file, language_code, model, format   header X-API-Key-ID
 *       returns { success, transcript, detected_language_code, request_id }
 * Audio up to 30 s; WAV/MP3/OGG/FLAC/AAC/M4A (webm is sent as-is and resampled server-side).
 * Only one request at a time per key (HTTP 429 otherwise), so it is a fallback by default.
 * Enable with GNANI_API_KEY; put it first with STT_ORDER=gnani,sarvam,groq,openai.
 */
import type { Lang } from "@/lib/domain/types";
import { ProviderError, type SttProvider } from "@/lib/voice/types";
import { gnaniConfig, type Env } from "../config";
import { BCP47, extForMime, providerFetch, readJson, toBlob } from "../http";

const LANGS: Lang[] = ["en", "hi", "ta", "te"];

/** Names and words Sakhi must hear right, passed as recogniser hints. */
const KEYTERMS = ["Sakhi", "Anganwadi", "THR", "ration", "hot meal", "registration", "सखी", "आंगनवाड़ी"];

export function createGnaniProviders(env: Env = process.env) {
  const cfg = () => gnaniConfig(env);

  const stt: SttProvider = {
    id: "gnani",
    get model() {
      return cfg().sttModel;
    },
    isConfigured: () => !!cfg().apiKey,
    supports: (lang) => lang === "auto" || LANGS.includes(lang),
    async transcribe(req) {
      const c = cfg();
      if (!c.apiKey) throw new ProviderError("gnani", "not_configured", "GNANI_API_KEY missing");
      const form = new FormData();
      form.append("audio_file", toBlob(req.audio, req.mimeType), `audio.${extForMime(req.mimeType)}`);
      form.append("model", c.sttModel);
      // Workers mix English words into Hindi/Tamil/Telugu: allow the language plus English.
      form.append("language_code", req.lang === "auto" ? "indic-auto" : req.lang === "en" ? "en-IN" : `${BCP47[req.lang]},en-IN`);
      form.append("format", c.sttFormat);
      if (c.sttModel.startsWith("prisma-v3")) form.append("keyterms", JSON.stringify(KEYTERMS));
      const res = await providerFetch("gnani", `${c.baseUrl}/stt/v3`, {
        method: "POST",
        headers: { "X-API-Key-ID": c.apiKey },
        body: form,
        signal: req.signal,
      });
      const body = await readJson<{ success?: boolean; transcript?: unknown; detected_language_code?: unknown }>("gnani", res);
      if (body.success === false || typeof body.transcript !== "string") throw new ProviderError("gnani", "invalid_response", "No transcript field");
      return {
        transcript: body.transcript.trim(),
        detectedLang: typeof body.detected_language_code === "string" ? body.detected_language_code : undefined,
        model: c.sttModel,
      };
    },
  };

  return { stt };
}
