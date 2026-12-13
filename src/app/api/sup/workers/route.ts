import { requireActor } from "@/server/auth/guard";
import { getDb } from "@/server/db/client";
import { route } from "@/server/http/errors";
import { listWorkers } from "@/server/services/supervisor";


export const GET = route(async (req: Request) => {
  const actor = await requireActor(req, ["supervisor", "admin"]);
  const centre = new URL(req.url).searchParams.get("centre");
  return Response.json({ ok: true, data: await listWorkers(getDb(), actor, centre) });
});
