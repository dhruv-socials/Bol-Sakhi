import { and, asc, count, desc, eq, gte, inArray, isNull, lte, or, sql } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import type { Db } from "@/server/db/client";
import {
  auditLogs,
  beneficiaries,
  beneficiaryAssignments,
  centres,
  concernFlags,
  dailyRecords,
  homeVisits,
  memberships,
  reviews,
  tasks,
  users,
} from "@/server/db/schema";
import { assertCentre, assertManagedWorker, type Actor } from "@/server/auth/guard";
import { badRequest, conflict, forbidden, notFound } from "@/server/http/errors";
import { workerConcern } from "./worker";
import { isoDate } from "@/lib/api/ops";
import { addDays, ageInMonths, todayIST } from "@/lib/dates";
import { OPEN_TASK_STATUSES, VISIT_TASK_TYPES, isOpenTask } from "@/lib/domain/tasks";

type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

const taskStatuses = z.enum([...OPEN_TASK_STATUSES, "completed", "reviewed", "cancelled"]);
const category = z.enum(["child", "pregnant", "lactating"]);

function requireSupervisor(actor: Actor) {
  if (actor.role !== "supervisor" && actor.role !== "admin") throw forbidden("Only supervisors and admins can do this");
}

function scopeCentres(actor: Actor, centreId?: string | null): string[] {
  if (centreId) {
    assertCentre(actor, centreId);
    return [centreId];
  }
  return actor.centreIds;
}

// ---------------------------------------------------------------------------
// Dashboard (all values computed from stored records)
// ---------------------------------------------------------------------------

export async function dashboard(db: Db, actor: Actor, opts: { from?: string; to?: string; centreId?: string | null }) {
  requireSupervisor(actor);
  const today = todayIST();
  const to = opts.to === undefined ? today : isoDate.parse(opts.to);
  const from = isoDate.parse(opts.from ?? addDays(to, -13));
  if (from > to || from < addDays(to, -365)) throw badRequest("Choose a date range of up to 366 days");
  const cids = scopeCentres(actor, opts.centreId);
  if (!cids.length) return emptyDashboard(from, to);

  const [workerRows, [{ n: beneficiaryCount }], dailyInRange, visitsInRange, taskRows, [{ n: openConcerns }], [{ n: pendingVisitReviews }], [{ n: pendingDailyReviews }]] = await Promise.all([
    db
      .select({ id: users.id, name: users.name, active: users.active, centreId: memberships.centreId })
      .from(memberships)
      .innerJoin(users, eq(users.id, memberships.userId))
      .where(and(inArray(memberships.centreId, cids), eq(memberships.role, "worker"), eq(memberships.active, true), eq(users.role, "worker"))),
    db
      .select({ n: count() })
      .from(beneficiaries)
      .where(and(inArray(beneficiaries.centreId, cids), eq(beneficiaries.active, true))),
    db
      .select({ recordDate: dailyRecords.recordDate, centreId: dailyRecords.centreId, attendance: dailyRecords.attendance, hotMeals: dailyRecords.hotMeals })
      .from(dailyRecords)
      .where(and(inArray(dailyRecords.centreId, cids), gte(dailyRecords.recordDate, from), lte(dailyRecords.recordDate, to))),
    db
      .select({ visitDate: homeVisits.visitDate, workerId: homeVisits.workerId, centreId: homeVisits.centreId })
      .from(homeVisits)
      .where(and(inArray(homeVisits.centreId, cids), gte(homeVisits.visitDate, from), lte(homeVisits.visitDate, to))),
    db
      .select({ id: tasks.id, status: tasks.status, centreId: tasks.centreId, dueDate: tasks.dueDate, assigneeId: tasks.assigneeId, type: tasks.type, completedAt: tasks.completedAt })
      .from(tasks)
      .where(inArray(tasks.centreId, cids)),
    db
      .select({ n: count() })
      .from(concernFlags)
      .where(and(inArray(concernFlags.centreId, cids), eq(concernFlags.status, "open"), isNull(concernFlags.supersededAt))),
    db
      .select({ n: count() })
      .from(homeVisits)
      .where(and(inArray(homeVisits.centreId, cids), inArray(homeVisits.reviewStatus, ["pending", "changed_after_review"]))),
    db
      .select({ n: count() })
      .from(dailyRecords)
      .where(and(inArray(dailyRecords.centreId, cids), inArray(dailyRecords.reviewStatus, ["pending", "changed_after_review"]))),
  ]);
  const open = taskRows.filter((t) => isOpenTask(t.status));

  // Trends: one point per day in range.
  const days: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) days.push(d);
  const trend = days.map((d) => ({
    date: d,
    submissions: dailyInRange.filter((r) => r.recordDate === d).length,
    expected: cids.length,
    visits: visitsInRange.filter((v) => v.visitDate === d).length,
    attendance: dailyInRange.filter((r) => r.recordDate === d).reduce((s, r) => s + r.attendance, 0),
    hotMeals: dailyInRange.filter((r) => r.recordDate === d).reduce((s, r) => s + r.hotMeals, 0),
  }));

  const workload = workerRows.map((w) => {
    const mine = open.filter((t) => t.assigneeId === w.id && t.centreId === w.centreId);
    return {
      workerId: w.id,
      name: w.name,
      active: w.active,
      centreId: w.centreId,
      openTasks: mine.length,
      overdue: mine.filter((t) => t.dueDate < today).length,
      visitsInRange: visitsInRange.filter((v) => v.workerId === w.id && v.centreId === w.centreId).length,
      completedInRange: taskRows.filter(
        (t) => t.assigneeId === w.id && t.centreId === w.centreId && t.completedAt && todayIST(t.completedAt) >= from && todayIST(t.completedAt) <= to,
      ).length,
    };
  });

  return {
    range: { from, to },
    centres: cids.length,
    metrics: {
      activeWorkers: workerRows.filter((w) => w.active).length,
      beneficiaries: Number(beneficiaryCount),
      dailySubmissionsToday: dailyInRange.filter((r) => r.recordDate === today).length,
      dailySubmissionsInRange: dailyInRange.length,
      pendingVisits: open.filter((t) => t.type !== "daily_record").length,
      completedVisits: visitsInRange.length,
      overdueTasks: open.filter((t) => t.dueDate < today).length,
      openConcerns: Number(openConcerns),
      pendingReviews: Number(pendingVisitReviews) + Number(pendingDailyReviews),
    },
    trend,
    workload,
    syntheticData: true,
  };
}

