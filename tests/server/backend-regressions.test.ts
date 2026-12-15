import { beforeEach, expect, it, vi } from "vitest";
import { and, eq, isNull, sql } from "drizzle-orm";
import type { ClientOp } from "@/lib/api/ops";
import { todayIST, addDays } from "@/lib/dates";
import { getAuth } from "@/server/auth/config";
import type { Actor } from "@/server/auth/guard";
import type { Db } from "@/server/db/client";
import { beneficiaryAssignments, concernFlags, homeVisits, memberships, recordVersions, reviews, syncOps, tasks, users } from "@/server/db/schema";
import { applyOps } from "@/server/services/ops";
import { getSimFlags, setSimFlags } from "@/server/services/sim";
import { assignBeneficiary, beneficiaryHistory, createTask, dashboard, listBeneficiaries, listCentres, listTasks, listWorkers, setWorkerActive, submitReview, updateTask } from "@/server/services/supervisor";
import { recordDetail, workerBootstrap } from "@/server/services/worker";
import { actor, freshDb, opId } from "./helpers";

vi.mock("server-only", () => ({}));

let db: Db;
const today = todayIST();
beforeEach(async () => { db = await freshDb(); }, 60_000);

const daily = (date = today): ClientOp => ({
  clientOpId: opId(), type: "daily_record.create", payload: { date, attendance: 20, hotMeals: 15 },
});

async function visit(worker: Actor, beneficiaryId: string, days: number, weightKg?: number) {
  const [result] = await applyOps(db, worker, [{
    clientOpId: opId(), type: "home_visit.create", payload: { beneficiaryId, visitDate: addDays(today, days), weightKg, observations: [] },
  }]);
  expect(result.status).toBe("applied");
  return result.entityId!;
}

it("serializes concurrent operation replays and never returns another owner's result", async () => {
  const sunita = await actor(db, "usr_sunita");
  const asha = await actor(db, "usr_asha");
  const op = daily();
  const [[first], [second]] = await Promise.all([applyOps(db, sunita, [op]), applyOps(db, sunita, [op])]);
  expect([first.status, second.status].sort()).toEqual(["applied", "duplicate"]);
  expect(first.entityId).toBe(second.entityId);
  const [other] = await applyOps(db, asha, [op]);
  expect(other).toMatchObject({ status: "rejected", error: { code: "op_id_reused" } });
  expect(other.entityId).toBeUndefined();

  const [sameDate] = await applyOps(db, asha, [daily()]);
  expect(sameDate).toMatchObject({ status: "conflict", error: { code: "duplicate_record" } });
  expect(sameDate.error?.details).toBeUndefined();
  expect(await db.select().from(recordVersions).where(eq(recordVersions.clientOpId, op.clientOpId))).toHaveLength(1);
  const register = () => applyOps(db, sunita, [{
    clientOpId: opId(), type: "beneficiary.create",
    payload: { id: opId(), name: "Neha Bano", category: "pregnant" },
  }]);
  const registrations = (await Promise.all([register(), register()])).flat();
  expect(registrations.map((r) => r.status)).toEqual(["applied", "applied"]);
  expect(registrations[0].error).toEqual({ code: "same_name_exists", message: "Another beneficiary at this centre has this name" });
});

it("limits worker bootstrap, beneficiary history and nested record reads to the worker's records", async () => {
  const sunita = await actor(db, "usr_sunita");
  const asha = await actor(db, "usr_asha");
  const meena = await actor(db, "usr_meena");
  await applyOps(db, sunita, [daily()]);
  await assignBeneficiary(db, meena, { beneficiaryId: "ben_priya_r", workerId: asha.id });
  const id = await visit(asha, "ben_priya_r", 0, 13.5);
  const bootstrap = await workerBootstrap(db, asha);
  expect(bootstrap.visits.map((row) => row.id)).toEqual([id]);
  expect(bootstrap.dailyRecords).toEqual([]);
  expect(bootstrap.summary.dailyRecordDone).toBe(true);
  const history = await beneficiaryHistory(db, asha, "ben_priya_r");
  expect(history.visits.map((row) => row.id)).toEqual([id]);
  expect(history.assignments).toEqual([]);
  const detail = await recordDetail(db, asha, "home_visit", id);
  expect(detail.previousVisits).toMatchObject([{ id }]);
  expect(detail.concerns[0].detail).toEqual({ currentKg: 13.5 });
  await expect(recordDetail(db, asha, "home_visit", "vis_priya_r_2")).rejects.toMatchObject({ status: 404 });
});

