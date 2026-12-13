import { requireActor } from "@/server/auth/guard";
import { getDb } from "@/server/db/client";
import { route } from "@/server/http/errors";
import { listCentres } from "@/server/services/supervisor";


export const GET = route(async (req: Request) => {
  const actor = await requireActor(req, ["supervisor", "admin"]);
  return Response.json({ ok: true, data: await listCentres(getDb(), actor) });
});
