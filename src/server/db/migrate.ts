import path from "node:path";
import { getDb, dbKind } from "./client";

/** Apply version-controlled SQL migrations from ./drizzle. */
export async function runMigrations() {
  const db = getDb();
  const migrationsFolder = path.resolve(process.cwd(), "drizzle");
  if (dbKind() === "neon") {
    const { migrate } = await import("drizzle-orm/neon-serverless/migrator");
    await migrate(db, { migrationsFolder });
  } else {
    const { migrate } = await import("drizzle-orm/pglite/migrator");
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await migrate(db as any, { migrationsFolder });
  }
}
