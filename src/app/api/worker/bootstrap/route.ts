import { requireActor } from "@/server/auth/guard";
import { getDb } from "@/server/db/client";
import { route } from "@/server/http/errors";
import { workerBootstrap } from "@/server/services/worker";


export const GET = route(async (req: Request) => {
  const actor = await requireActor(req, ["worker"]);
  const data = await workerBootstrap(getDb(), actor);
  return Response.json({ ok: true, data }, { headers: { "cache-control": "private, no-store" } });
});
