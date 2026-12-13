/**
 * Voice provider contracts. OWNER: lead coordinator (voice worker may extend).
 * Server-only adapters implement these; the client only talks to /api/voice/* routes.
 */
import type { ExtractionResult, Lang } from "@/lib/domain/types";

export type ProviderId =
  | "sarvam"
  | "groq"
  | "openai"
  | "gnani"
  | "anthropic"
  | "browser" // client-side Web Speech / speechSynthesis
  | "deterministic"; // local rule engine

export type ProviderErrorKind =
  | "not_configured"
  | "timeout"
  | "rate_limited"
  | "quota_exhausted"
  | "auth_failed"
  | "network"
  | "invalid_response"
  | "unsupported"
  | "simulated_failure"
  | "unknown";

export class ProviderError extends Error {
  constructor(
    public provider: ProviderId,
    public kind: ProviderErrorKind,
    message: string,
    public retryable = false,
  ) {
    super(message);
    this.name = "ProviderError";
  }
}

export interface SttRequest {
  audio: Blob | ArrayBuffer;
  mimeType: string;
  /** Hint; "auto" lets the provider detect (code-mixed). */
  lang: Lang | "auto";
  signal?: AbortSignal;
}

export interface SttResult {
  transcript: string;
  detectedLang?: string; // BCP-47 as returned by provider e.g. "hi-IN"
  provider: ProviderId;
  model: string;
  latencyMs: number;
}

export interface SttProvider {
  id: ProviderId;
  model: string;
  isConfigured(): boolean;
  supports(lang: Lang | "auto"): boolean;
  transcribe(req: SttRequest): Promise<Omit<SttResult, "provider" | "latencyMs">>;
}

export interface TtsRequest {
  text: string;
  lang: Lang;
  signal?: AbortSignal;
}

export interface TtsResult {
  audio: ArrayBuffer;
  mimeType: string;
  provider: ProviderId;
  model: string;
  latencyMs: number;
}

export interface TtsProvider {
  id: ProviderId;
  model: string;
  isConfigured(): boolean;
  supports(lang: Lang): boolean;
  synthesize(req: TtsRequest): Promise<Omit<TtsResult, "provider" | "latencyMs">>;
}

/** LLM is only an *assistant* to extraction; output is validated against the same schema. */
export interface LlmExtractRequest {
  transcript: string;
  lang: Lang;
  /** Deterministic result to refine; the LLM must not invent values absent from transcript. */
  deterministic: ExtractionResult;
  signal?: AbortSignal;
}

/** A general structured-output call (the assistant layer): JSON matching `schema`, unverified. */
export interface LlmChatRequest {
  messages: { role: "system" | "user"; content: string }[];
  schema: Record<string, unknown>;
  schemaName: string;
  maxTokens?: number;
  signal?: AbortSignal;
}

export interface LlmProvider {
  id: ProviderId;
  model: string;
  isConfigured(): boolean;
  extract(req: LlmExtractRequest): Promise<Partial<ExtractionResult>>;
  /** Structured JSON for any schema. Optional so test doubles may omit it. */
  chat?(req: LlmChatRequest): Promise<unknown>;
}

/** Diagnostics surface (no secrets, no transcripts). */
export interface ProviderHealth {
  id: ProviderId;
  layer: "stt" | "tts" | "llm";
  model: string;
  configured: boolean;
  circuit: "closed" | "open" | "half_open";
  lastSuccessAt?: string;
  lastErrorAt?: string;
  lastErrorKind?: ProviderErrorKind;
  p50LatencyMs?: number;
  requests: number;
  failures: number;
}

/** Failure simulation flags (diagnostics, supervisor/admin-only). */
export interface SimulationFlags {
  sttPrimaryTimeout: boolean;
  sttAllFail: boolean;
  llmFail: boolean;
  ttsFail: boolean;
  syncFail: boolean;
}

/** Shape returned by POST /api/voice/transcribe */
export interface TranscribeResponse {
  ok: true;
  transcript: string;
  detectedLang?: string;
  provider: ProviderId;
  model: string;
  latencyMs: number;
  /** Providers attempted before success, in order, with failure kinds. */
  attempts: { provider: ProviderId; ok: boolean; kind?: ProviderErrorKind; latencyMs: number }[];
}

export interface VoiceErrorResponse {
  ok: false;
  error: ProviderErrorKind;
  message: string;
  attempts: { provider: ProviderId; ok: boolean; kind?: ProviderErrorKind; latencyMs: number }[];
}
