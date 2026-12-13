/**
 * POST /api/voice/assist  { transcript, lang, facts }
 * 200 { ok:true, used:true, action:{action,target,reply}, provider, latencyMs }  — verified action
 * 200 { ok:true, used:false, reason }                                            — no model available
 *
 * Sakhi's assistant layer for requests the built-in grammar cannot place. Worker
 * accounts only (the dock lives in the worker app). The model picks one action
 * from a closed list; verifyAssistAction() re-checks it before it is returned.
 */
import { z } from "zod";
import { requireActor } from "@/server/auth/guard";
import { route } from "@/server/http/errors";
import { LANGS } from "@/lib/domain/types";
import { ASSIST_JSON_SCHEMA, verifyAssistAction, type AssistFacts } from "@/lib/domain/assistant";
import { buildAssistMessages } from "@/lib/voice/server/assistant";
import { loadSimFlags, rateLimited, router } from "@/lib/voice/server/route-helpers";
import { AllProvidersFailedError } from "@/lib/voice/server/router";
import { ProviderError } from "@/lib/voice/types";

const lang = z.enum(LANGS as unknown as ["en", "hi", "ta", "te"]);
const count = z.number().int().min(0).max(100_000);
const name = z.string().max(80);

const body = z.object({
  transcript: z.string().max(1000),
  lang,
  facts: z.object({
    today: z.string().max(10),
    screen: z.string().max(60),
    screenItems: z.array(name).max(20),
    visitsDue: count,
    dueNames: z.array(name).max(10),
    followUps: count,
    overdue: count,
    dailyRecordDone: z.boolean(),
    peopleRegistered: count,
    children: count,
    pregnant: count,
    lactating: count,
    recordsWaitingToSync: count,
    draftInProgress: z.boolean(),
    quietMode: z.boolean(),
    noisyMode: z.boolean(),
    language: lang,
  }),
});

export const POST = route(async (req: Request) => {
  const actor = await requireActor(req, ["worker"]);
  const limited = rateLimited(actor.id);
  if (limited) return limited;

  const input = body.parse(await req.json().catch(() => ({})));
  if (!input.transcript.trim()) return Response.json({ ok: true, used: false, reason: "empty_transcript" });
  const facts = input.facts as AssistFacts;

  const sim = await loadSimFlags(actor.id);
  try {
    const r = await router().chat(
      { messages: buildAssistMessages(input.transcript, input.lang, facts), schema: ASSIST_JSON_SCHEMA as unknown as Record<string, unknown>, schemaName: "sakhi_action", maxTokens: 300 },
      { sim, signal: req.signal },
    );
    const action = verifyAssistAction(r.result, facts);
    return Response.json(
      { ok: true, used: true, action, provider: r.provider, latencyMs: r.latencyMs },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (e) {
    if (e instanceof AllProvidersFailedError || e instanceof ProviderError) {
      return Response.json({ ok: true, used: false, reason: "llm_unavailable", error: e.kind });
    }
    throw e;
  }
});
