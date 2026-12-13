import { requireActor } from "@/server/auth/guard";
import { getDb } from "@/server/db/client";
import { route } from "@/server/http/errors";
import { dashboard } from "@/server/services/supervisor";


export const GET = route(async (req: Request) => {
  const actor = await requireActor(req, ["supervisor", "admin"]);
  const u = new URL(req.url);
  const data = await dashboard(getDb(), actor, {
    from: u.searchParams.get("from") ?? undefined,
    to: u.searchParams.get("to") ?? undefined,
    centreId: u.searchParams.get("centre"),
  });
  return Response.json({ ok: true, data });
});
