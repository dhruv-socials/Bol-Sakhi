import { and, asc, desc, eq, inArray, isNull, lte, or, sql } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import type { Db } from "@/server/db/client";
import {
  auditLogs,
  beneficiaries,
  beneficiaryAssignments,
  centres,
  dailyRecords,
  homeVisits,
  recordVersions,
  reviews,
  syncOps,
  tasks,
} from "@/server/db/schema";
import type { Actor } from "@/server/auth/guard";
import type { ClientOp, OpResult } from "@/lib/api/ops";
import { HttpError } from "@/server/http/errors";
import { addDays, todayIST } from "@/lib/dates";
import { OPEN_TASK_STATUSES, VISIT_TASK_TYPES, isOpenTask } from "@/lib/domain/tasks";
import { recomputeConcernsForVisit, recomputeNextWeightConcerns } from "./concerns";
import { serverLimits } from "./limits";

type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

class OpRejected extends Error {
  constructor(
    public code: string,
    message: string,
    public status: "rejected" | "conflict" = "rejected",
    public details?: unknown,
  ) {
    super(message);
  }
}

function isUniqueViolation(e: unknown): boolean {
  const err = e as { code?: string; cause?: { code?: string } };
  return err?.code === "23505" || err?.cause?.code === "23505";
}

/**
 * Apply a batch of client operations. Each op runs in its own transaction and is idempotent
 * by clientOpId: replays return the stored result with status "duplicate".
 */
export async function applyOps(db: Db, actor: Actor, ops: ClientOp[]): Promise<OpResult[]> {
  const results: OpResult[] = [];
  for (const op of ops) results.push(await applyOne(db, actor, op));
  return results;
}

async function applyOne(db: Db, actor: Actor, op: ClientOp): Promise<OpResult> {
  try {
    return await db.transaction(async (tx) => {
      // Claim before dispatch, so a concurrent replay cannot run any domain writes.
      const [claim] = await tx.insert(syncOps).values({
        clientOpId: op.clientOpId,
        userId: actor.id,
        opType: op.type,
        status: "applied",
      }).onConflictDoNothing({ target: syncOps.clientOpId }).returning({ id: syncOps.clientOpId });
      if (!claim) {
        const [prior] = await tx.select().from(syncOps).where(eq(syncOps.clientOpId, op.clientOpId));
        if (prior.userId !== actor.id || prior.opType !== op.type) {
          throw new OpRejected("op_id_reused", "This operation id was already used for a different entry. Retry with a new id.");
        }
        const stored = prior.result as unknown as OpResult;
        return { ...stored, clientOpId: op.clientOpId, status: prior.status === "applied" ? "duplicate" : (stored?.status ?? "rejected") };
      }
      const res = await dispatch(tx, actor, op);
      const result: OpResult = { clientOpId: op.clientOpId, status: "applied", ...res };
      await tx.update(syncOps).set({ result: result as unknown as Record<string, unknown> }).where(eq(syncOps.clientOpId, op.clientOpId));
      return result;
    });
  } catch (e) {
    // Conflicts and rejections are not recorded as applied. A corrected retry with a NEW op id works,
    // and a replay of the same op id runs the checks again because state may have changed.
    if (e instanceof OpRejected) {
      return { clientOpId: op.clientOpId, status: e.status, error: { code: e.code, message: e.message, details: e.details } };
    }
    if (e instanceof HttpError) {
      return { clientOpId: op.clientOpId, status: "rejected", error: { code: e.code, message: e.message } };
    }
    if (isUniqueViolation(e)) {
      return { clientOpId: op.clientOpId, status: "conflict", error: { code: "duplicate_record", message: "A matching record already exists" } };
    }
    throw e;
  }
}

async function dispatch(tx: Tx, actor: Actor, op: ClientOp): Promise<Partial<OpResult>> {
  switch (op.type) {
    case "daily_record.create":
      return createDailyRecord(tx, actor, op.clientOpId, op.payload);
    case "home_visit.create":
      return createHomeVisit(tx, actor, op.clientOpId, op.payload);
    case "beneficiary.create":
      return createBeneficiary(tx, actor, op.clientOpId, op.payload);
    case "record.correct":
      return correctRecord(tx, actor, op.clientOpId, op.payload);
    case "task.status":
      return startTask(tx, actor, op.payload);
    case "feedback.seen":
      return markFeedbackSeen(tx, actor, op.payload);
  }
}