function emptyDashboard(from: string, to: string) {
  return {
    range: { from, to },
    centres: 0,
    metrics: { activeWorkers: 0, beneficiaries: 0, dailySubmissionsToday: 0, dailySubmissionsInRange: 0, pendingVisits: 0, completedVisits: 0, overdueTasks: 0, openConcerns: 0, pendingReviews: 0 },
    trend: [],
    workload: [],
    syntheticData: true,
  };
}

// ---------------------------------------------------------------------------
// Lists
// ---------------------------------------------------------------------------

export async function listCentres(db: Db, actor: Actor) {
  requireSupervisor(actor);
  if (!actor.centreIds.length) return [];
  const today = todayIST();
  const cids = actor.centreIds;
  const [rows, workerCounts, benCounts, submitted, concernCounts] = await Promise.all([
    db.select().from(centres).where(inArray(centres.id, cids)).orderBy(asc(centres.code)),
    db
      .select({ centreId: memberships.centreId, n: count() })
      .from(memberships)
      .innerJoin(users, eq(users.id, memberships.userId))
      .where(and(inArray(memberships.centreId, cids), eq(memberships.role, "worker"), eq(memberships.active, true), eq(users.role, "worker")))
      .groupBy(memberships.centreId),
    db
      .select({ centreId: beneficiaries.centreId, n: count() })
      .from(beneficiaries)
      .where(and(inArray(beneficiaries.centreId, cids), eq(beneficiaries.active, true)))
      .groupBy(beneficiaries.centreId),
    db
      .selectDistinct({ centreId: dailyRecords.centreId })
      .from(dailyRecords)
      .where(and(inArray(dailyRecords.centreId, cids), eq(dailyRecords.recordDate, today))),
    db
      .select({ centreId: concernFlags.centreId, n: count() })
      .from(concernFlags)
      .where(and(inArray(concernFlags.centreId, cids), eq(concernFlags.status, "open"), isNull(concernFlags.supersededAt)))
      .groupBy(concernFlags.centreId),
  ]);
  const byCentre = (counts: { centreId: string; n: number }[]) => new Map(counts.map((r) => [r.centreId, Number(r.n)]));
  const workers = byCentre(workerCounts);
  const bens = byCentre(benCounts);
  const concerns = byCentre(concernCounts);
  const submittedToday = new Set(submitted.map((r) => r.centreId));
  return rows.map((c) => ({
    ...c,
    workers: workers.get(c.id) ?? 0,
    beneficiaries: bens.get(c.id) ?? 0,
    submittedToday: submittedToday.has(c.id),
    openConcerns: concerns.get(c.id) ?? 0,
  }));
}

