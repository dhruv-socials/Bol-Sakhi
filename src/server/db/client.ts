/**
 * Database client factory. No "server-only" import so scripts/tests can use it.
 * - DATABASE_URL set  -> Neon serverless (WebSocket Pool, supports transactions)
 * - otherwise         -> embedded PGlite (./.pglite) for local development
 * - PGLITE_MEMORY=1   -> in-memory PGlite (tests)
 */
import { Pool } from "@neondatabase/serverless";
import { drizzle as drizzleNeon, type NeonDatabase } from "drizzle-orm/neon-serverless";
import * as schema from "./schema";

export type Db = NeonDatabase<typeof schema>;

type G = typeof globalThis & { __bolsakhiDb?: Db; __bolsakhiPglite?: unknown };
const g = globalThis as G;

export function getDb(): Db {
  if (g.__bolsakhiDb) return g.__bolsakhiDb;
  const url = process.env.DATABASE_URL;
  if (url) {
    const pool = new Pool({ connectionString: url });
    g.__bolsakhiDb = drizzleNeon({ client: pool, schema });
    return g.__bolsakhiDb;
  }
  if (process.env.VERCEL) {
    throw new Error("DATABASE_URL is required in deployed environments");
  }
  // Local fallback: PGlite. Loaded lazily so it is never bundled into Neon deployments' hot path.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { PGlite } = require("@electric-sql/pglite") as typeof import("@electric-sql/pglite");
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { drizzle: drizzlePglite } = require("drizzle-orm/pglite") as typeof import("drizzle-orm/pglite");
  const client = process.env.PGLITE_MEMORY === "1" ? new PGlite() : new PGlite(process.env.PGLITE_DIR ?? "./.pglite");
  g.__bolsakhiPglite = client;
  g.__bolsakhiDb = drizzlePglite({ client, schema }) as unknown as Db;
  return g.__bolsakhiDb;
}

/** Test helper: drop the cached instance (e.g. between test files). */
export function resetDbForTests() {
  g.__bolsakhiDb = undefined;
  g.__bolsakhiPglite = undefined;
}

export function dbKind(): "neon" | "pglite" {
  return process.env.DATABASE_URL ? "neon" : "pglite";
}
