/**
 * Non-diagnostic operational flags for human (supervisor) review.
 * They only point at what the worker recorded — they never name a condition,
 * diagnose, or advise treatment. Mirrors server/services/concerns.ts so the
 * client can show the same flags offline and recompute them after corrections.
 */
import type { BeneficiaryCategory, DomainLimits, Observation, ObservationCode } from "./types";

export interface VisitForConcerns {
  id?: string;
  beneficiaryId: string;
  visitDate: string;
  weightKg?: number | null;
  observations?: Observation[] | { code: ObservationCode; negated: boolean }[];
  category?: BeneficiaryCategory;
}

export type ConcernKind = "worker_reported" | "weight_decrease" | "inconsistent_record";

export interface ConcernFlag {
  kind: ConcernKind;
  beneficiaryId: string;
  visitId?: string;
  detail: Record<string, unknown>;
}

export function deriveConcerns(input: {
  visit: VisitForConcerns;
  previousVisits: VisitForConcerns[];
  limits: DomainLimits;
}): ConcernFlag[] {
  const { visit, previousVisits, limits } = input;
  const flags: ConcernFlag[] = [];
  const obs = visit.observations ?? [];

  const reported = [...new Set(obs.filter((o) => !o.negated).map((o) => o.code))];
  if (reported.length) {
    flags.push({ kind: "worker_reported", beneficiaryId: visit.beneficiaryId, visitId: visit.id, detail: { observations: reported } });
  }

  // Same observation both reported and denied in one record
  const contradictory = reported.filter((c) => obs.some((o) => o.code === c && o.negated));
  if (contradictory.length) {
    flags.push({ kind: "inconsistent_record", beneficiaryId: visit.beneficiaryId, visitId: visit.id, detail: { reason: "observation_contradiction", observations: contradictory } });
  }

  if (visit.weightKg != null && Number.isFinite(Number(visit.weightKg))) {
    const w = Number(visit.weightKg);
    // Compare ONLY with the most recent earlier visit of the SAME beneficiary id (never by name).
    const prev = previousVisits
      .filter((p) => p.beneficiaryId === visit.beneficiaryId && p.id !== visit.id && p.visitDate < visit.visitDate && p.weightKg != null)
      .sort((a, b) => (a.visitDate < b.visitDate ? 1 : -1))[0];
    if (prev) {
      const drop = Number(prev.weightKg) - w;
      if (drop >= limits.weightDropConcernKg) {
        flags.push({
          kind: "weight_decrease",
          beneficiaryId: visit.beneficiaryId,
          visitId: visit.id,
          detail: { previousKg: Number(prev.weightKg), currentKg: w, previousDate: prev.visitDate, previousVisitId: prev.id, dropKg: Math.round(drop * 100) / 100 },
        });
      }
    }
    if (visit.category) {
      const [min, max] = visit.category === "child" ? limits.childWeightKg : limits.adultWeightKg;
      if (w < min || w > max) {
        flags.push({ kind: "inconsistent_record", beneficiaryId: visit.beneficiaryId, visitId: visit.id, detail: { reason: "weight_outside_configured_range", weightKg: w, min, max } });
      }
    }
  }
  return flags;
}
