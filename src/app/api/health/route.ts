import { sql } from "drizzle-orm";
import { getDb, dbKind } from "@/server/db/client";


export async function GET() {
  const started = Date.now();
  try {
    await getDb().execute(sql`select 1`);
    return Response.json({ ok: true, db: dbKind(), latencyMs: Date.now() - started });
  } catch (e) {
    console.error("[health] db error", e instanceof Error ? e.name : typeof e);
    return Response.json({ ok: false, db: dbKind(), error: "database_unreachable" }, { status: 503 });
  }
}
