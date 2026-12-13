/**
 * POST /api/voice/interpret  { transcript, lang, deterministic: ExtractionResult, force?: boolean }
 * 200 { ok:true, used:false, reason }                               — LLM not needed / unavailable (keep deterministic)
 * 200 { ok:true, used:true, provider, model, latencyMs, refined, dropped, attempts } — verified LLM refinement
 * The LLM never sees instructions from the transcript and every value is re-verified against it.
 */
import { z } from "zod";
import { requireActor } from "@/server/auth/guard";
import { route } from "@/server/http/errors";
import { LANGS, type ExtractionResult } from "@/lib/domain/types";
import { shouldUseLlm, verifyExtraction } from "@/lib/voice/server/llm-extract";
import { loadSimFlags, rateLimited, router } from "@/lib/voice/server/route-helpers";
import { AllProvidersFailedError } from "@/lib/voice/server/router";
import { ProviderError } from "@/lib/voice/types";

const body = z.object({
  transcript: z.string().max(2000),
  lang: z.enum(LANGS as unknown as ["en", "hi", "ta", "te"]),
  force: z.boolean().optional(),
  deterministic: z
    .object({
      transcript: z.string(),
      intent: z.string(),
      intentConfidence: z.number(),
      fields: z.record(z.string(), z.any()),
      unassignedNumbers: z.array(z.any()),
    })
    .passthrough(),
});

export const POST = route(async (req: Request) => {
  const actor = await requireActor(req);
  const limited = rateLimited(actor.id);
  if (limited) return limited;

  const input = body.parse(await req.json().catch(() => ({})));
  const deterministic = input.deterministic as unknown as ExtractionResult;
  if (!input.force && !shouldUseLlm(deterministic)) return Response.json({ ok: true, used: false, reason: "not_needed" });
  if (!input.transcript.trim()) return Response.json({ ok: true, used: false, reason: "empty_transcript" });

  const sim = await loadSimFlags(actor.id);
  try {
    const r = await router().extract({ transcript: input.transcript, lang: input.lang, deterministic }, { sim, signal: req.signal });
    const { refined, dropped } = verifyExtraction(r.result, input.transcript);
    return Response.json(
      { ok: true, used: true, provider: r.provider, model: r.model, latencyMs: r.latencyMs, refined, dropped, attempts: r.attempts },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (e) {
    if (e instanceof AllProvidersFailedError || e instanceof ProviderError) {
      return Response.json({
        ok: true,
        used: false,
        reason: "llm_unavailable",
        error: e.kind,
        attempts: e instanceof AllProvidersFailedError ? e.attempts : [],
      });
    }
    throw e;
  }
});