export async function listWorkers(db: Db, actor: Actor, centreId?: string | null) {
  requireSupervisor(actor);
  const cids = scopeCentres(actor, centreId);
  if (!cids.length) return [];
  const today = todayIST();
  const rows = await db
    .select({ id: users.id, name: users.name, email: users.email, phone: users.phone, active: users.active, lang: users.preferredLang, centreId: memberships.centreId, membershipActive: memberships.active })
    .from(memberships)
    .innerJoin(users, eq(users.id, memberships.userId))
    .where(and(inArray(memberships.centreId, cids), eq(memberships.role, "worker"), eq(memberships.active, true), eq(users.role, "worker")))
    .orderBy(users.name);
  const ids = rows.map((r) => r.id);
  const taskRows = ids.length ? await db.select({ assigneeId: tasks.assigneeId, centreId: tasks.centreId, status: tasks.status, dueDate: tasks.dueDate }).from(tasks).where(and(inArray(tasks.assigneeId, ids), inArray(tasks.centreId, cids))) : [];
  const assignRows = ids.length
    ? await db.select({ workerId: beneficiaryAssignments.workerId, centreId: beneficiaries.centreId }).from(beneficiaryAssignments).innerJoin(beneficiaries, eq(beneficiaries.id, beneficiaryAssignments.beneficiaryId)).where(and(inArray(beneficiaryAssignments.workerId, ids), inArray(beneficiaries.centreId, cids), isNull(beneficiaryAssignments.endedAt)))
    : [];
  return rows.map((w) => {
    const mine = taskRows.filter((t) => t.assigneeId === w.id && t.centreId === w.centreId);
    const open = mine.filter((t) => isOpenTask(t.status));
    return {
      ...w,
      assignedBeneficiaries: assignRows.filter((a) => a.workerId === w.id && a.centreId === w.centreId).length,
      openTasks: open.length,
      overdue: open.filter((t) => t.dueDate < today).length,
      completed: mine.filter((t) => t.status === "completed" || t.status === "reviewed").length,
    };
  });
}

export async function setWorkerActive(db: Db, actor: Actor, workerId: string, active: boolean) {
  requireSupervisor(actor);
  await db.transaction(async (tx) => {
    const [worker] = await tx.select({ role: users.role }).from(users).where(eq(users.id, workerId)).for("no key update");
    if (worker?.role !== "worker") throw notFound("Worker");
    const centreId = await assertManagedWorker(tx, actor, workerId);
    await tx.update(users).set({ active }).where(eq(users.id, workerId));
    await tx.insert(auditLogs).values({ id: randomUUID(), actorId: actor.id, action: active ? "worker.activate" : "worker.deactivate", entityType: "user", entityId: workerId, centreId });
  });
  return { ok: true };
}

