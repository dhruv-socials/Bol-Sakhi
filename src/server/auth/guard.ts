import { and, eq } from "drizzle-orm";
import { getAuth } from "./config";
import { getDb, type Db } from "@/server/db/client";
import { centres, memberships, users } from "@/server/db/schema";
import { forbidden, unauthorized } from "@/server/http/errors";
import type { Lang } from "@/lib/domain/types";

export type Role = "worker" | "supervisor" | "admin";

export interface Actor {
  id: string;
  name: string;
  email: string;
  role: Role;
  lang: Lang;
  /** Centres this actor may access (worker: own centre; supervisor: supervised centres; admin: all). */
  centreIds: string[];
}

/** Resolve the signed-in actor from request headers, or null. Role/centres come from the DB, never the client. */
export async function getActor(headers: Headers): Promise<Actor | null> {
  const session = await getAuth().api.getSession({ headers });
  if (!session) return null;
  return loadActor(getDb(), session.user.id);
}

/** Build an Actor from the database (role and jurisdiction are never taken from the client). */
export async function loadActor(db: Db, userId: string): Promise<Actor | null> {
  const [u] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  if (!u || !u.active) return null;
  let centreIds: string[];
  if (u.role === "admin") {
    centreIds = (await db.select({ id: centres.id }).from(centres)).map((c) => c.id);
  } else {
    centreIds = (
      await db
        .select({ id: memberships.centreId })
        .from(memberships)
        .where(and(eq(memberships.userId, u.id), eq(memberships.active, true), eq(memberships.role, u.role)))
    ).map((m) => m.id);
  }
  return { id: u.id, name: u.name, email: u.email, role: u.role, lang: u.preferredLang, centreIds };
}

export async function requireActor(req: Request | Headers, roles?: Role[]): Promise<Actor> {
  const headers = req instanceof Headers ? req : req.headers;
  const actor = await getActor(headers);
  if (!actor) throw unauthorized();
  if (roles && !roles.includes(actor.role)) throw forbidden("Your role cannot do this");
  return actor;
}

/** Compatibility export for voice routes. */
export async function requireSession(req: Request) {
  const actor = await requireActor(req);
  return { user: { id: actor.id, role: actor.role }, actor };
}

export function assertCentre(actor: Actor, centreId: string) {
  if (!actor.centreIds.includes(centreId)) throw forbidden("This centre is outside your jurisdiction");
}

/** Account-wide changes require jurisdiction over every active worker membership. */
export async function assertManagedWorker(db: Db | Parameters<Parameters<Db["transaction"]>[0]>[0], actor: Actor, workerId: string) {
  const rows = await db.select({ centreId: memberships.centreId }).from(memberships)
    .innerJoin(users, eq(users.id, memberships.userId))
    .where(and(eq(users.id, workerId), eq(users.role, "worker"), eq(memberships.role, "worker"), eq(memberships.active, true)));
  if (!rows.length || rows.some((row) => !actor.centreIds.includes(row.centreId))) {
    throw forbidden("That worker is outside your jurisdiction");
  }
  return rows[0].centreId;
}
