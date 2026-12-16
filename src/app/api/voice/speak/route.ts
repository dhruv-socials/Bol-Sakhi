/**
 * POST /api/voice/speak  { text: string (≤600), lang: en|hi|ta|te }
 * 200 audio bytes (content-type from provider, usually audio/wav) with headers x-provider, x-model, x-latency-ms, x-attempts
 * 502 { ok:false, error, message, attempts }. The client then falls back to speechSynthesis or a visual read-back.
 */
import { z } from "zod";
import { requireActor } from "@/server/auth/guard";
import { route } from "@/server/http/errors";
import { LANGS } from "@/lib/domain/types";
import { voiceConfig } from "@/lib/voice/server/config";
import { loadSimFlags, providerFailure, rateLimited, router, voiceError } from "@/lib/voice/server/route-helpers";

const body = z.object({
  text: z.string().trim().min(1),
  lang: z.enum(LANGS as unknown as ["en", "hi", "ta", "te"]),
});

export const POST = route(async (req: Request) => {
  const actor = await requireActor(req);
  const limited = rateLimited(actor.id);
  if (limited) return limited;

  const { text, lang } = body.parse(await req.json().catch(() => ({})));
  if (text.length > voiceConfig().maxTtsChars) return voiceError(413, "unsupported", "Text too long to speak");

  const sim = await loadSimFlags(actor.id);
  try {
    const r = await router().synthesize({ text, lang }, { sim, signal: req.signal });
    return new Response(r.audio, {
      headers: {
        "content-type": r.mimeType,
        "cache-control": "no-store",
        "x-provider": r.provider,
        "x-model": r.model,
        "x-latency-ms": String(r.latencyMs),
        "x-attempts": JSON.stringify(r.attempts),
      },
    });
  } catch (e) {
    return providerFailure(e);
  }
});
