import { requireActor } from "@/server/auth/guard";
import { getDb } from "@/server/db/client";
import { readJson, route } from "@/server/http/errors";
import { createTask, createTaskSchema, listTasks } from "@/server/services/supervisor";


export const GET = route(async (req: Request) => {
  const actor = await requireActor(req, ["supervisor", "admin"]);
  const u = new URL(req.url).searchParams;
  return Response.json({ ok: true, data: await listTasks(getDb(), actor, { centreId: u.get("centre"), status: u.get("status") ?? undefined }) });
});

export const POST = route(async (req: Request) => {
  const actor = await requireActor(req, ["supervisor", "admin"]);
  const input = createTaskSchema.parse(await readJson(req));
  return Response.json(await createTask(getDb(), actor, input));
});
