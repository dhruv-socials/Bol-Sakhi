import { beforeEach, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";

vi.mock("server-only", () => ({}));

import { freshDb, actor, opId } from "./helpers";
import type { Db } from "@/server/db/client";
import { applyOps } from "@/server/services/ops";
import { beneficiaries, concernFlags, dailyRecords, homeVisits, recordVersions, tasks } from "@/server/db/schema";
import { todayIST, addDays } from "@/lib/dates";
import { workerBootstrap, recordDetail } from "@/server/services/worker";
import { submitReview, createTask, assignBeneficiary, dashboard, reviewQueue, listBeneficiaries } from "@/server/services/supervisor";

let db: Db;
const today = todayIST();

beforeEach(async () => {
  db = await freshDb();
}, 60000);

describe("daily records", () => {
  it("creates a record with version 1 and history row", async () => {
    const sunita = await actor(db, "usr_sunita");
    const [r] = await applyOps(db, sunita, [{ clientOpId: opId(), type: "daily_record.create", payload: { date: today, attendance: 28, hotMeals: 26 } }]);
    expect(r.status).toBe("applied");
    const rows = await db.select().from(dailyRecords).where(eq(dailyRecords.id, r.entityId!));
    expect(rows[0]).toMatchObject({ attendance: 28, hotMeals: 26, version: 1, centreId: "ctr_rampur" });
    const versions = await db.select().from(recordVersions).where(eq(recordVersions.recordId, r.entityId!));
    expect(versions).toHaveLength(1);
  });

  it("a colleague's record for today shows as done, with its id, on the other worker's phone", async () => {
    const sunita = await actor(db, "usr_sunita");
    const asha = await actor(db, "usr_asha"); // same centre (ctr_rampur)
    await db.delete(dailyRecords).where(eq(dailyRecords.recordDate, today));
    expect((await workerBootstrap(db, asha)).summary).toMatchObject({ dailyRecordDone: false, todayRecordId: null });
    const [r] = await applyOps(db, sunita, [{ clientOpId: opId(), type: "daily_record.create", payload: { date: today, attendance: 28, hotMeals: 26, thrDistributed: 20 } }]);
    const boot = await workerBootstrap(db, asha);
    expect(boot.dailyRecords.some((d) => d.recordDate === today)).toBe(false); // not in her own list
    expect(boot.summary).toMatchObject({ dailyRecordDone: true, todayRecordId: r.entityId });
  });

  it("is idempotent: replaying the same clientOpId never duplicates", async () => {
    const sunita = await actor(db, "usr_sunita");
    const op = { clientOpId: opId(), type: "daily_record.create" as const, payload: { date: today, attendance: 28, hotMeals: 26 } };
    const [a] = await applyOps(db, sunita, [op]);
    const [b] = await applyOps(db, sunita, [op]);
    const [c] = await applyOps(db, sunita, [op]);
    expect(a.status).toBe("applied");
    expect(b.status).toBe("duplicate");
    expect(c.status).toBe("duplicate");
    expect(b.entityId).toBe(a.entityId);
    const rows = await db.select().from(dailyRecords).where(eq(dailyRecords.recordDate, today));
    expect(rows).toHaveLength(1);
  });

  it("detects a second record for the same centre and date as a conflict", async () => {
    const sunita = await actor(db, "usr_sunita");
    const asha = await actor(db, "usr_asha"); // same centre
    await applyOps(db, sunita, [{ clientOpId: opId(), type: "daily_record.create", payload: { date: today, attendance: 28, hotMeals: 26 } }]);
    const [r] = await applyOps(db, asha, [{ clientOpId: opId(), type: "daily_record.create", payload: { date: today, attendance: 30, hotMeals: 30 } }]);
    expect(r.status).toBe("conflict");
    expect(r.error?.code).toBe("duplicate_record");
  });

  it("rejects meals exceeding attendance and future dates", async () => {
    const sunita = await actor(db, "usr_sunita");
    const [a] = await applyOps(db, sunita, [{ clientOpId: opId(), type: "daily_record.create", payload: { date: today, attendance: 28, hotMeals: 32 } }]);
    expect(a.status).toBe("rejected");
    expect(a.error?.code).toBe("meals_exceed_attendance");
    const [b] = await applyOps(db, sunita, [{ clientOpId: opId(), type: "daily_record.create", payload: { date: addDays(today, 5), attendance: 2, hotMeals: 2 } }]);
    expect(b.error?.code).toBe("future_date");
  });

  it("supervisors cannot create field records", async () => {
    const meena = await actor(db, "usr_meena");
    const [r] = await applyOps(db, meena, [{ clientOpId: opId(), type: "daily_record.create", payload: { date: today, attendance: 1, hotMeals: 1 } }]);
    expect(r.status).toBe("rejected");
  });
});

describe("corrections and versioning", () => {
  it("creates a new version, keeps history, flags changed-after-review", async () => {
    const sunita = await actor(db, "usr_sunita");
    const meena = await actor(db, "usr_meena");
    const [c] = await applyOps(db, sunita, [{ clientOpId: opId(), type: "daily_record.create", payload: { date: today, attendance: 28, hotMeals: 25 } }]);
    await submitReview(db, meena, { recordType: "daily_record", recordId: c.entityId!, recordVersion: 1, action: "reviewed" });
    const [fix] = await applyOps(db, sunita, [{ clientOpId: opId(), type: "record.correct", payload: { recordType: "daily_record", recordId: c.entityId!, baseVersion: 1, changes: { hotMeals: 26 }, reason: "meal count misheard" } }]);
    expect(fix.status).toBe("applied");
    expect(fix.version).toBe(2);
    const [row] = await db.select().from(dailyRecords).where(eq(dailyRecords.id, c.entityId!));
    expect(row).toMatchObject({ hotMeals: 26, version: 2, reviewStatus: "changed_after_review" });
    const detail = await recordDetail(db, meena, "daily_record", c.entityId!);
    expect(detail.versions.map((v) => v.version)).toEqual([2, 1]);
  });

  it("rejects stale corrections with a version conflict", async () => {
    const sunita = await actor(db, "usr_sunita");
    const [c] = await applyOps(db, sunita, [{ clientOpId: opId(), type: "daily_record.create", payload: { date: today, attendance: 28, hotMeals: 25 } }]);
    await applyOps(db, sunita, [{ clientOpId: opId(), type: "record.correct", payload: { recordType: "daily_record", recordId: c.entityId!, baseVersion: 1, changes: { hotMeals: 26 } } }]);
    const [stale] = await applyOps(db, sunita, [{ clientOpId: opId(), type: "record.correct", payload: { recordType: "daily_record", recordId: c.entityId!, baseVersion: 1, changes: { hotMeals: 27 } } }]);
    expect(stale.status).toBe("conflict");
    expect(stale.error?.code).toBe("version_conflict");
  });

  it("supervisor review of an outdated version is rejected", async () => {
    const sunita = await actor(db, "usr_sunita");
    const meena = await actor(db, "usr_meena");
    const [c] = await applyOps(db, sunita, [{ clientOpId: opId(), type: "daily_record.create", payload: { date: today, attendance: 28, hotMeals: 25 } }]);
    await applyOps(db, sunita, [{ clientOpId: opId(), type: "record.correct", payload: { recordType: "daily_record", recordId: c.entityId!, baseVersion: 1, changes: { hotMeals: 26 } } }]);
    await expect(submitReview(db, meena, { recordType: "daily_record", recordId: c.entityId!, recordVersion: 1, action: "reviewed" })).rejects.toThrow(/corrected/);
  });
});

describe("home visits, tasks and concerns", () => {
  it("completes the linked task and raises a weight-decrease flag by beneficiary id", async () => {
    const sunita = await actor(db, "usr_sunita");
    const [v] = await applyOps(db, sunita, [{ clientOpId: opId(), type: "home_visit.create", payload: { beneficiaryId: "ben_priya_r", visitDate: today, weightKg: 13.6, observations: [] } }]);
    expect(v.status).toBe("applied");
    const [task] = await db.select().from(tasks).where(eq(tasks.id, "tsk_priya_r"));
    expect(task.status).toBe("completed");
    expect(task.completedRecordId).toBe(v.entityId);
    const flags = await db.select().from(concernFlags).where(eq(concernFlags.recordId, v.entityId!));
    expect(flags.map((f) => f.kind)).toEqual(["weight_decrease"]);
    expect(flags[0].detail).toMatchObject({ previousKg: 14.2, currentKg: 13.6 });
  });

  it("does not compare weights across beneficiaries who share a name", async () => {
    const sunita = await actor(db, "usr_sunita");
    // Priya S. last weighed 12.6; Priya R. 14.2. A Priya S. visit at 12.7 must not be flagged.
    const [v] = await applyOps(db, sunita, [{ clientOpId: opId(), type: "home_visit.create", payload: { beneficiaryId: "ben_priya_s", visitDate: today, weightKg: 12.7, observations: [] } }]);
    const flags = await db.select().from(concernFlags).where(eq(concernFlags.recordId, v.entityId!));
    expect(flags).toHaveLength(0);
  });

  it("negated observations do not raise worker-reported flags", async () => {
    const sunita = await actor(db, "usr_sunita");
    const [v] = await applyOps(db, sunita, [{ clientOpId: opId(), type: "home_visit.create", payload: { beneficiaryId: "ben_sita", visitDate: today, observations: [{ code: "fever", negated: true }, { code: "swelling", negated: false }] } }]);
    const flags = await db.select().from(concernFlags).where(eq(concernFlags.recordId, v.entityId!));
    expect(flags).toHaveLength(1);
    expect(flags[0].detail).toEqual({ observations: ["swelling"] });
  });

  it("recalculates concerns when the weight is corrected", async () => {
    const sunita = await actor(db, "usr_sunita");
    const [v] = await applyOps(db, sunita, [{ clientOpId: opId(), type: "home_visit.create", payload: { beneficiaryId: "ben_priya_r", visitDate: today, weightKg: 13.6, observations: [] } }]);
    await applyOps(db, sunita, [{ clientOpId: opId(), type: "record.correct", payload: { recordType: "home_visit", recordId: v.entityId!, baseVersion: 1, changes: { weightKg: 14.6 } } }]);
    const flags = await db.select().from(concernFlags).where(eq(concernFlags.recordId, v.entityId!));
    expect(flags).toHaveLength(1);
    expect(flags[0].supersededAt).not.toBeNull();
  });

  it("rejects visits to beneficiaries not assigned to the worker", async () => {
    const asha = await actor(db, "usr_asha"); // same centre, Priya R. is assigned to Sunita
    const [r] = await applyOps(db, asha, [{ clientOpId: opId(), type: "home_visit.create", payload: { beneficiaryId: "ben_priya_r", visitDate: today, observations: [] } }]);
    expect(r.status).toBe("rejected");
    expect(r.error?.code).toBe("not_assigned");
    const anita = await actor(db, "usr_anita"); // other block
    const [x] = await applyOps(db, anita, [{ clientOpId: opId(), type: "home_visit.create", payload: { beneficiaryId: "ben_priya_r", visitDate: today, observations: [] } }]);
    expect(x.error?.code).toBe("unknown_beneficiary");
  });

  it("rejects implausible weights for the beneficiary category", async () => {
    const sunita = await actor(db, "usr_sunita");
    const [r] = await applyOps(db, sunita, [{ clientOpId: opId(), type: "home_visit.create", payload: { beneficiaryId: "ben_priya_r", visitDate: today, weightKg: 105, observations: [] } }]);
    expect(r.error?.code).toBe("weight_out_of_range");
  });
});

describe("task closing", () => {
  it("a daily record closes the worker's open daily-register task without an explicit task id", async () => {
    const sunita = await actor(db, "usr_sunita");
    const [r] = await applyOps(db, sunita, [{ clientOpId: opId(), type: "daily_record.create", payload: { date: today, attendance: 28, hotMeals: 26, thrDistributed: 20 } }]);
    expect(r.status).toBe("applied");
    const [task] = await db.select().from(tasks).where(eq(tasks.id, "tsk_daily_sunita"));
    expect(task).toMatchObject({ status: "completed", completedRecordType: "daily_record", completedRecordId: r.entityId });
  });

  it("a correction answering a clarification task completes it; a mismatched record is refused", async () => {
    const sunita = await actor(db, "usr_sunita");
    const [wrong] = await applyOps(db, sunita, [{ clientOpId: opId(), type: "record.correct", payload: { recordType: "daily_record", recordId: "day_ctr_rampur_3", baseVersion: 1, changes: { hotMeals: 20 }, taskId: "tsk_clar_sunita" } }]);
    expect(wrong.status).toBe("rejected");
    const [day] = await db.select().from(dailyRecords).where(eq(dailyRecords.id, "day_ctr_rampur_2"));
    const [r] = await applyOps(db, sunita, [{ clientOpId: opId(), type: "record.correct", payload: { recordType: "daily_record", recordId: day.id, baseVersion: 1, changes: { hotMeals: day.attendance }, taskId: "tsk_clar_sunita" } }]);
    expect(r.status).toBe("applied");
    const [task] = await db.select().from(tasks).where(eq(tasks.id, "tsk_clar_sunita"));
    expect(task.status).toBe("completed");
  });
});

describe("beneficiary registration", () => {
  it("stores sex for a child and female for a mother", async () => {
    const sunita = await actor(db, "usr_sunita");
    const boy = crypto.randomUUID();
    const mother = crypto.randomUUID();
    const results = await applyOps(db, sunita, [
      { clientOpId: opId(), type: "beneficiary.create", payload: { id: boy, name: "Mohan Lal", category: "child", sex: "male", dateOfBirth: addDays(today, -500), guardianName: "Kamla" } },
      { clientOpId: opId(), type: "beneficiary.create", payload: { id: mother, name: "Rani Devi", category: "pregnant" } },
    ]);
    expect(results.map((x) => x.status)).toEqual(["applied", "applied"]);
    const rows = await db.select({ id: beneficiaries.id, sex: beneficiaries.sex, guardianName: beneficiaries.guardianName }).from(beneficiaries);
    expect(rows.find((x) => x.id === boy)).toMatchObject({ sex: "male", guardianName: "Kamla" });
    expect(rows.find((x) => x.id === mother)?.sex).toBe("female");
  });

  it("seeds a full demo roster for each worker", async () => {
    for (const id of ["usr_sunita", "usr_kavitha", "usr_lakshmi"]) {
      const boot = await workerBootstrap(db, await actor(db, id));
      expect(boot.beneficiaries.length).toBeGreaterThanOrEqual(14);
      expect(boot.tasks.filter((t) => ["assigned", "in_progress", "reopened"].includes(t.status)).length).toBeGreaterThanOrEqual(4);
    }
  });

  it("assigns stable unique display ids and allows duplicate names", async () => {
    const sunita = await actor(db, "usr_sunita");
    const id = crypto.randomUUID();
    const [r] = await applyOps(db, sunita, [{ clientOpId: opId(), type: "beneficiary.create", payload: { id, name: "Priya S.", category: "child", dateOfBirth: addDays(today, -400) } }]);
    expect(r.status).toBe("applied");
    expect(r.error?.code).toBe("same_name_exists");
    const boot = await workerBootstrap(db, sunita);
    const created = boot.beneficiaries.find((b) => b.id === id)!;
    expect(created.displayId).toMatch(/^BS-AWC12-\d{4}$/);
    expect(new Set(boot.beneficiaries.map((b) => b.displayId)).size).toBe(boot.beneficiaries.length);
  });
});

describe("supervisor closed loop and authorization", () => {
  it("assign visit → worker sees it → completes → supervisor reviews → worker gets feedback + follow-up", async () => {
    const meena = await actor(db, "usr_meena");
    const sunita = await actor(db, "usr_sunita");
    const t = await createTask(db, meena, { type: "home_visit", assigneeId: "usr_sunita", beneficiaryId: "ben_radha", dueDate: today, priority: "soon", instructions: "Check ANC card" });
    let boot = await workerBootstrap(db, sunita);
    expect(boot.tasks.some((x) => x.id === t.taskId)).toBe(true);
    const [v] = await applyOps(db, sunita, [{ clientOpId: opId(), type: "home_visit.create", payload: { beneficiaryId: "ben_radha", visitDate: today, observations: [{ code: "weakness", negated: false }], taskId: t.taskId } }]);
    const queue = await reviewQueue(db, meena, {});
    const item = queue.visits.find((x) => x.id === v.entityId)!;
    expect(item.concerns).toHaveLength(1);
    const r = await submitReview(db, meena, { recordType: "home_visit", recordId: v.entityId!, recordVersion: 1, action: "follow_up_assigned", feedback: "Please accompany her to the PHC camp.", concernIds: item.concerns.map((c) => c.id), followUp: { dueDate: addDays(today, 3), priority: "soon" } });
    boot = await workerBootstrap(db, sunita);
    expect(boot.feedback[0]).toMatchObject({ id: r.reviewId, action: "follow_up_assigned" });
    expect(boot.tasks.some((x) => x.id === r.followUpTaskId && x.type === "follow_up")).toBe(true);
    const [task] = await db.select().from(tasks).where(eq(tasks.id, t.taskId));
    expect(task.status).toBe("reviewed");
  });

  it("supervisors cannot see or act on centres outside their jurisdiction", async () => {
    const rekha = await actor(db, "usr_rekha");
    const meena = await actor(db, "usr_meena");
    const list = await listBeneficiaries(db, rekha, {});
    expect(list.every((b) => b.centreId === "ctr_other")).toBe(true);
    await expect(listBeneficiaries(db, rekha, { centreId: "ctr_rampur" })).rejects.toThrow(/jurisdiction/);
    await expect(assignBeneficiary(db, rekha, { beneficiaryId: "ben_priya_r", workerId: "usr_anita" })).rejects.toThrow(/jurisdiction/);
    await expect(createTask(db, meena, { type: "home_visit", assigneeId: "usr_anita", beneficiaryId: "ben_pooja_x", dueDate: today, priority: "routine" })).rejects.toThrow();
    await expect(recordDetail(db, rekha, "home_visit", "vis_aarav_1")).rejects.toThrow(/not found/);
  });

  it("cannot reassign a beneficiary to a worker from another centre", async () => {
    const meena = await actor(db, "usr_meena");
    await expect(assignBeneficiary(db, meena, { beneficiaryId: "ben_priya_r", workerId: "usr_kavitha" })).rejects.toThrow(/centre/);
  });

  it("reassignment closes history and moves open tasks", async () => {
    const meena = await actor(db, "usr_meena");
    await assignBeneficiary(db, meena, { beneficiaryId: "ben_priya_r", workerId: "usr_asha", reason: "Sunita on leave" });
    const asha = await actor(db, "usr_asha");
    const boot = await workerBootstrap(db, asha);
    expect(boot.beneficiaries.some((b) => b.id === "ben_priya_r")).toBe(true);
    expect(boot.tasks.some((t) => t.id === "tsk_priya_r")).toBe(true);
    const sunitaBoot = await workerBootstrap(db, await actor(db, "usr_sunita"));
    expect(sunitaBoot.beneficiaries.some((b) => b.id === "ben_priya_r")).toBe(false);
  });

  it("dashboard metrics derive from stored data", async () => {
    const meena = await actor(db, "usr_meena");
    const before = await dashboard(db, meena, {});
    const sunita = await actor(db, "usr_sunita");
    await applyOps(db, sunita, [{ clientOpId: opId(), type: "daily_record.create", payload: { date: today, attendance: 28, hotMeals: 26 } }]);
    const after = await dashboard(db, meena, {});
    expect(after.metrics.dailySubmissionsToday).toBe(before.metrics.dailySubmissionsToday + 1);
    expect(after.metrics.activeWorkers).toBe(4);
    expect(after.centres).toBe(3);
  });

  it("workers cannot reuse another user's op id", async () => {
    const sunita = await actor(db, "usr_sunita");
    const asha = await actor(db, "usr_asha");
    const id = opId();
    await applyOps(db, sunita, [{ clientOpId: id, type: "task.status", payload: { taskId: "tsk_priya_r", status: "in_progress" } }]);
    const [r] = await applyOps(db, asha, [{ clientOpId: id, type: "task.status", payload: { taskId: "tsk_priya_r", status: "in_progress" } }]);
    expect(r.status).toBe("rejected");
  });
});

void homeVisits;
