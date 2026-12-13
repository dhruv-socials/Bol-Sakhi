import { expect, test, request as pwRequest } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { apiLogin } from "./helpers";

test.describe("Journey 9 – authorization is enforced server-side", () => {
  test("unauthenticated requests are rejected", async ({ request }) => {
    for (const u of ["/api/worker/bootstrap", "/api/sup/dashboard", "/api/ops", "/api/diagnostics"]) {
      const r = u === "/api/ops" ? await request.post(u, { data: { ops: [] } }) : await request.get(u);
      expect(r.status(), u).toBe(401);
    }
  });

  test("worker cannot use supervisor APIs; other-block supervisor cannot read Rampur data", async ({ baseURL }) => {
    const worker = await pwRequest.newContext({ baseURL });
    await apiLogin(worker, "sunita@demo.bolsakhi.in");
    expect((await worker.get("/api/sup/dashboard")).status()).toBe(403);
    expect((await worker.post("/api/sup/assignments", { data: { beneficiaryId: "ben_priya_r", workerId: "usr_asha" } })).status()).toBe(403);

    const rekha = await pwRequest.newContext({ baseURL });
    await apiLogin(rekha, "rekha@demo.bolsakhi.in");
    expect((await rekha.get("/api/sup/beneficiaries?centre=ctr_rampur")).status()).toBe(403);
    expect((await rekha.get("/api/records/home_visit/vis_aarav_1")).status()).toBe(404);
    expect((await rekha.get("/api/beneficiaries/ben_priya_r")).status()).toBe(403);
    const list = await (await rekha.get("/api/sup/beneficiaries")).json();
    expect(list.data.every((b: { centreId: string }) => b.centreId === "ctr_other")).toBe(true);
  });
});

test.describe("Journey 8 (API) – replayed sync never duplicates", () => {
  test("same op delivered three times creates one record", async ({ baseURL }) => {
    const worker = await pwRequest.newContext({ baseURL });
    await apiLogin(worker, "kavitha@demo.bolsakhi.in");
    const marker = `replay-${randomUUID()}`;
    const op = { clientOpId: randomUUID(), type: "home_visit.create", payload: { beneficiaryId: "ben_arun", visitDate: new Date().toISOString().slice(0, 10), weightKg: 11.2, notes: marker, observations: [] } };
    const statuses: string[] = [];
    for (let i = 0; i < 3; i++) {
      const r = await (await worker.post("/api/ops", { data: { ops: [op] } })).json();
      statuses.push(r.results[0].status);
    }
    expect(statuses).toEqual(["applied", "duplicate", "duplicate"]);
    const boot = await (await worker.get("/api/worker/bootstrap")).json();
    expect(boot.data.visits.filter((v: { notes: string | null }) => v.notes === marker)).toHaveLength(1);
  });
});
