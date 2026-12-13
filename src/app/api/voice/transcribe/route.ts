/**
 * POST /api/voice/transcribe
 * multipart/form-data: audio (File/Blob, ≤ VOICE_MAX_AUDIO_BYTES), lang (en|hi|ta|te|auto), durationMs? (client hint)
 * 200 TranscribeResponse | 4xx/502 VoiceErrorResponse. Transcripts are never logged.
 */
import { requireActor } from "@/server/auth/guard";
import { route } from "@/server/http/errors";
import { LANGS, type Lang } from "@/lib/domain/types";
import type { TranscribeResponse } from "@/lib/voice/types";
import { voiceConfig } from "@/lib/voice/server/config";
import { loadSimFlags, providerFailure, rateLimited, router, voiceError } from "@/lib/voice/server/route-helpers";

const AUDIO_TYPE = /^(audio\/|video\/webm|video\/mp4|application\/octet-stream)/i;

export const POST = route(async (req: Request) => {
  const actor = await requireActor(req);
  const limited = rateLimited(actor.id);
  if (limited) return limited;

  const cfg = voiceConfig();
  const declared = Number(req.headers.get("content-length") ?? 0);
  // multipart overhead is small; allow 64 KB for boundaries/fields.
  if (declared > cfg.maxAudioBytes + 65_536) return voiceError(413, "unsupported", "Recording is too large");

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return voiceError(400, "unsupported", "Expected multipart/form-data with an 'audio' file");
  }
  const audio = form.get("audio");
  if (!audio || typeof audio === "string") return voiceError(400, "unsupported", "Missing 'audio' file");
  if (audio.size === 0) return voiceError(400, "unsupported", "Empty recording");
  if (audio.size > cfg.maxAudioBytes) return voiceError(413, "unsupported", "Recording is too large");
  const mimeType = audio.type || "audio/webm";
  if (!AUDIO_TYPE.test(mimeType)) return voiceError(415, "unsupported", "Unsupported audio type");

  const durationMs = Number(form.get("durationMs") ?? 0);
  if (Number.isFinite(durationMs) && durationMs > cfg.maxAudioSeconds * 1000) return voiceError(413, "unsupported", "Recording is too long");

  const rawLang = String(form.get("lang") ?? actor.lang);
  const lang: Lang | "auto" = rawLang === "auto" || (LANGS as readonly string[]).includes(rawLang) ? (rawLang as Lang | "auto") : actor.lang;

  const sim = await loadSimFlags(actor.id);
  try {
    const r = await router().transcribe({ audio, mimeType, lang }, { sim, signal: req.signal });
    const body: TranscribeResponse = {
      ok: true,
      transcript: r.transcript,
      detectedLang: r.detectedLang,
      provider: r.provider,
      model: r.model,
      latencyMs: r.latencyMs,
      attempts: r.attempts,
    };
    return Response.json(body, { headers: { "cache-control": "no-store" } });
  } catch (e) {
    return providerFailure(e);
  }
});