it("rejects task/record mismatches and rolls back the ledger, record, version and concern writes", async () => {
  const sunita = await actor(db, "usr_sunita");
  const op: ClientOp = {
    clientOpId: opId(), type: "home_visit.create",
    payload: { beneficiaryId: "ben_priya_r", visitDate: today, observations: [{ code: "cough", negated: false }], taskId: "tsk_sita" },
  };
  const [rejected] = await applyOps(db, sunita, [op]);
  expect(rejected.error?.code).toBe("task_mismatch");
  expect(await db.select().from(syncOps).where(eq(syncOps.clientOpId, op.clientOpId))).toEqual([]);
  expect(await db.select().from(homeVisits).where(eq(homeVisits.clientOpId, op.clientOpId))).toEqual([]);
  expect(await db.select().from(recordVersions).where(eq(recordVersions.clientOpId, op.clientOpId))).toEqual([]);
  expect(await db.select().from(concernFlags).where(eq(concernFlags.beneficiaryId, "ben_priya_r"))).toEqual([]);
  const [sitaTask] = await db.select().from(tasks).where(eq(tasks.id, "tsk_sita"));
  expect(sitaTask.status).toBe("assigned");

  const id = await visit(sunita, "ben_priya_r", 0);
  const [second] = await applyOps(db, sunita, [{ ...op, clientOpId: opId(), payload: { ...op.payload, taskId: "tsk_priya_r" } }]);
  expect(second.status).toBe("conflict");
  const [task] = await db.select().from(tasks).where(eq(tasks.id, "tsk_priya_r"));
  expect(task.completedRecordId).toBe(id);
  const [started] = await applyOps(db, sunita, [{ clientOpId: opId(), type: "task.status", payload: { taskId: task.id, status: "in_progress" } }]);
  expect(started.status).toBe("conflict");
});

it("rejects zero-row optimistic writes without creating a version, review or follow-up", async () => {
  const sunita = await actor(db, "usr_sunita");
  const meena = await actor(db, "usr_meena");
  const [record] = await applyOps(db, sunita, [daily()]);
  // A trigger models an UPDATE that reports no write even though the initial read found the record.
  await db.execute(sql.raw("CREATE FUNCTION skip_record_update() RETURNS trigger LANGUAGE plpgsql AS 'BEGIN RETURN NULL; END;'"));
  await db.execute(sql.raw("CREATE TRIGGER skip_record_update BEFORE UPDATE ON daily_records FOR EACH ROW EXECUTE FUNCTION skip_record_update()"));
  const [correction] = await applyOps(db, sunita, [{
    clientOpId: opId(), type: "record.correct",
    payload: { recordType: "daily_record", recordId: record.entityId!, baseVersion: 1, changes: { hotMeals: 16 } },
  }]);
  expect(correction).toMatchObject({ status: "conflict", error: { code: "version_conflict" } });
  const before = await db.select().from(tasks);
  await expect(submitReview(db, meena, {
    recordType: "daily_record", recordId: record.entityId!, recordVersion: 1, action: "follow_up_assigned",
    followUp: { dueDate: today, priority: "soon" },
  })).rejects.toMatchObject({ status: 409 });
  expect(await db.select().from(tasks)).toHaveLength(before.length);
  expect(await db.select().from(reviews).where(eq(reviews.recordId, record.entityId!))).toEqual([]);
  expect(await db.select().from(recordVersions).where(eq(recordVersions.recordId, record.entityId!))).toHaveLength(1);
});