function workerCentre(actor: Actor): string {
  if (actor.role !== "worker") throw new OpRejected("forbidden", "Only field workers can save field records");
  const c = actor.centreIds[0];
  if (!c) throw new OpRejected("no_centre", "You are not assigned to a centre. Ask your supervisor to add you to one.");
  return c;
}

function assertNotFuture(date: string, field: string) {
  const today = todayIST();
  if (date > addDays(today, 1)) throw new OpRejected("future_date", `${field} cannot be in the future`, "rejected", { date, today });
}

async function audit(tx: Tx, actor: Actor, action: string, entityType: string, entityId: string, centreId?: string, meta?: Record<string, unknown>) {
  await tx.insert(auditLogs).values({ id: randomUUID(), actorId: actor.id, action, entityType, entityId, centreId, meta });
}

// ---------------------------------------------------------------------------

type DailyPayload = Extract<ClientOp, { type: "daily_record.create" }>["payload"];

function validateDaily(date: string, p: { attendance: number; hotMeals: number; thrDistributed?: number | null }) {
  const limits = serverLimits();
  assertNotFuture(date, "Record date");
  if (p.hotMeals > p.attendance) {
    throw new OpRejected("meals_exceed_attendance", "Hot meals cannot be more than attendance", "rejected", { attendance: p.attendance, hotMeals: p.hotMeals });
  }
  if (p.attendance > limits.maxAttendance) {
    throw new OpRejected("implausible", `Attendance above ${limits.maxAttendance} needs supervisor review`);
  }
  if (p.thrDistributed != null && p.thrDistributed > limits.maxThr) {
    throw new OpRejected("thr_exceeds_limit", `Take-home ration above ${limits.maxThr} needs supervisor review`);
  }
}

async function createDailyRecord(tx: Tx, actor: Actor, clientOpId: string, p: DailyPayload) {
  const centreId = workerCentre(actor);
  validateDaily(p.date, p);

  const existing = await tx
    .select({ id: dailyRecords.id, version: dailyRecords.version, workerId: dailyRecords.workerId })
    .from(dailyRecords)
    .where(and(eq(dailyRecords.centreId, centreId), eq(dailyRecords.recordDate, p.date)))
    .limit(1);
  if (existing[0]) {
    throw new OpRejected("duplicate_record", "A daily record already exists for this date. Open it to make a correction.", "conflict", existing[0].workerId === actor.id ? {
      recordId: existing[0].id,
      version: existing[0].version,
    } : undefined);
  }

  const id = randomUUID();
  await tx.insert(dailyRecords).values({
    id,
    centreId,
    workerId: actor.id,
    recordDate: p.date,
    attendance: p.attendance,
    hotMeals: p.hotMeals,
    thrDistributed: p.thrDistributed ?? null,
    evidence: p.evidence ?? null,
    clientOpId,
  });
  await tx.insert(recordVersions).values({
    id: randomUUID(),
    recordType: "daily_record",
    recordId: id,
    version: 1,
    data: { date: p.date, attendance: p.attendance, hotMeals: p.hotMeals, thrDistributed: p.thrDistributed ?? null },
    changedBy: actor.id,
    reason: "created",
    clientOpId,
  });
  // Link to an explicit task, or close the worker's open daily-record task due on or before this date.
  let taskId = p.taskId ?? null;
  if (!taskId) {
    const [t] = await tx
      .select({ id: tasks.id })
      .from(tasks)
      .where(
        and(
          eq(tasks.assigneeId, actor.id),
          eq(tasks.centreId, centreId),
          eq(tasks.type, "daily_record"),
          inArray(tasks.status, OPEN_TASK_STATUSES),
          lte(tasks.dueDate, p.date),
        ),
      )
      .orderBy(desc(tasks.dueDate))
      .limit(1);
    taskId = t?.id ?? null;
  }
  if (taskId) await completeTask(tx, actor, taskId, { type: "daily_record", id, centreId, beneficiaryId: null });
  await audit(tx, actor, "daily_record.create", "daily_record", id, centreId);
  return { entityId: id, version: 1 };
}

// ---------------------------------------------------------------------------

