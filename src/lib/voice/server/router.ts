/**
 * Provider router: env-ordered fallback chain with per-attempt timeouts, at most one retry for
 * retryable errors, a per-provider circuit breaker and health metrics. It never fabricates output:
 * when every provider fails it throws AllProvidersFailedError carrying the attempts list.
 */
import type { ExtractionResult, Lang } from "@/lib/domain/types";
import {
  ProviderError,
  type LlmChatRequest,
  type LlmExtractRequest,
  type LlmProvider,
  type ProviderErrorKind,
  type ProviderHealth,
  type ProviderId,
  type SimulationFlags,
  type SttProvider,
  type SttRequest,
  type SttResult,
  type TranscribeResponse,
  type TtsProvider,
  type TtsRequest,
  type TtsResult,
} from "@/lib/voice/types";
import { voiceConfig, type Env, type VoiceConfig } from "./config";
import { HealthRegistry, type ProviderEventSink } from "./health";
import { anySignal, mapThrown } from "./http";
import { isSimulated, simulatedFailure, type Layer } from "./simulation";
import { createGroqProviders } from "./providers/groq";
import { createGnaniProviders } from "./providers/gnani";
import { createOpenAIProviders } from "./providers/openai";
import { createSarvamProviders } from "./providers/sarvam";

export type Attempt = TranscribeResponse["attempts"][number];

export class AllProvidersFailedError extends ProviderError {
  constructor(
    public layer: Layer,
    public attempts: Attempt[],
    kind: ProviderErrorKind,
    message: string,
  ) {
    super(attempts.at(-1)?.provider ?? "deterministic", kind, message, false);
    this.name = "AllProvidersFailedError";
  }
}

interface BaseProvider {
  id: ProviderId;
  model: string;
  isConfigured(): boolean;
}

export interface RouterDeps {
  stt: SttProvider[];
  tts: TtsProvider[];
  llm: LlmProvider[];
  config: VoiceConfig;
  now?: () => number;
  /** Optional persistence hook (e.g. provider_events table). Must not throw or block. */
  sink?: ProviderEventSink;
}

export interface RouteOptions {
  sim?: SimulationFlags;
  /** Outer signal (client disconnected). It stops the whole chain. */
  signal?: AbortSignal;
}

export class VoiceRouter {
  readonly health: HealthRegistry;
  private now: () => number;

  constructor(private deps: RouterDeps) {
    this.now = deps.now ?? Date.now;
    this.health = new HealthRegistry(deps.config.breakerThreshold, deps.config.breakerCooldownMs, this.now);
    this.refreshRegistry();
  }

  private ordered<P extends BaseProvider>(providers: P[], order: ProviderId[]): P[] {
    return order.map((id) => providers.find((p) => p.id === id)).filter((p): p is P => !!p);
  }

  private refreshRegistry() {
    const { stt, tts, llm, config } = this.deps;
    for (const p of this.ordered(stt, config.sttOrder)) this.health.register("stt", p.id, p.model, p.isConfigured());
    for (const p of this.ordered(tts, config.ttsOrder)) this.health.register("tts", p.id, p.model, p.isConfigured());
    for (const p of this.ordered(llm, config.llmOrder)) this.health.register("llm", p.id, p.model, p.isConfigured());
  }

  healthSnapshot(): ProviderHealth[] {
    this.refreshRegistry();
    return this.health.snapshot();
  }

  /** Providers that would be tried for this layer/lang, in order (configured + supported). */
  candidates(layer: Layer, lang?: Lang | "auto"): ProviderId[] {
    const { stt, tts, llm, config } = this.deps;
    if (layer === "stt") return this.ordered(stt, config.sttOrder).filter((p) => p.isConfigured() && (!lang || p.supports(lang))).map((p) => p.id);
    if (layer === "tts")
      return this.ordered(tts, config.ttsOrder).filter((p) => p.isConfigured() && (!lang || lang === "auto" || p.supports(lang))).map((p) => p.id);
    return this.ordered(llm, config.llmOrder).filter((p) => p.isConfigured()).map((p) => p.id);
  }

  async transcribe(req: Omit<SttRequest, "signal">, opts: RouteOptions = {}): Promise<SttResult & { attempts: Attempt[] }> {
    const list = this.ordered(this.deps.stt, this.deps.config.sttOrder).filter((p) => p.supports(req.lang));
    const r = await this.run("stt", list, this.deps.config.sttTimeoutMs, opts, (p, signal) => p.transcribe({ ...req, signal }));
    return { ...r.value, provider: r.provider, latencyMs: r.latencyMs, attempts: r.attempts };
  }

  async synthesize(req: Omit<TtsRequest, "signal">, opts: RouteOptions = {}): Promise<TtsResult & { attempts: Attempt[] }> {
    const list = this.ordered(this.deps.tts, this.deps.config.ttsOrder).filter((p) => p.supports(req.lang));
    const r = await this.run("tts", list, this.deps.config.ttsTimeoutMs, opts, (p, signal) => p.synthesize({ ...req, signal }));
    return { ...r.value, provider: r.provider, latencyMs: r.latencyMs, attempts: r.attempts };
  }

  /** Returns the provider's UNVERIFIED partial; callers must run verifyExtraction(). */
  async extract(
    req: Omit<LlmExtractRequest, "signal">,
    opts: RouteOptions = {},
  ): Promise<{ result: Partial<ExtractionResult>; provider: ProviderId; model: string; latencyMs: number; attempts: Attempt[] }> {
    const list = this.ordered(this.deps.llm, this.deps.config.llmOrder);
    const r = await this.run("llm", list, this.deps.config.llmTimeoutMs, opts, (p, signal) => p.extract({ ...req, signal }));
    return { result: r.value, provider: r.provider, model: r.model, latencyMs: r.latencyMs, attempts: r.attempts };
  }