it("queues a version conflict for two different corrections based on the same version", async () => {
  const sunita = await actor(db, "usr_sunita");
  const [record] = await applyOps(db, sunita, [daily()]);
  const correct = (hotMeals: number) => applyOps(db, sunita, [{
    clientOpId: opId(), type: "record.correct", payload: { recordType: "daily_record", recordId: record.entityId!, baseVersion: 1, changes: { hotMeals } },
  }]);
  const results = (await Promise.all([correct(16), correct(17)])).flat();
  expect(results.map((r) => r.status).sort()).toEqual(["applied", "conflict"]);
  expect(results.find((r) => r.status === "conflict")?.error?.code).toBe("version_conflict");
});

it("enforces the creation limits for corrections and keeps linked visits with their beneficiaries", async () => {
  const sunita = await actor(db, "usr_sunita");
  const [record] = await applyOps(db, sunita, [daily()]);
  const id = await visit(sunita, "ben_priya_r", 0, 13.5);
  const corrections: ClientOp[] = [
    { clientOpId: opId(), type: "record.correct", payload: { recordType: "daily_record", recordId: record.entityId!, baseVersion: 1, changes: { attendance: 1000 } } },
    { clientOpId: opId(), type: "record.correct", payload: { recordType: "daily_record", recordId: record.entityId!, baseVersion: 1, changes: { date: addDays(today, 5) } } },
    { clientOpId: opId(), type: "record.correct", payload: { recordType: "home_visit", recordId: id, baseVersion: 1, changes: { weightKg: 105 } } },
    { clientOpId: opId(), type: "record.correct", payload: { recordType: "home_visit", recordId: id, baseVersion: 1, changes: { beneficiaryId: "ben_priya_s" } } },
  ];
  const results = await applyOps(db, sunita, corrections);
  expect(results.map((r) => r.error?.code)).toEqual(["implausible", "future_date", "weight_out_of_range", "task_mismatch"]);
  await expect(recordDetail(db, sunita, "home_visit", id)).resolves.toMatchObject({ record: { version: 1, beneficiaryId: "ben_priya_r" } });
});

it("recalculates the affected next measured visits, including after a backfilled measurement", async () => {
  const sunita = await actor(db, "usr_sunita");
  const baseline = await visit(sunita, "ben_geeta", -7, 55);
  await visit(sunita, "ben_geeta", -5);
  const middle = await visit(sunita, "ben_geeta", -3, 54);
  const latest = await visit(sunita, "ben_geeta", -1, 53.5);
  const activeFlags = (id: string) => db.select().from(concernFlags).where(and(eq(concernFlags.recordId, id), isNull(concernFlags.supersededAt)));
  expect(await activeFlags(middle)).toMatchObject([{ detail: { previousVisitId: baseline } }]);
  const [latestBefore] = await activeFlags(latest);
  const [correction] = await applyOps(db, sunita, [{
    clientOpId: opId(), type: "record.correct",
    payload: { recordType: "home_visit", recordId: baseline, baseVersion: 1, changes: { weightKg: 54.1 } },
  }]);
  expect(correction.status).toBe("applied");
  expect(await activeFlags(middle)).toEqual([]);
  expect(await activeFlags(latest)).toMatchObject([{ id: latestBefore.id }]);
  const backfill = await visit(sunita, "ben_geeta", -2, 53.6);
  expect(await activeFlags(latest)).toEqual([]);
  const other = await visit(sunita, "ben_radha", -1, 53.4);
  expect(await activeFlags(other)).toEqual([]);
  const [moved] = await applyOps(db, sunita, [{
    clientOpId: opId(), type: "record.correct",
    payload: { recordType: "home_visit", recordId: middle, baseVersion: 1, changes: { beneficiaryId: "ben_radha" } },
  }]);
  expect(moved.status).toBe("applied");
  expect(await activeFlags(backfill)).toMatchObject([{ detail: { previousVisitId: baseline } }]);
  expect(await activeFlags(other)).toMatchObject([{ detail: { previousVisitId: middle } }]);
});