type VisitPayload = Extract<ClientOp, { type: "home_visit.create" }>["payload"];

async function assertAssignedBeneficiary(tx: Tx, actor: Actor, beneficiaryId: string) {
  const [b] = await tx.select().from(beneficiaries).where(eq(beneficiaries.id, beneficiaryId)).for("no key update");
  if (!b?.active || !actor.centreIds.includes(b.centreId)) throw new OpRejected("unknown_beneficiary", "Beneficiary not found in your centre");
  if (actor.role !== "worker") return b;
  const [a] = await tx
    .select({ workerId: beneficiaryAssignments.workerId })
    .from(beneficiaryAssignments)
    .where(and(eq(beneficiaryAssignments.beneficiaryId, beneficiaryId), isNull(beneficiaryAssignments.endedAt)))
    .limit(1);
  if (!a || a.workerId !== actor.id) throw new OpRejected("not_assigned", "This beneficiary is not assigned to you");
  return b;
}

function validateWeight(category: typeof beneficiaries.$inferSelect.category, weightKg: number | null | undefined) {
  if (weightKg == null) return;
  const limits = serverLimits();
  const [lo, hi] = category === "child" ? limits.childWeightKg : limits.adultWeightKg;
  if (weightKg < lo || weightKg > hi) {
    throw new OpRejected("weight_out_of_range", `Weight ${weightKg} kg is outside the expected range of ${lo} to ${hi} kg. Check the scale reading.`, "rejected", { lo, hi });
  }
}

async function createHomeVisit(tx: Tx, actor: Actor, clientOpId: string, p: VisitPayload) {
  workerCentre(actor);
  assertNotFuture(p.visitDate, "Visit date");
  const b = await assertAssignedBeneficiary(tx, actor, p.beneficiaryId);
  validateWeight(b.category, p.weightKg);

  // Link to an explicit task, or the worker's next open visit/follow-up task for this beneficiary.
  let taskId = p.taskId ?? null;
  if (!taskId) {
    const [t] = await tx
      .select({ id: tasks.id })
      .from(tasks)
      .where(
        and(
          eq(tasks.assigneeId, actor.id),
          eq(tasks.beneficiaryId, b.id),
          eq(tasks.centreId, b.centreId),
          inArray(tasks.type, VISIT_TASK_TYPES),
          inArray(tasks.status, OPEN_TASK_STATUSES),
        ),
      )
      .orderBy(asc(tasks.dueDate))
      .limit(1);
    taskId = t?.id ?? null;
  }

  const id = randomUUID();
  if (taskId) await completeTask(tx, actor, taskId, { type: "home_visit", id, centreId: b.centreId, beneficiaryId: b.id });
  await tx.insert(homeVisits).values({
    id,
    centreId: b.centreId,
    workerId: actor.id,
    beneficiaryId: b.id,
    taskId,
    visitDate: p.visitDate,
    weightKg: p.weightKg ?? null,
    observations: p.observations,
    notes: p.notes ?? null,
    evidence: p.evidence ?? null,
    clientOpId,
  });
  await tx.insert(recordVersions).values({
    id: randomUUID(),
    recordType: "home_visit",
    recordId: id,
    version: 1,
    data: { beneficiaryId: b.id, visitDate: p.visitDate, weightKg: p.weightKg ?? null, observations: p.observations, notes: p.notes ?? null },
    changedBy: actor.id,
    reason: "created",
    clientOpId,
  });
  await recomputeConcernsForVisit(tx, id);
  if (p.weightKg != null) await recomputeNextWeightConcerns(tx, b.id, b.centreId, p.visitDate);
  await audit(tx, actor, "home_visit.create", "home_visit", id, b.centreId, { taskId });
  return { entityId: id, version: 1 };
}

async function completeTask(tx: Tx, actor: Actor, taskId: string, record: {
  type: "daily_record" | "home_visit";
  id: string;
  centreId: string;
  beneficiaryId: string | null;
}) {
  const [t] = await tx.select().from(tasks).where(eq(tasks.id, taskId)).for("no key update");
  if (!t || t.assigneeId !== actor.id || t.centreId !== record.centreId) throw new OpRejected("task_not_found", "Task not found");
  const compatible = record.type === "daily_record"
    ? ["daily_record", "record_clarification"].includes(t.type)
    : (VISIT_TASK_TYPES as readonly string[]).includes(t.type);
  if (!compatible || t.beneficiaryId !== record.beneficiaryId) throw new OpRejected("task_mismatch", "Task does not match this record");
  if (!isOpenTask(t.status)) throw new OpRejected("task_unavailable", "This task is no longer open", "conflict");
  await tx.update(tasks).set({ status: "completed", completedAt: new Date(), completedRecordType: record.type, completedRecordId: record.id }).where(eq(tasks.id, taskId));
}

