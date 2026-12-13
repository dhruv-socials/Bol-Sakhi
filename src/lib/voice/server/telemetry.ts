/** Best-effort persistence of provider attempts into `provider_events` (no transcripts, no secrets). */
import "server-only";
import { after } from "next/server";
import { getDb } from "@/server/db/client";
import { providerEvents } from "@/server/db/schema";
import type { ProviderEvent } from "./health";

async function insert(e: ProviderEvent) {
  try {
    await getDb()
      .insert(providerEvents)
      .values({ id: crypto.randomUUID(), provider: e.provider, layer: e.layer, ok: e.ok, errorKind: e.errorKind ?? null, latencyMs: Math.round(e.latencyMs) });
  } catch {
    /* telemetry is best-effort */
  }
}

/** Router sink: schedules the insert after the response is sent (never blocks the voice path). */
export function dbProviderEventSink(e: ProviderEvent): void {
  if (e.simulated || process.env.VOICE_TELEMETRY === "off") return;
  try {
    after(() => insert(e));
  } catch {
    void insert(e); // outside a request scope
  }
}