it("moves existing open tasks with a task-created reassignment and assigns follow-ups to the current worker", async () => {
  const meena = await actor(db, "usr_meena");
  await createTask(db, meena, {
    type: "home_visit", assigneeId: "usr_asha", beneficiaryId: "ben_aarav", assignBeneficiary: true, dueDate: today, priority: "soon",
  });
  const history = await db.select().from(beneficiaryAssignments).where(eq(beneficiaryAssignments.beneficiaryId, "ben_aarav"));
  expect(history).toHaveLength(2);
  expect(history.find((row) => row.workerId === "usr_sunita")?.endedAt).toBeInstanceOf(Date);
  expect(history.find((row) => row.workerId === "usr_asha")?.endedAt).toBeNull();
  const [moved] = await db.select().from(tasks).where(eq(tasks.id, "tsk_aarav_fu"));
  expect(moved.assigneeId).toBe("usr_asha");
  const review = await submitReview(db, meena, {
    recordType: "home_visit", recordId: "vis_aarav_1", recordVersion: 1, action: "follow_up_assigned",
    followUp: { dueDate: today, priority: "soon" }, concernIds: ["flag_aarav"],
  });
  const [followUp] = await db.select().from(tasks).where(eq(tasks.id, review.followUpTaskId!));
  expect(followUp).toMatchObject({ assigneeId: "usr_asha", parentReviewId: review.reviewId });
  const [storedReview] = await db.select().from(reviews).where(eq(reviews.id, review.reviewId));
  expect(storedReview.workerId).toBe("usr_sunita");
  await updateTask(db, meena, "tsk_done_1", { status: "reopened" });
  const [reopened] = await db.select().from(tasks).where(eq(tasks.id, "tsk_done_1"));
  expect(reopened).toMatchObject({ status: "reopened", completedAt: null, completedRecordId: null });
});

it("rejects unrelated concern references and rolls back pending follow-ups and review status", async () => {
  const meena = await actor(db, "usr_meena");
  await expect(submitReview(db, meena, {
    recordType: "home_visit", recordId: "vis_aarav_1", recordVersion: 1, action: "follow_up_assigned",
    concernIds: ["flag_divya"], followUp: { dueDate: today, priority: "soon" },
  })).rejects.toMatchObject({ status: 409 });
  const [visit] = await db.select().from(homeVisits).where(eq(homeVisits.id, "vis_aarav_1"));
  expect(visit.reviewStatus).toBe("pending");
  expect(await db.select().from(reviews).where(eq(reviews.recordId, visit.id))).toEqual([]);
  expect(await db.select().from(tasks).where(and(eq(tasks.beneficiaryId, "ben_aarav"), eq(tasks.type, "follow_up")))).toHaveLength(1);
});

it("scopes worker totals and account-wide actions across active memberships", async () => {
  const meena = await actor(db, "usr_meena");
  await db.insert(memberships).values({ id: "extra_assignment", userId: "usr_anita", centreId: "ctr_rampur", role: "worker" });
  const [anita] = (await listWorkers(db, meena, "ctr_rampur")).filter((row) => row.id === "usr_anita");
  expect(anita).toMatchObject({ assignedBeneficiaries: 0, openTasks: 0 });
  await expect(setWorkerActive(db, meena, "usr_anita", false)).rejects.toMatchObject({ status: 403 });
  await expect(setSimFlags(db, meena, "usr_anita", { syncFail: true })).rejects.toMatchObject({ status: 403 });
  const [user] = await db.select().from(users).where(eq(users.id, "usr_anita"));
  expect(user.active).toBe(true);
  expect((await getSimFlags(db, "usr_anita")).syncFail).toBe(false);
  await db.update(memberships).set({ active: false }).where(eq(memberships.id, "extra_assignment"));
  await expect(setSimFlags(db, meena, "usr_anita", { syncFail: true })).rejects.toMatchObject({ status: 403 });
  expect((await listWorkers(db, meena, "ctr_rampur")).map((row) => row.id)).not.toContain("usr_anita");
  await Promise.all([
    setSimFlags(db, meena, "usr_sunita", { syncFail: true }),
    setSimFlags(db, meena, "usr_sunita", { ttsFail: true }),
  ]);
  expect(await getSimFlags(db, "usr_sunita")).toMatchObject({ syncFail: true, ttsFail: true });
});