/** A correction answers a supervisor's record-clarification task: close it with the record. */
async function completeClarification(tx: Tx, actor: Actor, taskId: string, record: { type: "daily_record" | "home_visit"; id: string; centreId: string }) {
  const [t] = await tx.select().from(tasks).where(eq(tasks.id, taskId)).for("no key update");
  if (!t || t.assigneeId !== actor.id || t.centreId !== record.centreId) throw new OpRejected("task_not_found", "Task not found");
  if (t.type !== "record_clarification") throw new OpRejected("task_mismatch", "Task does not match this record");
  if (t.parentReviewId) {
    const [r] = await tx.select({ recordType: reviews.recordType, recordId: reviews.recordId }).from(reviews).where(eq(reviews.id, t.parentReviewId)).limit(1);
    if (r && (r.recordType !== record.type || r.recordId !== record.id)) throw new OpRejected("task_mismatch", "Task does not match this record");
  }
  if (!isOpenTask(t.status)) return;
  await tx.update(tasks).set({ status: "completed", completedAt: new Date(), completedRecordType: record.type, completedRecordId: record.id }).where(eq(tasks.id, taskId));
}

// ---------------------------------------------------------------------------

type BenPayload = Extract<ClientOp, { type: "beneficiary.create" }>["payload"];

async function nextDisplayId(tx: Tx, centreId: string) {
  const [c] = await tx.select({ code: centres.code }).from(centres).where(eq(centres.id, centreId)).limit(1);
  const rows = await tx.select({ d: beneficiaries.displayId }).from(beneficiaries).where(eq(beneficiaries.centreId, centreId));
  const max = rows.reduce((m, r) => Math.max(m, Number(r.d.split("-").pop()) || 0), 0);
  return `BS-${(c?.code ?? "AWC").replace(/[^A-Z0-9]/gi, "")}-${String(max + 1).padStart(4, "0")}`;
}

async function createBeneficiary(tx: Tx, actor: Actor, clientOpId: string, p: BenPayload) {
  const centreId = workerCentre(actor);
  if (p.category === "child" && !p.dateOfBirth) throw new OpRejected("missing_required", "Enter a date of birth or age for a child");
  if (p.dateOfBirth) assertNotFuture(p.dateOfBirth, "Date of birth");
  const [clash] = await tx.select({ id: beneficiaries.id }).from(beneficiaries).where(eq(beneficiaries.id, p.id)).limit(1);
  if (clash) throw new OpRejected("id_conflict", "Beneficiary id already exists", "conflict");

  // Two beneficiaries may share a name, because a name is not an identity. Report possible duplicates so the UI can warn.
  const sameName = await tx
    .select({ id: beneficiaries.id })
    .from(beneficiaries)
    .where(and(eq(beneficiaries.centreId, centreId), eq(beneficiaries.name, p.name)));

  await tx.select({ id: centres.id }).from(centres).where(eq(centres.id, centreId)).for("no key update");
  const displayId = await nextDisplayId(tx, centreId);
  await tx.insert(beneficiaries).values({
    id: p.id,
    displayId,
    centreId,
    name: p.name,
    aliases: p.aliases ?? [],
    category: p.category,
    dateOfBirth: p.dateOfBirth ?? null,
    expectedDeliveryDate: p.expectedDeliveryDate ?? null,
    guardianName: p.guardianName ?? null,
    sex: p.category === "child" ? (p.sex ?? null) : "female",
    createdBy: actor.id,
    clientOpId,
  });
  // The registering worker is assigned by default; supervisors can reassign.
  await tx.insert(beneficiaryAssignments).values({
    id: randomUUID(),
    beneficiaryId: p.id,
    workerId: actor.id,
    assignedBy: actor.id,
    reason: "registered by worker",
  });
  await audit(tx, actor, "beneficiary.create", "beneficiary", p.id, centreId, { sameNameCount: sameName.length });
  return { entityId: p.id, version: 1, error: sameName.length ? { code: "same_name_exists", message: "Another beneficiary at this centre has this name" } : undefined };
}

