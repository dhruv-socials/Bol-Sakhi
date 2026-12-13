import { requireActor } from "@/server/auth/guard";
import { route } from "@/server/http/errors";


export const GET = route(async (req: Request) => {
  const actor = await requireActor(req);
  return Response.json({ ok: true, data: actor });
});
