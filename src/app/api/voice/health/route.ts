/**
 * GET /api/voice/health returns { ok:true, data: ProviderHealth[], candidates: { stt, tts, llm } }
 * Diagnostics only: provider ids, models, circuit state, latency. No keys, no transcripts.
 */
import { requireActor } from "@/server/auth/guard";
import { route } from "@/server/http/errors";
import { router } from "@/lib/voice/server/route-helpers";

export const GET = route(async (req: Request) => {
  await requireActor(req);
  const r = router();
  return Response.json(
    { ok: true, data: r.healthSnapshot(), candidates: { stt: r.candidates("stt"), tts: r.candidates("tts"), llm: r.candidates("llm") } },
    { headers: { "cache-control": "no-store" } },
  );
});