it("checks current jurisdiction before touching a worker's task or review", async () => {
  const sunita = await actor(db, "usr_sunita");
  const meena = await actor(db, "usr_meena");
  const [record] = await applyOps(db, sunita, [daily()]);
  const review = await submitReview(db, meena, { recordType: "daily_record", recordId: record.entityId!, recordVersion: 1, action: "reviewed" });
  const relocated = { ...sunita, centreIds: ["ctr_kovil"] };
  const [task] = await applyOps(db, relocated, [{ clientOpId: opId(), type: "task.status", payload: { taskId: "tsk_priya_r", status: "in_progress" } }]);
  expect(task.status).toBe("rejected");
  await applyOps(db, relocated, [{ clientOpId: opId(), type: "feedback.seen", payload: { reviewIds: [review.reviewId] } }]);
  const [saved] = await db.select().from(reviews).where(eq(reviews.id, review.reviewId));
  expect(saved.seenByWorkerAt).toBeNull();
  const bootstrap = await workerBootstrap(db, relocated);
  expect(bootstrap).toMatchObject({ beneficiaries: [], tasks: [], feedback: [] });
  await applyOps(db, sunita, [{ clientOpId: opId(), type: "feedback.seen", payload: { reviewIds: [review.reviewId] } }]);
  const [seen] = await db.select().from(reviews).where(eq(reviews.id, review.reviewId));
  expect(seen.seenByWorkerAt).toBeInstanceOf(Date);
});

it("rejects invalid supervisor filters and bounds the dashboard date range", async () => {
  const meena = await actor(db, "usr_meena");
  await expect(dashboard(db, meena, { from: "2026-02-30", to: today })).rejects.toHaveProperty("issues");
  await expect(dashboard(db, meena, { from: addDays(today, -900), to: today })).rejects.toMatchObject({ status: 400 });
  await expect(listTasks(db, meena, { status: "done" })).rejects.toHaveProperty("issues");
  await expect(listBeneficiaries(db, meena, { category: "unknown" })).rejects.toHaveProperty("issues");
});

it("keeps Better Auth role, activation and interface language server-controlled", () => {
  const auth = getAuth();
  expect(auth.options.emailAndPassword.disableSignUp).toBe(true);
  expect(auth.options.user.additionalFields).toMatchObject({
    role: { input: false }, active: { input: false }, preferredLang: { input: false },
  });
});

it("only lets supervisors move tasks along legal transitions", async () => {
  const meena = await actor(db, "usr_meena");
  await expect(updateTask(db, meena, "tsk_aarav_fu", { status: "reviewed" })).rejects.toMatchObject({ status: 409 });
  await expect(updateTask(db, meena, "tsk_aarav_fu", { status: "reopened" })).rejects.toMatchObject({ status: 409 });
  await expect(updateTask(db, meena, "tsk_done_1", { status: "cancelled" })).rejects.toMatchObject({ status: 409 });
  await expect(updateTask(db, meena, "tsk_done_1", { status: "reviewed" })).rejects.toMatchObject({ status: 409 });
  await db.update(tasks).set({ status: "completed" }).where(eq(tasks.id, "tsk_done_1"));
  await updateTask(db, meena, "tsk_done_1", { status: "reviewed" });
  await updateTask(db, meena, "tsk_aarav_fu", { status: "cancelled" });
  await expect(updateTask(db, meena, "tsk_aarav_fu", { status: "cancelled" })).rejects.toMatchObject({ status: 409 });
  await updateTask(db, meena, "tsk_aarav_fu", { status: "reopened" });
  const [task] = await db.select().from(tasks).where(eq(tasks.id, "tsk_aarav_fu"));
  expect(task.status).toBe("reopened");
});

it("lists centre totals that agree with the worker list", async () => {
  const meena = await actor(db, "usr_meena");
  const centres = await listCentres(db, meena);
  expect(centres.length).toBe(meena.centreIds.length);
  for (const c of centres) {
    expect((await listWorkers(db, meena, c.id)).length).toBe(c.workers);
    expect((await listBeneficiaries(db, meena, { centreId: c.id })).length).toBeLessThanOrEqual(c.beneficiaries);
  }
  expect(centres.some((c) => c.beneficiaries > 0)).toBe(true);
  await applyOps(db, await actor(db, "usr_sunita"), [daily()]);
  expect((await listCentres(db, meena)).some((c) => c.submittedToday)).toBe(true);
});
