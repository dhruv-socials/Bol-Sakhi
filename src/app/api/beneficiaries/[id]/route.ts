import { requireActor } from "@/server/auth/guard";
import { getDb } from "@/server/db/client";
import { route } from "@/server/http/errors";
import { beneficiaryHistory } from "@/server/services/supervisor";


export const GET = route(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const actor = await requireActor(req);
  const { id } = await ctx.params;
  return Response.json({ ok: true, data: await beneficiaryHistory(getDb(), actor, id) });
});
