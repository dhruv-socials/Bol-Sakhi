import { z } from "zod";
import { requireActor } from "@/server/auth/guard";
import { getDb } from "@/server/db/client";
import { readJson, route } from "@/server/http/errors";
import { setWorkerActive } from "@/server/services/supervisor";


export const PATCH = route(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const actor = await requireActor(req, ["supervisor", "admin"]);
  const { id } = await ctx.params;
  const { active } = z.object({ active: z.boolean() }).parse(await readJson(req));
  return Response.json(await setWorkerActive(getDb(), actor, id, active));
});