export async function listBeneficiaries(db: Db, actor: Actor, opts: { centreId?: string | null; q?: string; category?: string }) {
  requireSupervisor(actor);
  const cids = scopeCentres(actor, opts.centreId);
  if (!cids.length) return [];
  const today = todayIST();
  const filterCategory = opts.category === undefined ? undefined : category.parse(opts.category);
  const q = z.string().trim().max(80).optional().parse(opts.q);
  const rows = await db
    .select({
      id: beneficiaries.id,
      displayId: beneficiaries.displayId,
      name: beneficiaries.name,
      category: beneficiaries.category,
      centreId: beneficiaries.centreId,
      dateOfBirth: beneficiaries.dateOfBirth,
      expectedDeliveryDate: beneficiaries.expectedDeliveryDate,
      guardianName: beneficiaries.guardianName,
      workerId: beneficiaryAssignments.workerId,
      workerName: users.name,
    })
    .from(beneficiaries)
    .leftJoin(beneficiaryAssignments, and(eq(beneficiaryAssignments.beneficiaryId, beneficiaries.id), isNull(beneficiaryAssignments.endedAt)))
    .leftJoin(users, eq(users.id, beneficiaryAssignments.workerId))
    .where(
      and(
        inArray(beneficiaries.centreId, cids),
        eq(beneficiaries.active, true),
        filterCategory ? eq(beneficiaries.category, filterCategory) : undefined,
        q ? or(sql`${beneficiaries.name} ilike ${"%" + q + "%"}`, sql`${beneficiaries.displayId} ilike ${"%" + q + "%"}`) : undefined,
      ),
    )
    .orderBy(beneficiaries.name);
  const ids = rows.map((r) => r.id);
  const lastVisits = ids.length
    ? await db
        .select({ beneficiaryId: homeVisits.beneficiaryId, last: sql<string>`max(${homeVisits.visitDate})` })
        .from(homeVisits)
        .where(and(inArray(homeVisits.beneficiaryId, ids), inArray(homeVisits.centreId, cids)))
        .groupBy(homeVisits.beneficiaryId)
    : [];
  const openTasks = ids.length
    ? await db
        .select({ beneficiaryId: tasks.beneficiaryId, n: count() })
        .from(tasks)
        .where(and(inArray(tasks.beneficiaryId, ids), inArray(tasks.centreId, cids), inArray(tasks.status, OPEN_TASK_STATUSES)))
        .groupBy(tasks.beneficiaryId)
    : [];
  return rows.map((r) => ({
    ...r,
    ageMonths: r.dateOfBirth ? ageInMonths(r.dateOfBirth, today) : null,
    lastVisit: lastVisits.find((l) => l.beneficiaryId === r.id)?.last ?? null,
    openTasks: Number(openTasks.find((o) => o.beneficiaryId === r.id)?.n ?? 0),
  }));
}

export async function beneficiaryHistory(db: Db, actor: Actor, beneficiaryId: string) {
  const [b] = await db.select().from(beneficiaries).where(eq(beneficiaries.id, beneficiaryId)).limit(1);
  if (!b) throw notFound("Beneficiary");
  assertCentre(actor, b.centreId);
  if (actor.role === "worker") {
    const [a] = await db.select().from(beneficiaryAssignments).where(and(eq(beneficiaryAssignments.beneficiaryId, b.id), isNull(beneficiaryAssignments.endedAt))).limit(1);
    if (a?.workerId !== actor.id) throw notFound("Beneficiary");
  }
  const assignments = actor.role === "worker" ? [] : await db
    .select({ id: beneficiaryAssignments.id, workerName: users.name, workerId: beneficiaryAssignments.workerId, reason: beneficiaryAssignments.reason, startedAt: beneficiaryAssignments.startedAt, endedAt: beneficiaryAssignments.endedAt })
    .from(beneficiaryAssignments)
    .innerJoin(users, eq(users.id, beneficiaryAssignments.workerId))
    .where(eq(beneficiaryAssignments.beneficiaryId, b.id))
    .orderBy(desc(beneficiaryAssignments.startedAt));
  const visits = await db.select().from(homeVisits).where(and(eq(homeVisits.beneficiaryId, b.id), eq(homeVisits.centreId, b.centreId), actor.role === "worker" ? eq(homeVisits.workerId, actor.id) : undefined)).orderBy(desc(homeVisits.visitDate));
  const taskList = await db.select().from(tasks).where(and(eq(tasks.beneficiaryId, b.id), eq(tasks.centreId, b.centreId), actor.role === "worker" ? eq(tasks.assigneeId, actor.id) : undefined)).orderBy(desc(tasks.dueDate));
  const concerns = await db.select().from(concernFlags).where(and(eq(concernFlags.beneficiaryId, b.id), eq(concernFlags.centreId, b.centreId), isNull(concernFlags.supersededAt), actor.role === "worker" ? and(eq(concernFlags.recordType, "home_visit"), inArray(concernFlags.recordId, visits.map((v) => v.id))) : undefined)).orderBy(desc(concernFlags.createdAt));
  return { beneficiary: { ...b, ageMonths: b.dateOfBirth ? ageInMonths(b.dateOfBirth, todayIST()) : null }, assignments, visits, tasks: taskList, concerns: concerns.map((flag) => workerConcern(actor, flag)) };
}

// ---------------------------------------------------------------------------
// Assignments and tasks (transactional)
// ---------------------------------------------------------------------------

