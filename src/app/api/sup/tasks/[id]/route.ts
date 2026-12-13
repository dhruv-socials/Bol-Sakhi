import { requireActor } from "@/server/auth/guard";
import { getDb } from "@/server/db/client";
import { readJson, route } from "@/server/http/errors";
import { updateTask, updateTaskSchema } from "@/server/services/supervisor";


export const PATCH = route(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const actor = await requireActor(req, ["supervisor", "admin"]);
  const { id } = await ctx.params;
  return Response.json(await updateTask(getDb(), actor, id, updateTaskSchema.parse(await readJson(req))));
});
