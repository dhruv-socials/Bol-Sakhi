import { requireActor } from "@/server/auth/guard";
import { getDb } from "@/server/db/client";
import { readJson, route } from "@/server/http/errors";
import { reviewQueue, reviewSchema, submitReview } from "@/server/services/supervisor";


export const GET = route(async (req: Request) => {
  const actor = await requireActor(req, ["supervisor", "admin"]);
  return Response.json({ ok: true, data: await reviewQueue(getDb(), actor, { centreId: new URL(req.url).searchParams.get("centre") }) });
});

export const POST = route(async (req: Request) => {
  const actor = await requireActor(req, ["supervisor", "admin"]);
  return Response.json(await submitReview(getDb(), actor, reviewSchema.parse(await readJson(req))));
});
