import { desc, sql } from "drizzle-orm";
import { requireActor } from "@/server/auth/guard";
import { getDb, dbKind } from "@/server/db/client";
import { providerEvents } from "@/server/db/schema";
import { route } from "@/server/http/errors";
import { memoryHealth } from "@/server/services/memory";
import { getSimFlags } from "@/server/services/sim";

/** Technical diagnostics (supervisor/admin). No secrets, no transcripts. */
export const GET = route(async (req: Request) => {
  const actor = await requireActor(req, ["supervisor", "admin"]);
  const db = getDb();
  const t0 = Date.now();
  await db.execute(sql`select 1`);
  const dbLatencyMs = Date.now() - t0;
  const since = new Date(Date.now() - 24 * 3600_000);
  const stats = await db
    .select({
      provider: providerEvents.provider,
      layer: providerEvents.layer,
      requests: sql<number>`count(*)::int`,
      failures: sql<number>`sum(case when ${providerEvents.ok} then 0 else 1 end)::int`,
      p50: sql<number>`percentile_cont(0.5) within group (order by ${providerEvents.latencyMs})`,
      p95: sql<number>`percentile_cont(0.95) within group (order by ${providerEvents.latencyMs})`,
      lastOk: sql<string | null>`max(case when ${providerEvents.ok} then ${providerEvents.createdAt} end)`,
      lastError: sql<string | null>`max(case when not ${providerEvents.ok} then ${providerEvents.createdAt} end)`,
    })
    .from(providerEvents)
    .where(sql`${providerEvents.createdAt} > ${since}`)
    .groupBy(providerEvents.provider, providerEvents.layer);
  const recentErrors = await db
    .select({ provider: providerEvents.provider, layer: providerEvents.layer, kind: providerEvents.errorKind, at: providerEvents.createdAt })
    .from(providerEvents)
    .where(sql`not ${providerEvents.ok}`)
    .orderBy(desc(providerEvents.createdAt))
    .limit(10);
  const configured = {
    sarvam: !!process.env.SARVAM_API_KEY,
    groq: !!process.env.GROQ_API_KEY,
    openai: !!process.env.OPENAI_API_KEY,
    anthropic: !!process.env.ANTHROPIC_API_KEY,
    gnani: !!process.env.GNANI_API_KEY,
  };
  return Response.json({
    ok: true,
    data: {
      database: { kind: dbKind(), latencyMs: dbLatencyMs },
      configured,
      order: { stt: process.env.STT_ORDER ?? "sarvam,groq,openai", tts: process.env.TTS_ORDER ?? "sarvam,openai", llm: process.env.LLM_ORDER ?? "sarvam,openai,anthropic" },
      deterministicEngine: "available (runs in browser and server, no network required)",
      stats,
      recentErrors,
      memory: await memoryHealth(),
      mySimFlags: await getSimFlags(db, actor.id),
    },
  });
});