async function assertWorkerInCentre(db: Tx, workerId: string, centreId: string) {
  const [m] = await db
    .select({ id: memberships.id })
    .from(memberships)
    .innerJoin(users, eq(users.id, memberships.userId))
    .where(and(eq(memberships.userId, workerId), eq(memberships.centreId, centreId), eq(memberships.role, "worker"), eq(memberships.active, true), eq(users.active, true), eq(users.role, "worker")))
    .for("share");
  if (!m) throw forbidden("That worker is not an active worker at this beneficiary's centre");
}

export const assignSchema = z.object({
  beneficiaryId: z.string().min(1),
  workerId: z.string().min(1),
  reason: z.string().max(300).optional(),
});

async function lockBeneficiary(tx: Tx, actor: Actor, id: string) {
  const [b] = await tx.select().from(beneficiaries).where(eq(beneficiaries.id, id)).for("no key update");
  if (!b?.active) throw notFound("Beneficiary");
  assertCentre(actor, b.centreId);
  return b;
}

async function currentAssignment(tx: Tx, beneficiaryId: string) {
  const [assignment] = await tx.select().from(beneficiaryAssignments)
    .where(and(eq(beneficiaryAssignments.beneficiaryId, beneficiaryId), isNull(beneficiaryAssignments.endedAt)));
  return assignment;
}

async function moveAssignment(tx: Tx, actor: Actor, b: typeof beneficiaries.$inferSelect, workerId: string, current?: typeof beneficiaryAssignments.$inferSelect, reason?: string) {
  if (current?.workerId === workerId) return { assignmentId: current.id, unchanged: true };
  const startedAt = new Date();
  if (current) await tx.update(beneficiaryAssignments).set({ endedAt: startedAt }).where(eq(beneficiaryAssignments.id, current.id));
  const id = randomUUID();
  await tx.insert(beneficiaryAssignments).values({ id, beneficiaryId: b.id, workerId, assignedBy: actor.id, startedAt, reason: reason ?? (current ? "reassigned" : "initial assignment") });
  await tx.update(tasks).set({ assigneeId: workerId }).where(and(eq(tasks.beneficiaryId, b.id), eq(tasks.centreId, b.centreId), inArray(tasks.status, OPEN_TASK_STATUSES)));
  await tx.insert(auditLogs).values({ id: randomUUID(), actorId: actor.id, action: current ? "beneficiary.reassign" : "beneficiary.assign", entityType: "beneficiary", entityId: b.id, centreId: b.centreId, meta: { from: current?.workerId ?? null, to: workerId, reason: reason ?? null } });
  return { assignmentId: id, unchanged: false };
}

export async function assignBeneficiary(db: Db, actor: Actor, input: z.infer<typeof assignSchema>) {
  requireSupervisor(actor);
  return db.transaction(async (tx) => {
    const b = await lockBeneficiary(tx, actor, input.beneficiaryId);
    await assertWorkerInCentre(tx, input.workerId, b.centreId);
    const current = await currentAssignment(tx, b.id);
    return { ok: true, ...await moveAssignment(tx, actor, b, input.workerId, current, input.reason) };
  });
}

export const createTaskSchema = z.object({
  type: z.enum(["home_visit", "follow_up", "verification", "record_clarification", "daily_record"]),
  assigneeId: z.string().min(1),
  beneficiaryId: z.string().optional().nullable(),
  centreId: z.string().optional(),
  dueDate: isoDate,
  priority: z.enum(["routine", "soon", "urgent"]).default("routine"),
  instructions: z.string().max(500).optional().nullable(),
  /** Also (re)assign the beneficiary to this worker in the same transaction. */
  assignBeneficiary: z.boolean().optional(),
});

export async function createTask(db: Db, actor: Actor, input: z.infer<typeof createTaskSchema>) {
  requireSupervisor(actor);
  return db.transaction(async (tx) => {
    const b = input.beneficiaryId ? await lockBeneficiary(tx, actor, input.beneficiaryId) : undefined;
    if (!b && (VISIT_TASK_TYPES as readonly string[]).includes(input.type)) throw badRequest("This task type needs a beneficiary");
    if (b && input.type === "daily_record") throw badRequest("A daily record task covers a whole centre. Remove the beneficiary.");
    if (b && input.centreId && input.centreId !== b.centreId) throw badRequest("Centre does not match the beneficiary");
    const centreId = b?.centreId ?? input.centreId;
    if (!centreId) throw badRequest("Choose a centre");
    assertCentre(actor, centreId);
    await assertWorkerInCentre(tx, input.assigneeId, centreId);
    if (b) {
      const current = await currentAssignment(tx, b.id);
      if (current && current.workerId !== input.assigneeId && !input.assignBeneficiary) {
        throw conflict("This beneficiary is assigned to another worker. Reassign the beneficiary or choose that worker.", { assignedWorkerId: current.workerId });
      }
      await moveAssignment(tx, actor, b, input.assigneeId, current, current ? "reassigned with task" : "assigned with task");
    }
    const id = randomUUID();
    await tx.insert(tasks).values({
      id,
      centreId,
      type: input.type,
      priority: input.priority,
      assigneeId: input.assigneeId,
      createdBy: actor.id,
      beneficiaryId: input.beneficiaryId ?? null,
      dueDate: input.dueDate,
      instructions: input.instructions ?? null,
    });
    await tx.insert(auditLogs).values({ id: randomUUID(), actorId: actor.id, action: "task.create", entityType: "task", entityId: id, centreId, meta: { type: input.type, assigneeId: input.assigneeId } });
    return { ok: true, taskId: id };
  });
}

