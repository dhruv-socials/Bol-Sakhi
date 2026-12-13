import { eq } from "drizzle-orm";
import { after } from "next/server";
import { z } from "zod";
import { requireActor } from "@/server/auth/guard";
import { getDb } from "@/server/db/client";
import { userPreferences, users } from "@/server/db/schema";
import { readJson, route } from "@/server/http/errors";
import { syncPreferenceMemory } from "@/server/services/memory";


const prefsSchema = z.object({
  responseLang: z.enum(["en", "hi", "ta", "te"]).optional(),
  uiLang: z.enum(["en", "hi", "ta", "te"]).optional(),
  quietMode: z.boolean().optional(),
  noisyMode: z.boolean().optional(),
  handsFree: z.boolean().optional(),
  memoryOptIn: z.boolean().optional(),
});

export const PUT = route(async (req: Request) => {
  const actor = await requireActor(req);
  const input = prefsSchema.parse(await readJson(req));
  const db = getDb();
  const { uiLang, ...prefs } = input;
  const row = await db.transaction(async (tx) => {
    if (uiLang) await tx.update(users).set({ preferredLang: uiLang }).where(eq(users.id, actor.id));
    if (Object.keys(prefs).length) {
      await tx.insert(userPreferences).values({ userId: actor.id, ...prefs })
        .onConflictDoUpdate({ target: userPreferences.userId, set: prefs });
    } else {
      await tx.insert(userPreferences).values({ userId: actor.id }).onConflictDoNothing({ target: userPreferences.userId });
    }
    const [saved] = await tx.select().from(userPreferences).where(eq(userPreferences.userId, actor.id));
    return saved;
  });
  // Optional mirror of NON-SENSITIVE preferences to Lighthouse Memory (opt-in only).
  // Runs after the response so a slow memory service never delays a settings change.
  const mirror = () => syncPreferenceMemory(actor.id, row ?? null, uiLang ?? actor.lang).then(() => undefined, () => undefined);
  try {
    after(mirror);
  } catch {
    void mirror(); // outside a request scope (tests, scripts)
  }
  return Response.json({ ok: true, data: row });
});
