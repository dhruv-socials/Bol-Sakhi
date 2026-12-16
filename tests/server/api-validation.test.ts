import { beforeAll, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
import { GET as exportDaily } from "@/app/api/export/daily/route";
import { POST as postOps } from "@/app/api/ops/route";
import { PUT as putPreferences } from "@/app/api/me/preferences/route";
import { requireActor } from "@/server/auth/guard";
import { users } from "@/server/db/schema";
import { applyOps } from "@/server/services/ops";
import { memoryHealth } from "@/server/services/memory";
import { correctionPayload, dailyRecordPayload, observationSchema } from "@/lib/api/ops";
import { todayIST } from "@/lib/dates";
import { actor, freshDb, opId } from "./helpers";
import type { Db } from "@/server/db/client";

vi.mock("server-only", () => ({}));
vi.mock("@/server/auth/guard", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/server/auth/guard")>(),
  requireActor: vi.fn(),
}));

let db: Db;
beforeAll(async () => { db = await freshDb(); }, 60_000);

it("returns 400 for malformed request JSON and invalid export dates", async () => {
  vi.mocked(requireActor).mockResolvedValue(await actor(db, "usr_sunita"));
  const response = await postOps(new Request("http://localhost/api/ops", {
    method: "POST", body: "{", headers: { "content-type": "application/json" },
  }));
  expect(response.status).toBe(400);
  expect(await response.json()).toMatchObject({ message: "The request body is not valid JSON" });
  const invalidExport = await exportDaily(new Request("http://localhost/api/export/daily?to=2026-02-30"));
  expect(invalidExport.status).toBe(400);
});

it("exports only the worker's rows and treats spreadsheet-sensitive names as literal text", async () => {
  const sunita = await actor(db, "usr_sunita");
  const date = todayIST();
  await db.update(users).set({ name: " \t＝Team name" }).where(eq(users.id, sunita.id));
  const [saved] = await applyOps(db, sunita, [{
    clientOpId: opId(), type: "daily_record.create", payload: { date, attendance: 12, hotMeals: 10 },
  }]);
  expect(saved.status).toBe("applied");

  vi.mocked(requireActor).mockResolvedValue(await actor(db, "usr_asha"));
  const req = new Request("http://localhost/api/export/daily?from=" + date + "&to=" + date);
  const workerText = await (await exportDaily(req)).text();
  expect(workerText).not.toContain("Team name");

  vi.mocked(requireActor).mockResolvedValue(await actor(db, "usr_meena"));
  const response = await exportDaily(req);
  expect(response.status).toBe(200);
  expect(await response.text()).toContain("\"' \t＝Team name\"");
});

it("allows updating just the UI language without an empty database update", async () => {
  vi.mocked(requireActor).mockResolvedValue(await actor(db, "usr_sunita"));
  const response = await putPreferences(new Request("http://localhost/api/me/preferences", {
    method: "PUT", body: JSON.stringify({ uiLang: "en" }),
  }));
  expect(response.status).toBe(200);
  expect((await actor(db, "usr_sunita")).lang).toBe("en");
});

it("validates calendar days, correction field sets and observation spans", () => {
  const daily = { attendance: 7, hotMeals: 5 };
  expect(dailyRecordPayload.safeParse({ ...daily, date: "2026-02-29" }).success).toBe(false);
  expect(dailyRecordPayload.safeParse({ ...daily, date: "2024-02-29" }).success).toBe(true);
  expect(correctionPayload.safeParse({
    recordType: "daily_record", recordId: "test_record", baseVersion: 1, changes: { notes: "a note" },
  }).success).toBe(false);
  expect(observationSchema.safeParse({
    code: "cough", negated: false, evidence: { start: 5, end: 4, text: "cough" },
  }).success).toBe(false);
});

it("reports memory-provider failure without returning the raw upstream detail", async () => {
  vi.stubEnv("LIGHTHOUSE_API_KEY", "fake-test-key");
  const fetch = vi.fn().mockResolvedValue(Response.json({ error: { message: "upstream debug information" } }));
  vi.stubGlobal("fetch", fetch);
  try {
    expect(await memoryHealth()).toEqual({ enabled: true, synced: false, reachable: false, reason: "error" });
  } finally {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  }
});
