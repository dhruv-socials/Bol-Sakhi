/** Shared plumbing for /api/voice/* route handlers. */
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

/** Per-user server-side simulation flags; a lookup failure must never break the voice path. */
export async function loadSimFlags(userId: string): Promise<SimulationFlags> {
  try {
    return await getSimFlags(getDb(), userId);
  } catch {
    return NO_SIMULATION;
  }
}

/** Returns a 429 response when the user exceeded VOICE_MAX_REQUESTS_PER_MINUTE, else null. */
export function rateLimited(userId: string): Response | null {
  const r = getVoiceLimiter(voiceConfig().maxRequestsPerMinute).check(userId);
  if (r.ok) return null;
  const body: VoiceErrorResponse = { ok: false, error: "rate_limited", message: "Too many voice requests; please wait a moment", attempts: [] };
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
