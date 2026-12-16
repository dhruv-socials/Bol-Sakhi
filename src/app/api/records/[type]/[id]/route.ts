import { requireActor } from "@/server/auth/guard";
import { getDb } from "@/server/db/client";
import { badRequest, route } from "@/server/http/errors";
import { recordDetail } from "@/server/services/worker";

export const GET = route(async (req: Request, ctx: { params: Promise<{ type: string; id: string }> }) => {
  const actor = await requireActor(req);
  const { type, id } = await ctx.params;
  if (type !== "daily_record" && type !== "home_visit") throw badRequest("Record type must be daily_record or home_visit");
  return Response.json({ ok: true, data: await recordDetail(getDb(), actor, type, id) });
});
