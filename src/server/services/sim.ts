import { eq, sql } from "drizzle-orm";
import type { Db } from "@/server/db/client";
import { userPreferences } from "@/server/db/schema";
import { assertManagedWorker, type Actor } from "@/server/auth/guard";
import { forbidden } from "@/server/http/errors";
import type { SimulationFlags } from "@/lib/voice/types";

export const NO_SIM: SimulationFlags = { sttPrimaryTimeout: false, sttAllFail: false, llmFail: false, ttsFail: false, syncFail: false };

/** Failure-simulation flags are stored per user server-side, so the demo phone and the server agree. */
export async function getSimFlags(db: Db, userId: string): Promise<SimulationFlags> {
  const [row] = await db.select({ f: userPreferences.simFlags }).from(userPreferences).where(eq(userPreferences.userId, userId)).limit(1);
  return { ...NO_SIM, ...(row?.f ?? {}) };
}

/** Only a supervisor/admin whose jurisdiction covers the target user may change their flags. */
export async function setSimFlags(db: Db, actor: Actor, targetUserId: string, flags: Partial<SimulationFlags>) {
  if (actor.role !== "supervisor" && actor.role !== "admin") throw forbidden("Only supervisors can run failure simulations");
  if (targetUserId !== actor.id) await assertManagedWorker(db, actor, targetUserId);
  const [row] = await db
    .insert(userPreferences)
    .values({ userId: targetUserId, simFlags: flags as Record<string, boolean> })
    .onConflictDoUpdate({ target: userPreferences.userId, set: { simFlags: sql`coalesce(${userPreferences.simFlags}, '{}'::jsonb) || excluded.sim_flags` } })
    .returning({ flags: userPreferences.simFlags });
  return { ...NO_SIM, ...row.flags };
}