// ---------------------------------------------------------------------------

type CorrectionPayload = Extract<ClientOp, { type: "record.correct" }>["payload"];

async function correctRecord(tx: Tx, actor: Actor, clientOpId: string, p: CorrectionPayload) {
  if (p.recordType === "daily_record") {
    const [r] = await tx.select().from(dailyRecords).where(eq(dailyRecords.id, p.recordId)).for("no key update");
    if (!r || !actor.centreIds.includes(r.centreId)) throw new OpRejected("not_found", "Record not found");
    if (actor.role === "worker" && r.workerId !== actor.id) throw new OpRejected("forbidden", "Only the recording worker can correct this record");
    if (r.version !== p.baseVersion) {
      throw new OpRejected("version_conflict", "This record changed since you opened it. Reload it and try again.", "conflict", { currentVersion: r.version, current: { attendance: r.attendance, hotMeals: r.hotMeals, thrDistributed: r.thrDistributed, date: r.recordDate } });
    }
    const next = {
      attendance: p.changes.attendance ?? r.attendance,
      hotMeals: p.changes.hotMeals ?? r.hotMeals,
      thrDistributed: p.changes.thrDistributed !== undefined ? p.changes.thrDistributed : r.thrDistributed,
      recordDate: p.changes.date ?? r.recordDate,
    };
    validateDaily(next.recordDate, next);
    const version = r.version + 1;
    const [updated] = await tx
      .update(dailyRecords)
      .set({
        ...next,
        version,
        reviewStatus: r.reviewStatus === "reviewed" ? "changed_after_review" : r.reviewStatus,
        evidence: p.evidence ?? r.evidence,
      })
      .where(and(eq(dailyRecords.id, r.id), eq(dailyRecords.version, r.version))).returning({ id: dailyRecords.id });
    if (!updated) throw new OpRejected("version_conflict", "This record changed since you opened it. Reload it and try again.", "conflict");
    await tx.insert(recordVersions).values({
      id: randomUUID(),
      recordType: "daily_record",
      recordId: r.id,
      version,
      data: { date: next.recordDate, attendance: next.attendance, hotMeals: next.hotMeals, thrDistributed: next.thrDistributed, previous: { attendance: r.attendance, hotMeals: r.hotMeals, thrDistributed: r.thrDistributed, date: r.recordDate } },
      changedBy: actor.id,
      reason: p.reason ?? "correction",
      clientOpId,
    });
    if (p.taskId) await completeClarification(tx, actor, p.taskId, { type: "daily_record", id: r.id, centreId: r.centreId });
    await audit(tx, actor, "daily_record.correct", "daily_record", r.id, r.centreId, { from: r.version, to: version });
    return { entityId: r.id, version };
  }

  const [v] = await tx.select().from(homeVisits).where(eq(homeVisits.id, p.recordId)).limit(1);
  if (!v || !actor.centreIds.includes(v.centreId)) throw new OpRejected("not_found", "Record not found");
  if (actor.role === "worker" && v.workerId !== actor.id) throw new OpRejected("forbidden", "Only the recording worker can correct this record");
  if (v.version !== p.baseVersion) {
    throw new OpRejected("version_conflict", "This record changed since you opened it. Reload it and try again.", "conflict", { currentVersion: v.version });
  }
  const targetId = p.changes.beneficiaryId ?? v.beneficiaryId;
  // Lock timelines in a stable order before changing either of them.
  const timeline = await tx.select().from(beneficiaries)
    .where(inArray(beneficiaries.id, [...new Set([v.beneficiaryId, targetId])]))
    .orderBy(asc(beneficiaries.id)).for("no key update");
  const target = timeline.find((b) => b.id === targetId);
  if (!target || target.centreId !== v.centreId) throw new OpRejected("unknown_beneficiary", "Beneficiary not found in this centre");
  if (targetId !== v.beneficiaryId) {
    if (v.taskId) throw new OpRejected("task_mismatch", "A visit linked to a task cannot move to another beneficiary");
    await assertAssignedBeneficiary(tx, actor, targetId);
  }
  const next = {
    beneficiaryId: p.changes.beneficiaryId ?? v.beneficiaryId,
    visitDate: p.changes.visitDate ?? v.visitDate,
    weightKg: p.changes.weightKg !== undefined ? p.changes.weightKg : v.weightKg,
    observations: p.changes.observations ?? v.observations,
    notes: p.changes.notes !== undefined ? p.changes.notes : v.notes,
  };
  assertNotFuture(next.visitDate, "Visit date");
  if (p.changes.weightKg !== undefined || targetId !== v.beneficiaryId) validateWeight(target.category, next.weightKg);
  const version = v.version + 1;
  const [updated] = await tx
    .update(homeVisits)
    .set({
      ...next,
      version,
      reviewStatus: sql`case when ${homeVisits.reviewStatus} = 'reviewed' then 'changed_after_review'::review_status else ${homeVisits.reviewStatus} end`,
      evidence: p.evidence ?? v.evidence,
    })
    .where(and(eq(homeVisits.id, v.id), eq(homeVisits.version, v.version))).returning({ id: homeVisits.id });
  if (!updated) throw new OpRejected("version_conflict", "This record changed since you opened it. Reload it and try again.", "conflict");
  await tx.insert(recordVersions).values({
    id: randomUUID(),
    recordType: "home_visit",
    recordId: v.id,
    version,
    data: { ...next, previous: { beneficiaryId: v.beneficiaryId, visitDate: v.visitDate, weightKg: v.weightKg, observations: v.observations, notes: v.notes } },
    changedBy: actor.id,
    reason: p.reason ?? "correction",
    clientOpId,
  });
  // Recalculate concern flags from the corrected observation and supersede stale ones.
  await recomputeConcernsForVisit(tx, v.id);
  if (v.beneficiaryId !== next.beneficiaryId || v.visitDate !== next.visitDate || v.weightKg !== next.weightKg) {
    if (v.weightKg != null) await recomputeNextWeightConcerns(tx, v.beneficiaryId, v.centreId, v.visitDate);
    if (next.weightKg != null && (v.weightKg == null || v.beneficiaryId !== next.beneficiaryId || v.visitDate !== next.visitDate)) {
      await recomputeNextWeightConcerns(tx, next.beneficiaryId, v.centreId, next.visitDate);
    }
  }
  if (p.taskId) await completeClarification(tx, actor, p.taskId, { type: "home_visit", id: v.id, centreId: v.centreId });
  await audit(tx, actor, "home_visit.correct", "home_visit", v.id, v.centreId, { from: v.version, to: version });
  return { entityId: v.id, version };
}