export const updateTaskSchema = z.object({ status: z.enum(["cancelled", "reopened", "reviewed"]) });

/** Which current statuses each supervisor action may move a task out of. */
const TASK_TRANSITIONS: Record<z.infer<typeof updateTaskSchema>["status"], readonly string[]> = {
  cancelled: OPEN_TASK_STATUSES,
  reviewed: ["completed"],
  reopened: ["completed", "reviewed", "cancelled"],
};

export async function updateTask(db: Db, actor: Actor, taskId: string, input: z.infer<typeof updateTaskSchema>) {
  requireSupervisor(actor);
  await db.transaction(async (tx) => {
    let [t] = await tx.select().from(tasks).where(eq(tasks.id, taskId));
    if (!t) throw notFound("Task");
    assertCentre(actor, t.centreId);
    if (t.beneficiaryId && input.status === "reopened") await lockBeneficiary(tx, actor, t.beneficiaryId);
    [t] = await tx.select().from(tasks).where(eq(tasks.id, taskId)).for("no key update");
    if (!t) throw notFound("Task");
    if (!TASK_TRANSITIONS[input.status].includes(t.status)) throw conflict(`This task is ${t.status.replace("_", " ")} and cannot be ${input.status}`, { currentStatus: t.status });
    const assignment = t.beneficiaryId && input.status === "reopened" ? await currentAssignment(tx, t.beneficiaryId) : undefined;
    if (input.status === "reopened") await assertWorkerInCentre(tx, assignment?.workerId ?? t.assigneeId, t.centreId);
    await tx.update(tasks).set({
      status: input.status,
      ...(input.status === "reopened" ? { assigneeId: assignment?.workerId ?? t.assigneeId, completedAt: null, completedRecordType: null, completedRecordId: null } : {}),
    }).where(eq(tasks.id, taskId));
    await tx.insert(auditLogs).values({ id: randomUUID(), actorId: actor.id, action: `task.${input.status}`, entityType: "task", entityId: taskId, centreId: t.centreId });
  });
  return { ok: true };
}

export async function listTasks(db: Db, actor: Actor, opts: { centreId?: string | null; status?: string }) {
  requireSupervisor(actor);
  const cids = scopeCentres(actor, opts.centreId);
  if (!cids.length) return [];
  return db
    .select({
      id: tasks.id,
      type: tasks.type,
      status: tasks.status,
      priority: tasks.priority,
      dueDate: tasks.dueDate,
      instructions: tasks.instructions,
      centreId: tasks.centreId,
      assigneeId: tasks.assigneeId,
      assigneeName: users.name,
      beneficiaryId: tasks.beneficiaryId,
      beneficiaryName: beneficiaries.name,
      beneficiaryDisplayId: beneficiaries.displayId,
      completedRecordId: tasks.completedRecordId,
      completedRecordType: tasks.completedRecordType,
      completedAt: tasks.completedAt,
    })
    .from(tasks)
    .innerJoin(users, eq(users.id, tasks.assigneeId))
    .leftJoin(beneficiaries, and(eq(beneficiaries.id, tasks.beneficiaryId), eq(beneficiaries.centreId, tasks.centreId)))
    .where(and(inArray(tasks.centreId, cids), opts.status === undefined ? undefined : eq(tasks.status, taskStatuses.parse(opts.status))))
    .orderBy(asc(tasks.dueDate))
    .limit(300);
}

// ---------------------------------------------------------------------------
// Review queue and review actions
// ---------------------------------------------------------------------------