  /** Structured JSON from the first LLM that answers; UNVERIFIED, callers must check it. */
  async chat(
    req: Omit<LlmChatRequest, "signal">,
    opts: RouteOptions = {},
  ): Promise<{ result: unknown; provider: ProviderId; model: string; latencyMs: number; attempts: Attempt[] }> {
    const list = this.ordered(this.deps.llm, this.deps.config.llmOrder).filter((p) => typeof p.chat === "function");
    const r = await this.run("llm", list, this.deps.config.llmTimeoutMs, opts, (p, signal) => p.chat!({ ...req, signal }));
    return { result: r.value, provider: r.provider, model: r.model, latencyMs: r.latencyMs, attempts: r.attempts };
  }

  private emit(layer: Layer, provider: ProviderId, ok: boolean, latencyMs: number, errorKind?: ProviderErrorKind, simulated?: boolean) {
    if (!this.deps.sink) return;
    try {
      this.deps.sink({ layer, provider, ok, latencyMs, errorKind, simulated });
    } catch {
      /* telemetry must never break the request */
    }
  }

  private async run<P extends BaseProvider, R>(
    layer: Layer,
    providers: P[],
    timeoutMs: number,
    opts: RouteOptions,
    call: (p: P, signal: AbortSignal) => Promise<R>,
  ): Promise<{ value: R; provider: ProviderId; model: string; latencyMs: number; attempts: Attempt[] }> {
    const attempts: Attempt[] = [];
    let index = 0;
    let skippedOpen = 0;

    for (const p of providers) {
      if (!p.isConfigured()) continue;
      this.health.register(layer, p.id, p.model, true);
      if (!this.health.tryAcquire(layer, p.id)) {
        skippedOpen++;
        continue;
      }
      for (let tryNo = 0; tryNo <= this.deps.config.maxRetries; tryNo++) {
        if (tryNo > 0 && !this.health.tryAcquire(layer, p.id)) break;
        const started = this.now();
        try {
          const injected = simulatedFailure(opts.sim, layer, p.id, index);
          if (injected) throw injected;
          const value = await withTimeout(p.id, timeoutMs, opts.signal, (signal) => call(p, signal));
          const latencyMs = this.now() - started;
          this.health.recordSuccess(layer, p.id, latencyMs);
          this.emit(layer, p.id, true, latencyMs);
          attempts.push({ provider: p.id, ok: true, latencyMs });
          return { value, provider: p.id, model: p.model, latencyMs, attempts };
        } catch (e) {
          const err = mapThrown(p.id, e);
          const latencyMs = this.now() - started;
          if (opts.signal?.aborted) {
            this.health.release(layer, p.id);
            throw new AllProvidersFailedError(layer, attempts, "timeout", "Request aborted by caller");
          }
          const simulated = isSimulated(err);
          this.health.recordFailure(layer, p.id, err.kind, !simulated);
          this.emit(layer, p.id, false, latencyMs, err.kind, simulated);
          attempts.push({ provider: p.id, ok: false, kind: err.kind, latencyMs });
          if (!(err.retryable && !simulated)) break;
        }
      }
      index++;
    }

    if (!attempts.length) {
      const kind: ProviderErrorKind = skippedOpen ? "network" : "not_configured";
      throw new AllProvidersFailedError(
        layer,
        attempts,
        kind,
        skippedOpen ? `All ${layer} providers are temporarily disabled (circuit open)` : `No ${layer} provider is configured for this language`,
      );
    }
    const kinds = new Set(attempts.map((a) => a.kind));
    const kind = kinds.size === 1 ? attempts[0].kind! : attempts.at(-1)!.kind!;
    throw new AllProvidersFailedError(layer, attempts, kind, `All ${layer} providers failed`);
  }
}

/** Run `fn` with a hard timeout; aborts the provider's fetch and rejects even if the provider ignores the signal. */
export async function withTimeout<R>(provider: ProviderId, ms: number, outer: AbortSignal | undefined, fn: (signal: AbortSignal) => Promise<R>): Promise<R> {
  const ctrl = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const signal = anySignal([ctrl.signal, outer])!;
  const guard = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      ctrl.abort();
      reject(new ProviderError(provider, "timeout", `No response within ${ms} ms`));
    }, ms);
    signal.addEventListener("abort", () => reject(new ProviderError(provider, "timeout", "Aborted")), { once: true });
  });
  try {
    return await Promise.race([fn(signal), guard]);
  } finally {
    clearTimeout(timer);
  }
}

// ---------------------------------------------------------------------------
// Default instance (per server instance; survives dev HMR)
// ---------------------------------------------------------------------------

export function createVoiceRouter(env: Env = process.env, sink?: ProviderEventSink, now?: () => number): VoiceRouter {
  const sarvam = createSarvamProviders(env);
  const groq = createGroqProviders(env);
  const openai = createOpenAIProviders(env);
  const gnani = createGnaniProviders(env);
  return new VoiceRouter({
    stt: [sarvam.stt, gnani.stt, groq.stt, openai.stt],
    tts: [sarvam.tts, openai.tts],
    llm: [sarvam.llm, groq.llm, openai.llm],
    config: voiceConfig(env),
    sink,
    now,
  });
}

type G = typeof globalThis & { __bolsakhiVoiceRouter?: VoiceRouter };

export function getVoiceRouter(sink?: ProviderEventSink): VoiceRouter {
  const g = globalThis as G;
  if (!g.__bolsakhiVoiceRouter) g.__bolsakhiVoiceRouter = createVoiceRouter(process.env, sink);
  return g.__bolsakhiVoiceRouter;
}
