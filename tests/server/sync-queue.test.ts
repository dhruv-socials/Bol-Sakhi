import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { enqueue, flush, startSync, getSyncState, listQueue } from "@/lib/offline/sync";
import { localDb } from "@/lib/offline/db";

const op = (id: string) => ({ clientOpId: id, type: "daily_record.create" as const, payload: { date: "2026-12-13", attendance: 28, hotMeals: 26 } });

describe("offline sync queue", () => {
  beforeEach(async () => {
    await localDb().queue.clear();
    vi.stubGlobal("navigator", { onLine: true });
    vi.stubGlobal("window", { addEventListener() {}, removeEventListener() {} });
    startSync("u1");
  });

  it("keeps ops on network failure and delivers them exactly once after reconnect", async () => {
    let calls = 0;
    const seen = new Set<string>();
    vi.stubGlobal("fetch", vi.fn(async (_u: string, init: RequestInit) => {
      calls++;
      if (calls === 1) throw new TypeError("fetch failed");
      const body = JSON.parse(String(init.body));
      return new Response(JSON.stringify({ ok: true, results: body.ops.map((o: { clientOpId: string }) => {
        const dup = seen.has(o.clientOpId); seen.add(o.clientOpId);
        return { clientOpId: o.clientOpId, status: dup ? "duplicate" : "applied", entityId: "r1" };
      }) }), { status: 200 });
    }));
    await enqueue(op("11111111-1111-4111-8111-111111111111"), "Daily record");
    await flush({ force: true });
    expect((await listQueue("u1"))[0].status).toBe("failed");
    expect(getSyncState().failed).toBe(1);
    await flush({ force: true });
    const [row] = await listQueue("u1");
    expect(row.status).toBe("done");
    expect(seen.size).toBe(1);
  });

  it("marks conflicts as needing attention instead of dropping them", async () => {
    vi.stubGlobal("fetch", vi.fn(async (_u: string, init: RequestInit) => {
      const body = JSON.parse(String(init.body));
      return new Response(JSON.stringify({ ok: true, results: body.ops.map((o: { clientOpId: string }) => ({ clientOpId: o.clientOpId, status: "conflict", error: { code: "duplicate_record", message: "exists" } })) }), { status: 200 });
    }));
    await enqueue(op("22222222-2222-4222-8222-222222222222"), "Daily record");
    await flush({ force: true });
    const [row] = await listQueue("u1");
    expect(row.status).toBe("needs_attention");
    expect(row.lastError?.code).toBe("duplicate_record");
  });

  it("pauses on 401 and preserves pending work", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 401 })));
    await enqueue(op("33333333-3333-4333-8333-333333333333"), "Daily record");
    await flush({ force: true });
    const [row] = await listQueue("u1");
    expect(row.status).toBe("pending");
    expect(getSyncState().authRequired).toBe(true);
  });
});