export async function reviewQueue(db: Db, actor: Actor, opts: { centreId?: string | null }) {
  requireSupervisor(actor);
  const cids = scopeCentres(actor, opts.centreId);
  if (!cids.length) return { visits: [], daily: [] };
  const visits = await db
    .select({
      id: homeVisits.id,
      visitDate: homeVisits.visitDate,
      weightKg: homeVisits.weightKg,
      observations: homeVisits.observations,
      version: homeVisits.version,
      reviewStatus: homeVisits.reviewStatus,
      createdAt: homeVisits.createdAt,
      updatedAt: homeVisits.updatedAt,
      workerId: homeVisits.workerId,
      workerName: users.name,
      beneficiaryId: homeVisits.beneficiaryId,
      beneficiaryName: beneficiaries.name,
      beneficiaryDisplayId: beneficiaries.displayId,
      category: beneficiaries.category,
      centreId: homeVisits.centreId,
    })
    .from(homeVisits)
    .innerJoin(users, eq(users.id, homeVisits.workerId))
    .innerJoin(beneficiaries, and(eq(beneficiaries.id, homeVisits.beneficiaryId), eq(beneficiaries.centreId, homeVisits.centreId)))
    .where(and(inArray(homeVisits.centreId, cids), inArray(homeVisits.reviewStatus, ["pending", "changed_after_review", "clarification_requested"])))
    .orderBy(desc(homeVisits.updatedAt))
    .limit(100);
  const ids = visits.map((v) => v.id);
  const flags = ids.length
    ? await db.select().from(concernFlags).where(and(eq(concernFlags.recordType, "home_visit"), inArray(concernFlags.recordId, ids), isNull(concernFlags.supersededAt)))
    : [];
  const daily = await db
    .select({
      id: dailyRecords.id,
      recordDate: dailyRecords.recordDate,
      attendance: dailyRecords.attendance,
      hotMeals: dailyRecords.hotMeals,
      thrDistributed: dailyRecords.thrDistributed,
      version: dailyRecords.version,
      reviewStatus: dailyRecords.reviewStatus,
      updatedAt: dailyRecords.updatedAt,
      workerName: users.name,
      workerId: dailyRecords.workerId,
      centreId: dailyRecords.centreId,
    })
    .from(dailyRecords)
    .innerJoin(users, eq(users.id, dailyRecords.workerId))
    .where(and(inArray(dailyRecords.centreId, cids), inArray(dailyRecords.reviewStatus, ["pending", "changed_after_review", "clarification_requested"])))
    .orderBy(desc(dailyRecords.updatedAt))
    .limit(100);
  return {
    visits: visits
      .map((v) => ({ ...v, concerns: flags.filter((f) => f.recordId === v.id) }))
      .sort((a, b) => Number(b.concerns.some((c) => c.status === "open")) - Number(a.concerns.some((c) => c.status === "open"))),
    daily,
  };
}

export const reviewSchema = z.object({
  recordType: z.enum(["daily_record", "home_visit"]),
  recordId: z.string().min(1),
  /** The version the supervisor looked at. A review of an older version is rejected. */
  recordVersion: z.number().int().min(1),
  action: z.enum(["reviewed", "feedback", "clarification_requested", "follow_up_assigned", "closed"]),
  feedback: z.string().max(1000).optional().nullable(),
  concernIds: z.array(z.string()).max(20).optional(),
  followUp: z
    .object({
      dueDate: isoDate,
      priority: z.enum(["routine", "soon", "urgent"]).default("soon"),
      instructions: z.string().max(500).optional().nullable(),
    })
    .optional(),
});

