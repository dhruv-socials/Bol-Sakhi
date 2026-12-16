import { requireActor } from "@/server/auth/guard";
import { getDb } from "@/server/db/client";
import { readJson, route, HttpError } from "@/server/http/errors";
import { applyOps } from "@/server/services/ops";
import { opsRequestSchema } from "@/lib/api/ops";
import { getSimFlags } from "@/server/services/sim";

/** Idempotent write endpoint used for both online saves and offline queue sync. */
export const POST = route(async (req: Request) => {
  const actor = await requireActor(req);
  const queuedFor = req.headers.get("x-bol-sakhi-worker");
  if (queuedFor && queuedFor !== actor.id) {
    throw new HttpError(401, "account_changed", "Sign in to the account that recorded this entry");
  }
  const body = opsRequestSchema.parse(await readJson(req));
  const sim = await getSimFlags(getDb(), actor.id);
  if (sim.syncFail) throw new HttpError(503, "simulated_sync_failure", "Simulated sync failure is on in diagnostics. Turn it off to sync.");
  const results = await applyOps(getDb(), actor, body.ops);
  return Response.json({ ok: true, results });
});
