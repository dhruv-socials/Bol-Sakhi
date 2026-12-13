import "server-only";
import { getDb } from "./client";

/** Lazily-initialised Drizzle database (Neon in production, PGlite locally). */
export const db = new Proxy({} as ReturnType<typeof getDb>, {
  get(_t, prop) {
    const real = getDb() as unknown as Record<string | symbol, unknown>;
    const v = real[prop];
    return typeof v === "function" ? (v as (...a: unknown[]) => unknown).bind(real) : v;
  },
});
export * as schema from "./schema";
