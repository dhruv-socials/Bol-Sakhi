import { and, desc, eq, gte, inArray, isNull, or } from "drizzle-orm";
import type { Db } from "@/server/db/client";
import {
  beneficiaries,
  beneficiaryAssignments,
  centres,
  concernFlags,
  dailyRecords,
  homeVisits,
  memberships,
  recordVersions,
  reviews,
  tasks,
  userPreferences,
  users,
} from "@/server/db/schema";
import type { Actor } from "@/server/auth/guard";
import { forbidden, notFound } from "@/server/http/errors";
import { todayIST, addDays, ageInMonths } from "@/lib/dates";

export async function workerBootstrap(db: Db, actor: Actor) {
  if (actor.role !== "worker") throw forbidden("Worker view only");
  const today = todayIST();
  const centreId = actor.centreIds[0];
  const ids = db.select({ id: beneficiaryAssignments.beneficiaryId }).from(beneficiaryAssignments)
    .where(and(eq(beneficiaryAssignments.workerId, actor.id), isNull(beneficiaryAssignments.endedAt)));
  const allowedDaily = db.select({ id: dailyRecords.id }).from(dailyRecords).where(inArray(dailyRecords.centreId, actor.centreIds));
  const allowedVisits = db.select({ id: homeVisits.id }).from(homeVisits).where(inArray(homeVisits.centreId, actor.centreIds));
  const noCentre = actor.centreIds.length === 0;

  // Independent reads run together: on a remote database each one is a full round trip.
  const [centreRows, profileRows, supervisorRows, assigned, visits, myTasks, daily, feedback, prefsRows] = await Promise.all([
    centreId ? db.select().from(centres).where(eq(centres.id, centreId)).limit(1) : Promise.resolve([]),
    db.select({ phone: users.phone }).from(users).where(eq(users.id, actor.id)).limit(1),
    noCentre ? Promise.resolve([]) : db
      .selectDistinct({ id: users.id, name: users.name })
      .from(memberships)
      .innerJoin(users, eq(users.id, memberships.userId))
      .where(and(inArray(memberships.centreId, actor.centreIds), eq(memberships.role, "supervisor"), eq(memberships.active, true), eq(users.active, true)))
      .orderBy(users.name),
    noCentre ? Promise.resolve([]) : db
      .select({
        id: beneficiaries.id,
        displayId: beneficiaries.displayId,
        name: beneficiaries.name,
        aliases: beneficiaries.aliases,
        category: beneficiaries.category,
        dateOfBirth: beneficiaries.dateOfBirth,
        expectedDeliveryDate: beneficiaries.expectedDeliveryDate,
        guardianName: beneficiaries.guardianName,
        sex: beneficiaries.sex,
        assignedAt: beneficiaryAssignments.startedAt,
      })
      .from(beneficiaryAssignments)
      .innerJoin(beneficiaries, eq(beneficiaries.id, beneficiaryAssignments.beneficiaryId))
      .where(and(eq(beneficiaryAssignments.workerId, actor.id), isNull(beneficiaryAssignments.endedAt), eq(beneficiaries.active, true), inArray(beneficiaries.centreId, actor.centreIds)))
      .orderBy(beneficiaries.name),
    noCentre ? Promise.resolve([]) : db
      .select({
        id: homeVisits.id,
        beneficiaryId: homeVisits.beneficiaryId,
        visitDate: homeVisits.visitDate,
        weightKg: homeVisits.weightKg,
        observations: homeVisits.observations,
        notes: homeVisits.notes,
        version: homeVisits.version,
        reviewStatus: homeVisits.reviewStatus,
        workerId: homeVisits.workerId,
        createdAt: homeVisits.createdAt,
      })
      .from(homeVisits)
      .where(and(inArray(homeVisits.beneficiaryId, ids), inArray(homeVisits.centreId, actor.centreIds), eq(homeVisits.workerId, actor.id)))
      .orderBy(desc(homeVisits.visitDate), desc(homeVisits.createdAt))
      .limit(300),
    noCentre ? Promise.resolve([]) : db
      .select({
        id: tasks.id,
        type: tasks.type,
        status: tasks.status,
        priority: tasks.priority,
        dueDate: tasks.dueDate,
        instructions: tasks.instructions,
        beneficiaryId: tasks.beneficiaryId,
        completedAt: tasks.completedAt,
        completedRecordId: tasks.completedRecordId,
        createdAt: tasks.createdAt,
        createdByName: users.name,
      })
      .from(tasks)
      .innerJoin(users, eq(users.id, tasks.createdBy))
      .where(
        and(
          eq(tasks.assigneeId, actor.id),
          inArray(tasks.centreId, actor.centreIds),
          or(
            inArray(tasks.status, ["assigned", "in_progress", "reopened"]),
            gte(tasks.updatedAt, new Date(Date.now() - 14 * 86400_000)),
          ),
        ),
      )
      .orderBy(tasks.dueDate),
    // Evidence transcripts stay on the server: the record page fetches them when opened.
    centreId ? db
      .select({
        id: dailyRecords.id,
        centreId: dailyRecords.centreId,
        workerId: dailyRecords.workerId,
        recordDate: dailyRecords.recordDate,
        attendance: dailyRecords.attendance,
        hotMeals: dailyRecords.hotMeals,
        thrDistributed: dailyRecords.thrDistributed,
        version: dailyRecords.version,
        reviewStatus: dailyRecords.reviewStatus,
        createdAt: dailyRecords.createdAt,
        updatedAt: dailyRecords.updatedAt,
      })
      .from(dailyRecords)
      .where(and(eq(dailyRecords.centreId, centreId), eq(dailyRecords.workerId, actor.id)))
      .orderBy(desc(dailyRecords.recordDate))
      .limit(30) : Promise.resolve([]),
    noCentre ? Promise.resolve([]) : db
      .select({
        id: reviews.id,
        recordType: reviews.recordType,
        recordId: reviews.recordId,
        recordVersion: reviews.recordVersion,
        action: reviews.action,
        feedback: reviews.feedback,
        followUpTaskId: reviews.followUpTaskId,
        seenByWorkerAt: reviews.seenByWorkerAt,
        createdAt: reviews.createdAt,
        supervisorName: users.name,
      })
      .from(reviews)
      .innerJoin(users, eq(users.id, reviews.supervisorId))
      .where(and(eq(reviews.workerId, actor.id), or(
        and(eq(reviews.recordType, "daily_record"), inArray(reviews.recordId, allowedDaily)),
        and(eq(reviews.recordType, "home_visit"), inArray(reviews.recordId, allowedVisits)),
      )))
      .orderBy(desc(reviews.createdAt))
      .limit(30),
    db.select().from(userPreferences).where(eq(userPreferences.userId, actor.id)).limit(1),
  ]);
  const centre = centreRows[0];
  const prefs = prefsRows[0];

  // Today's record is the centre's (any worker), so check it without a second query when it is ours.
  const todaysRecord = daily.find((d) => d.recordDate === today)
    ?? (centreId ? (await db.select({ id: dailyRecords.id }).from(dailyRecords)
      .where(and(eq(dailyRecords.centreId, centreId), eq(dailyRecords.recordDate, today))).limit(1))[0] : undefined);

  const lastVisitBy = new Map<string, (typeof visits)[number]>();
  for (const v of visits) if (!lastVisitBy.has(v.beneficiaryId)) lastVisitBy.set(v.beneficiaryId, v);

  const openTasks = myTasks.filter((t) => ["assigned", "in_progress", "reopened"].includes(t.status));
  const summary = {
    today,
    /** Open home visits due today or earlier (follow-ups and clarifications are counted separately). */
    visitsDue: openTasks.filter((t) => t.type === "home_visit" && t.dueDate <= today).length,
    followUps: openTasks.filter((t) => t.type === "follow_up").length,
    overdue: openTasks.filter((t) => t.dueDate < today).length,
    upcoming: openTasks.filter((t) => t.dueDate > today && t.dueDate <= addDays(today, 7)).length,
    dailyRecordDone: !!todaysRecord,
    /** Today's centre record, whichever worker of the centre saved it (one per centre per day). */
    todayRecordId: todaysRecord?.id ?? null,
    unseenFeedback: feedback.filter((f) => !f.seenByWorkerAt).length,
  };

  return {
    me: {
      id: actor.id,
      name: actor.name,
      role: actor.role,
      lang: actor.lang,
      email: actor.email ?? null,
      phone: profileRows[0]?.phone ?? null,
      supervisors: supervisorRows.map((s) => ({ name: s.name })),
    },
    centre: centre ? { id: centre.id, code: centre.code, name: centre.name, village: centre.village } : null,
    summary,
    beneficiaries: assigned.map((b) => ({
      ...b,
      ageMonths: b.dateOfBirth ? ageInMonths(b.dateOfBirth, today) : undefined,
      lastVisit: lastVisitBy.get(b.id)
        ? { date: lastVisitBy.get(b.id)!.visitDate, weightKg: lastVisitBy.get(b.id)!.weightKg }
        : null,
    })),
    tasks: myTasks,
    /** Every visit this worker recorded (up to 300), newest first. Sent once. */
    visits,
    dailyRecords: daily,
    feedback,
    prefs: prefs ?? null,
    generatedAt: new Date().toISOString(),
  };
}

