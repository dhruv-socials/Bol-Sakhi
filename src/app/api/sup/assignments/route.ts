import { requireActor } from "@/server/auth/guard";
import { getDb } from "@/server/db/client";
import { readJson, route } from "@/server/http/errors";
import { assignBeneficiary, assignSchema } from "@/server/services/supervisor";


export const POST = route(async (req: Request) => {
  const actor = await requireActor(req, ["supervisor", "admin"]);
  const input = assignSchema.parse(await readJson(req));
  return Response.json(await assignBeneficiary(getDb(), actor, input));
});
