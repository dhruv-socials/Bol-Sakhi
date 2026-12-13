import { randomUUID } from "node:crypto";
import { getDb, resetDbForTests, type Db } from "@/server/db/client";
import { runMigrations } from "@/server/db/migrate";
import { seed } from "@/server/db/seed";
import { loadActor, type Actor } from "@/server/auth/guard";

export async function freshDb(): Promise<Db> {
  process.env.PGLITE_MEMORY = "1";
  delete process.env.DATABASE_URL;
  resetDbForTests();
  const db = getDb();
  await runMigrations();
  await seed(db);
  return db;
}

export async function actor(db: Db, id: string): Promise<Actor> {
  const a = await loadActor(db, id);
  if (!a) throw new Error(`no actor ${id}`);
  return a;
}

export const opId = () => randomUUID();
