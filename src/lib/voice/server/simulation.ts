/**
 * Failure simulation (pure logic). Flags come from the per-user server-side store
 * (`getSimFlags` in @/server/services/sim); the router consults them before each attempt so
 * simulated failures take the same fallback and attempts path as real ones.
 */
import { ProviderError, type ProviderId, type SimulationFlags } from "@/lib/voice/types";

export const NO_SIMULATION: SimulationFlags = { sttPrimaryTimeout: false, sttAllFail: false, llmFail: false, ttsFail: false, syncFail: false };

/** Marks an injected failure. The circuit breaker ignores these, so demo failures do not change real health metrics. */
export class SimulatedProviderError extends ProviderError {
  readonly simulated = true;
}

export function isSimulated(e: unknown): boolean {
  return e instanceof SimulatedProviderError;
}

export type Layer = "stt" | "tts" | "llm";

/**
 * Return the injected error for this attempt, or null.
 * @param index position among providers actually attempted in this request (0 = primary).
 */
export function simulatedFailure(flags: SimulationFlags | undefined, layer: Layer, provider: ProviderId, index: number): ProviderError | null {
  if (!flags) return null;
  if (layer === "stt") {
    if (flags.sttAllFail) return new SimulatedProviderError(provider, "simulated_failure", "Simulated: all cloud STT down");
    if (flags.sttPrimaryTimeout && index === 0) return new SimulatedProviderError(provider, "timeout", "Simulated: primary STT timeout");
  }
  if (layer === "tts" && flags.ttsFail) return new SimulatedProviderError(provider, "simulated_failure", "Simulated: TTS down");
  if (layer === "llm" && flags.llmFail) return new SimulatedProviderError(provider, "simulated_failure", "Simulated: LLM down");
  return null;
}

/** Coerce arbitrary JSON into SimulationFlags (unknown keys are ignored, non-booleans become false). */
export function normalizeSimulationFlags(input: unknown): SimulationFlags {
  const o = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
  return {
    sttPrimaryTimeout: o.sttPrimaryTimeout === true,
    sttAllFail: o.sttAllFail === true,
    llmFail: o.llmFail === true,
    ttsFail: o.ttsFail === true,
    syncFail: o.syncFail === true,
  };
}
