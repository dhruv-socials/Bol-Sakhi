/** Shared helpers for /api/voice/* route handlers. */
import "server-only";
import { getDb } from "@/server/db/client";
import { getSimFlags } from "@/server/services/sim";
import { ProviderError, type SimulationFlags, type VoiceErrorResponse } from "@/lib/voice/types";
import { voiceConfig } from "./config";
import { getVoiceLimiter } from "./rate-limit";
import { AllProvidersFailedError, getVoiceRouter, type VoiceRouter } from "./router";
import { NO_SIMULATION } from "./simulation";
import { dbProviderEventSink } from "./telemetry";

export function router(): VoiceRouter {
  return getVoiceRouter(dbProviderEventSink);
}

/**
 * Simulation flags change only from the diagnostics screen, so voice requests reuse a
 * short-lived copy instead of making an extra database round trip on every turn.
 */
const SIM_TTL_MS = 10_000;
const simCache = new Map<string, { flags: SimulationFlags; at: number }>();

/** Drop the cached flags after a change (same server instance; others expire within the TTL). */
export function forgetSimFlags(userId: string) {
  simCache.delete(userId);
}

/** Per-user server-side simulation flags; a lookup failure must never break the voice path. */
export async function loadSimFlags(userId: string): Promise<SimulationFlags> {
  const hit = simCache.get(userId);
  if (hit && Date.now() - hit.at < SIM_TTL_MS) return hit.flags;
  try {
    const flags = await getSimFlags(getDb(), userId);
    if (simCache.size > 500) simCache.clear();
    simCache.set(userId, { flags, at: Date.now() });
    return flags;
  } catch {
    return NO_SIMULATION;
  }
}

/** Returns a 429 response when the user exceeded VOICE_MAX_REQUESTS_PER_MINUTE, else null. */
export function rateLimited(userId: string): Response | null {
  const r = getVoiceLimiter(voiceConfig().maxRequestsPerMinute).check(userId);
  if (r.ok) return null;
  const body: VoiceErrorResponse = { ok: false, error: "rate_limited", message: "Too many voice requests. Wait a moment and try again.", attempts: [] };
  return Response.json(body, { status: 429, headers: { "retry-after": String(Math.ceil(r.retryAfterMs / 1000)) } });
}

export function voiceError(status: number, error: VoiceErrorResponse["error"], message: string, attempts: VoiceErrorResponse["attempts"] = []) {
  const body: VoiceErrorResponse = { ok: false, error, message, attempts };
  return Response.json(body, { status, headers: { "cache-control": "no-store" } });
}

/** Map a router failure to a 502 VoiceErrorResponse; rethrow anything unexpected. */
export function providerFailure(e: unknown): Response {
  if (e instanceof AllProvidersFailedError) return voiceError(502, e.kind, e.message, e.attempts);
  if (e instanceof ProviderError) return voiceError(502, e.kind, e.message);
  throw e;
}
