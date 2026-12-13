import { requireActor } from "@/server/auth/guard";
import { getDb } from "@/server/db/client";
import { route } from "@/server/http/errors";
import { listBeneficiaries } from "@/server/services/supervisor";


export const GET = route(async (req: Request) => {
  const actor = await requireActor(req, ["supervisor", "admin"]);
  const u = new URL(req.url).searchParams;
  return Response.json({
    ok: true,
    data: await listBeneficiaries(getDb(), actor, { centreId: u.get("centre"), q: u.get("q") ?? undefined, category: u.get("category") ?? undefined }),
  });
});
