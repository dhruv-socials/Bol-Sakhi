import { z } from "zod";
import { requireActor } from "@/server/auth/guard";
import { getDb } from "@/server/db/client";
import { readJson, route } from "@/server/http/errors";
import { getSimFlags, setSimFlags } from "@/server/services/sim";
import { forgetSimFlags } from "@/lib/voice/server/route-helpers";


const flagsSchema = z.object({
  userId: z.string().min(1),
  flags: z.object({
    sttPrimaryTimeout: z.boolean().optional(),
    sttAllFail: z.boolean().optional(),
    llmFail: z.boolean().optional(),
    ttsFail: z.boolean().optional(),
    syncFail: z.boolean().optional(),
  }),
});

export const GET = route(async (req: Request) => {
  const actor = await requireActor(req);
  return Response.json({ ok: true, data: await getSimFlags(getDb(), actor.id) });
});

export const PUT = route(async (req: Request) => {
  const actor = await requireActor(req, ["supervisor", "admin"]);
  const { userId, flags } = flagsSchema.parse(await readJson(req));
  const data = await setSimFlags(getDb(), actor, userId, flags);
  forgetSimFlags(userId);
  return Response.json({ ok: true, data });
});
