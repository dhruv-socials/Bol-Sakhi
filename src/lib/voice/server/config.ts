/**
 * Voice configuration from environment. Every model id is overridable; defaults were verified
 * against official provider docs (see ../PROVIDERS.md). Read lazily so tests can mutate env.
 */
import type { ProviderId } from "@/lib/voice/types";

export type Env = Record<string, string | undefined>;

const str = (env: Env, k: string, d: string) => (env[k]?.trim() ? env[k]!.trim() : d);
const num = (env: Env, k: string, d: number) => {
  const v = Number(env[k]);
  return Number.isFinite(v) && v > 0 ? v : d;
};
const list = (env: Env, k: string, d: ProviderId[]): ProviderId[] => {
  const raw = env[k]?.trim();
  if (!raw) return d;
  return raw
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean) as ProviderId[];
};

export interface VoiceConfig {
  sttOrder: ProviderId[];
  ttsOrder: ProviderId[];
  llmOrder: ProviderId[];
  sttTimeoutMs: number;
  ttsTimeoutMs: number;
  llmTimeoutMs: number;
  /** Retries on the SAME provider for retryable (network/5xx) errors. Capped at 1. */
  maxRetries: number;
  breakerThreshold: number;
  breakerCooldownMs: number;
  maxAudioBytes: number;
  maxAudioSeconds: number;
  maxTtsChars: number;
  maxRequestsPerMinute: number;
}

export function voiceConfig(env: Env = process.env): VoiceConfig {
  return {
    sttOrder: list(env, "STT_ORDER", ["sarvam", "gnani", "groq", "openai"]),
    ttsOrder: list(env, "TTS_ORDER", ["sarvam", "openai"]),
    llmOrder: list(env, "LLM_ORDER", ["sarvam", "groq", "openai"]),
    sttTimeoutMs: num(env, "VOICE_STT_TIMEOUT_MS", 12_000),
    ttsTimeoutMs: num(env, "VOICE_TTS_TIMEOUT_MS", 8_000),
    llmTimeoutMs: num(env, "VOICE_LLM_TIMEOUT_MS", 8_000),
    maxRetries: Math.min(1, Math.max(0, Number(env.VOICE_MAX_RETRIES ?? 1) || 0)),
    breakerThreshold: num(env, "VOICE_BREAKER_THRESHOLD", 3),
    breakerCooldownMs: num(env, "VOICE_BREAKER_COOLDOWN_MS", 60_000),
    // Vercel Functions reject request bodies over 4.5 MB; stay safely below.
    maxAudioBytes: num(env, "VOICE_MAX_AUDIO_BYTES", 4_000_000),
    maxAudioSeconds: num(env, "VOICE_MAX_AUDIO_SECONDS", 30),
    maxTtsChars: num(env, "VOICE_MAX_TTS_CHARS", 600),
    maxRequestsPerMinute: num(env, "VOICE_MAX_REQUESTS_PER_MINUTE", 30),
  };
}

/** Provider model ids + keys. */
export function sarvamConfig(env: Env = process.env) {
  return {
    apiKey: env.SARVAM_API_KEY?.trim() || undefined,
    baseUrl: str(env, "SARVAM_BASE_URL", "https://api.sarvam.ai"),
    sttModel: str(env, "SARVAM_STT_MODEL", "saaras:v4"),
    /** saaras only: transcribe | translate | verbatim | translit | codemix */
    sttMode: str(env, "SARVAM_STT_MODE", "codemix"),
    ttsModel: str(env, "SARVAM_TTS_MODEL", "bulbul:v4-flash"),
    ttsSpeaker: env.SARVAM_TTS_SPEAKER?.trim() || undefined,
    ttsSampleRate: num(env, "SARVAM_TTS_SAMPLE_RATE", 22050),
    /** Compressed by default: a spoken read-back is ~40 KB as mp3 vs ~400 KB as wav on a rural link. */
    ttsCodec: str(env, "SARVAM_TTS_CODEC", "mp3"),
    ttsPace: env.SARVAM_TTS_PACE ? num(env, "SARVAM_TTS_PACE", 1) : undefined,
    llmModel: str(env, "SARVAM_LLM_MODEL", "sarvam-105b"),
  };
}

export function gnaniConfig(env: Env = process.env) {
  return {
    apiKey: env.GNANI_API_KEY?.trim() || undefined,
    baseUrl: str(env, "GNANI_BASE_URL", "https://api.vachana.ai"),
    sttModel: str(env, "GNANI_STT_MODEL", "prisma-v3.0"),
    /** codemix keeps English words in English inside Hindi/Tamil/Telugu speech. */
    sttFormat: str(env, "GNANI_STT_FORMAT", "codemix"),
  };
}

export function groqConfig(env: Env = process.env) {
  return {
    apiKey: env.GROQ_API_KEY?.trim() || undefined,
    baseUrl: str(env, "GROQ_BASE_URL", "https://api.groq.com/openai/v1"),
    sttModel: str(env, "GROQ_STT_MODEL", "whisper-large-v3"),
    llmModel: str(env, "GROQ_LLM_MODEL", "openai/gpt-oss-20b"),
  };
}

export function openaiConfig(env: Env = process.env) {
  return {
    apiKey: env.OPENAI_API_KEY?.trim() || undefined,
    baseUrl: str(env, "OPENAI_BASE_URL", "https://api.openai.com/v1"),
    sttModel: str(env, "OPENAI_STT_MODEL", "gpt-4o-mini-transcribe"),
    ttsModel: str(env, "OPENAI_TTS_MODEL", "gpt-4o-mini-tts"),
    ttsVoice: str(env, "OPENAI_TTS_VOICE", "coral"),
    llmModel: str(env, "OPENAI_LLM_MODEL", "gpt-6-luna"),
    llmReasoningEffort: env.OPENAI_LLM_REASONING_EFFORT?.trim() || undefined,
  };
}
