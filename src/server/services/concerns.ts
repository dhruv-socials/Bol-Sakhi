import { and, asc, desc, eq, gt, isNotNull, isNull, lt } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import type { Db } from "@/server/db/client";
import { concernFlags, homeVisits } from "@/server/db/schema";
import { serverLimits } from "./limits";

type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

/**
 * Non-diagnostic operational flags for human review. They never name a condition
 * or suggest treatment; they only point at what the worker recorded.
 *
 * Recalculation supersedes the visit's previous active flags and derives fresh ones
 * from the CURRENT version of the record, so corrections never leave stale conclusions.
 */
export async function recomputeConcernsForVisit(tx: Tx, visitId: string, weightOnly = false) {
  const [visit] = await tx.select().from(homeVisits).where(eq(homeVisits.id, visitId)).limit(1);
  if (!visit) return [];

  const flags: (typeof concernFlags.$inferInsert)[] = [];
  const reported = (visit.observations ?? []).filter((o) => !o.negated).map((o) => o.code);
  if (!weightOnly && reported.length) {
    flags.push({
      id: randomUUID(),
      centreId: visit.centreId,
      beneficiaryId: visit.beneficiaryId,
      recordType: "home_visit",
      recordId: visit.id,
      recordVersion: visit.version,
      kind: "worker_reported",
      detail: { observations: reported },
    });
  }

  if (visit.weightKg != null) {
    // Compare only with the SAME beneficiary id (never by name).
    const [prev] = await tx
      .select({ id: homeVisits.id, weightKg: homeVisits.weightKg, visitDate: homeVisits.visitDate })
      .from(homeVisits)
      .where(
        and(
          eq(homeVisits.beneficiaryId, visit.beneficiaryId),
          eq(homeVisits.centreId, visit.centreId),
          isNotNull(homeVisits.weightKg),
          lt(homeVisits.visitDate, visit.visitDate),
        ),
      )
      .orderBy(desc(homeVisits.visitDate), desc(homeVisits.createdAt), desc(homeVisits.id))
      .limit(1);
    const drop = prev?.weightKg != null ? Math.round((prev.weightKg - visit.weightKg) * 100) / 100 : 0;
    if (prev && drop >= serverLimits().weightDropConcernKg) {
      flags.push({
        id: randomUUID(),
        centreId: visit.centreId,
        beneficiaryId: visit.beneficiaryId,
        recordType: "home_visit",
        recordId: visit.id,
        recordVersion: visit.version,
        kind: "weight_decrease",
        detail: {
          previousKg: Number(prev.weightKg),
          currentKg: Number(visit.weightKg),
          previousDate: prev.visitDate,
          previousVisitId: prev.id,
          dropKg: drop,
        },
      });
    }
  }

  const active = and(eq(concernFlags.recordType, "home_visit"), eq(concernFlags.recordId, visitId), isNull(concernFlags.supersededAt), weightOnly ? eq(concernFlags.kind, "weight_decrease") : undefined);
  if (weightOnly) {
    const [existing, extra] = await tx.select().from(concernFlags).where(active).limit(2);
    const next = flags[0];
    if (existing && !extra && next && existing.recordVersion === next.recordVersion &&
        Object.entries(next.detail).every(([key, value]) => existing.detail[key] === value)) return [];
  }
  await tx.update(concernFlags).set({ supersededAt: new Date() }).where(active);
  if (flags.length) await tx.insert(concernFlags).values(flags);
  return flags;
}

/** Only the nearest later date with measurements can depend on the changed date. */
export async function recomputeNextWeightConcerns(tx: Tx, beneficiaryId: string, centreId: string, date: string) {
  const measured = and(eq(homeVisits.beneficiaryId, beneficiaryId), eq(homeVisits.centreId, centreId), isNotNull(homeVisits.weightKg));
  const [next] = await tx.select({ date: homeVisits.visitDate }).from(homeVisits)
    .where(and(measured, gt(homeVisits.visitDate, date))).orderBy(asc(homeVisits.visitDate)).limit(1);
  if (!next) return;
  const visits = await tx.select({ id: homeVisits.id }).from(homeVisits).where(and(measured, eq(homeVisits.visitDate, next.date)));
  for (const visit of visits) await recomputeConcernsForVisit(tx, visit.id, true);
}