export type WorkerBootstrap = Awaited<ReturnType<typeof workerBootstrap>>;

/** Version history + reviews + concerns for a single record the actor may see. */
export async function recordDetail(db: Db, actor: Actor, recordType: "daily_record" | "home_visit", recordId: string) {
  let base: { centreId: string; workerId: string } | undefined;
  let record: unknown;
  let beneficiary: unknown = null;
  let previousVisits: unknown[] = [];
  if (recordType === "daily_record") {
    const [r] = await db.select().from(dailyRecords).where(eq(dailyRecords.id, recordId)).limit(1);
    base = r;
    record = r;
  } else {
    const [v] = await db.select().from(homeVisits).where(eq(homeVisits.id, recordId)).limit(1);
    base = v;
    record = v;
    if (v && actor.centreIds.includes(v.centreId) && (actor.role !== "worker" || v.workerId === actor.id)) {
      const [b] = await db.select().from(beneficiaries).where(and(eq(beneficiaries.id, v.beneficiaryId), eq(beneficiaries.centreId, v.centreId))).limit(1);
      beneficiary = b ?? null;
      previousVisits = await db
        .select({ id: homeVisits.id, visitDate: homeVisits.visitDate, weightKg: homeVisits.weightKg, observations: homeVisits.observations })
        .from(homeVisits)
        .where(and(eq(homeVisits.beneficiaryId, v.beneficiaryId), eq(homeVisits.centreId, v.centreId), actor.role === "worker" ? eq(homeVisits.workerId, actor.id) : undefined))
        .orderBy(desc(homeVisits.visitDate))
        .limit(10);
    }
  }
  if (!base || !actor.centreIds.includes(base.centreId)) throw notFound("Record");
  if (actor.role === "worker" && base.workerId !== actor.id) throw notFound("Record");

  const versions = await db
    .select({
      version: recordVersions.version,
      data: recordVersions.data,
      reason: recordVersions.reason,
      createdAt: recordVersions.createdAt,
      changedByName: users.name,
    })
    .from(recordVersions)
    .innerJoin(users, eq(users.id, recordVersions.changedBy))
    .where(and(eq(recordVersions.recordType, recordType), eq(recordVersions.recordId, recordId)))
    .orderBy(desc(recordVersions.version));

  const recordReviews = await db
    .select({
      id: reviews.id,
      action: reviews.action,
      feedback: reviews.feedback,
      recordVersion: reviews.recordVersion,
      followUpTaskId: reviews.followUpTaskId,
      createdAt: reviews.createdAt,
      supervisorName: users.name,
    })
    .from(reviews)
    .innerJoin(users, eq(users.id, reviews.supervisorId))
    .where(and(eq(reviews.recordType, recordType), eq(reviews.recordId, recordId)))
    .orderBy(desc(reviews.createdAt));

  const concerns = await db
    .select()
    .from(concernFlags)
    .where(and(eq(concernFlags.recordType, recordType), eq(concernFlags.recordId, recordId), eq(concernFlags.centreId, base.centreId)))
    .orderBy(desc(concernFlags.createdAt));

  const [worker] = await db.select({ id: users.id, name: users.name }).from(users).where(eq(users.id, base.workerId)).limit(1);

  return { recordType, record, beneficiary, previousVisits, versions, reviews: recordReviews, concerns: concerns.map((flag) => workerConcern(actor, flag)), worker };
}

/** Weight comparisons can reference a prior visit another worker recorded. */
export function workerConcern(actor: Actor, flag: typeof concernFlags.$inferSelect) {
  return actor.role === "worker" && flag.kind === "weight_decrease"
    ? { ...flag, detail: { currentKg: flag.detail.currentKg } }
    : flag;
}