export async function submitReview(db: Db, actor: Actor, input: z.infer<typeof reviewSchema>) {
  requireSupervisor(actor);
  const isVisit = input.recordType === "home_visit";
  const [rec] = isVisit
    ? await db.select({ id: homeVisits.id, centreId: homeVisits.centreId, workerId: homeVisits.workerId, version: homeVisits.version, beneficiaryId: homeVisits.beneficiaryId }).from(homeVisits).where(eq(homeVisits.id, input.recordId)).limit(1)
    : await db.select({ id: dailyRecords.id, centreId: dailyRecords.centreId, workerId: dailyRecords.workerId, version: dailyRecords.version, beneficiaryId: sql<string | null>`null` }).from(dailyRecords).where(eq(dailyRecords.id, input.recordId)).limit(1);
  if (!rec) throw notFound("Record");
  assertCentre(actor, rec.centreId);
  if (rec.version !== input.recordVersion) {
    throw conflict("The worker corrected this record after you opened it. Review the latest version.", { currentVersion: rec.version });
  }

  if (input.action === "follow_up_assigned" && !input.followUp) throw badRequest("Add the follow-up details");
  if ((input.action === "feedback" || input.action === "clarification_requested") && !input.feedback?.trim()) {
    throw badRequest("Write the feedback or the question for the worker");
  }

  return db.transaction(async (tx) => {
    if (rec.beneficiaryId) {
      await tx.select({ id: beneficiaries.id }).from(beneficiaries).where(eq(beneficiaries.id, rec.beneficiaryId)).for("no key update");
    }
    const reviewStatus = input.action === "clarification_requested" ? "clarification_requested" : "reviewed";
    const [updated] = isVisit
      ? await tx.update(homeVisits).set({ reviewStatus }).where(and(eq(homeVisits.id, rec.id), eq(homeVisits.version, input.recordVersion))).returning({ id: homeVisits.id })
      : await tx.update(dailyRecords).set({ reviewStatus }).where(and(eq(dailyRecords.id, rec.id), eq(dailyRecords.version, input.recordVersion))).returning({ id: dailyRecords.id });
    if (!updated) {
      const [latest] = isVisit
        ? await tx.select({ version: homeVisits.version }).from(homeVisits).where(eq(homeVisits.id, rec.id))
        : await tx.select({ version: dailyRecords.version }).from(dailyRecords).where(eq(dailyRecords.id, rec.id));
      throw conflict("The worker corrected this record after you opened it. Review the latest version.", { currentVersion: latest?.version });
    }
    const concernIds = [...new Set(input.concernIds)];
    if (concernIds.length) {
      const matched = await tx.update(concernFlags)
        .set({ status: input.action === "closed" ? "closed" : "reviewed" })
        .where(and(inArray(concernFlags.id, concernIds), eq(concernFlags.recordId, rec.id), eq(concernFlags.recordType, input.recordType),
          eq(concernFlags.centreId, rec.centreId), eq(concernFlags.recordVersion, input.recordVersion), isNull(concernFlags.supersededAt)))
        .returning({ id: concernFlags.id });
      if (matched.length !== concernIds.length) throw conflict("Some concerns changed. Reload this record before reviewing.");
    }
    let followUpTaskId: string | null = null;
    if (input.action === "follow_up_assigned" && input.followUp) {
      const current = rec.beneficiaryId ? await currentAssignment(tx, rec.beneficiaryId) : undefined;
      const assigneeId = current?.workerId ?? rec.workerId;
      await assertWorkerInCentre(tx, assigneeId, rec.centreId);
      followUpTaskId = randomUUID();
      await tx.insert(tasks).values({
        id: followUpTaskId,
        centreId: rec.centreId,
        type: isVisit ? "follow_up" : "record_clarification",
        priority: input.followUp.priority,
        assigneeId,
        createdBy: actor.id,
        beneficiaryId: rec.beneficiaryId ?? null,
        dueDate: input.followUp.dueDate,
        instructions: input.followUp.instructions ?? input.feedback ?? null,
      });
    }
    const reviewId = randomUUID();
    await tx.insert(reviews).values({
      id: reviewId,
      recordType: input.recordType,
      recordId: rec.id,
      recordVersion: input.recordVersion,
      concernId: concernIds[0] ?? null,
      supervisorId: actor.id,
      workerId: rec.workerId,
      action: input.action,
      feedback: input.feedback ?? null,
      followUpTaskId,
    });
    if (followUpTaskId) await tx.update(tasks).set({ parentReviewId: reviewId }).where(eq(tasks.id, followUpTaskId));

    // Mark only the task completed by this record type and centre.
    await tx.update(tasks).set({ status: "reviewed" }).where(and(eq(tasks.completedRecordId, rec.id),
      eq(tasks.completedRecordType, input.recordType), eq(tasks.centreId, rec.centreId), eq(tasks.status, "completed")));
    await tx.insert(auditLogs).values({ id: randomUUID(), actorId: actor.id, action: `review.${input.action}`, entityType: input.recordType, entityId: rec.id, centreId: rec.centreId, meta: { version: input.recordVersion, followUpTaskId } });
    return { ok: true, reviewId, followUpTaskId };
  });
}