async function startTask(tx: Tx, actor: Actor, p: { taskId: string; status: "in_progress" }) {
  workerCentre(actor);
  const [t] = await tx.select().from(tasks).where(eq(tasks.id, p.taskId)).for("no key update");
  if (!t || t.assigneeId !== actor.id || !actor.centreIds.includes(t.centreId)) throw new OpRejected("task_not_found", "Task not found");
  if (!isOpenTask(t.status)) throw new OpRejected("task_unavailable", "This task is no longer open", "conflict");
  if (["assigned", "reopened"].includes(t.status)) {
    await tx.update(tasks).set({ status: "in_progress" }).where(eq(tasks.id, t.id));
  }
  return { entityId: t.id };
}

async function markFeedbackSeen(tx: Tx, actor: Actor, p: { reviewIds: string[] }) {
  workerCentre(actor);
  const daily = tx.select({ id: dailyRecords.id }).from(dailyRecords).where(inArray(dailyRecords.centreId, actor.centreIds));
  const visits = tx.select({ id: homeVisits.id }).from(homeVisits).where(inArray(homeVisits.centreId, actor.centreIds));
  if (p.reviewIds.length) {
    await tx
      .update(reviews)
      .set({ seenByWorkerAt: new Date() })
      .where(and(inArray(reviews.id, p.reviewIds), eq(reviews.workerId, actor.id), isNull(reviews.seenByWorkerAt),
        or(and(eq(reviews.recordType, "daily_record"), inArray(reviews.recordId, daily)),
           and(eq(reviews.recordType, "home_visit"), inArray(reviews.recordId, visits)))));
  }
  return {};
}

export { OpRejected };
