import type { DomainLimits } from "@/lib/domain/types";

/**
 * Configurable demo/domain constraints. These are NOT official ICDS/government rules;
 * they exist to catch likely mis-hearings and data-entry slips for human confirmation.
 */
export function serverLimits(): DomainLimits {
  const n = (k: string, d: number) => {
    const v = Number(process.env[k]);
    return Number.isFinite(v) && v > 0 ? v : d;
  };
  return {
    maxAttendance: n("LIMIT_MAX_ATTENDANCE", 80),
    maxThr: n("LIMIT_MAX_THR", 300),
    childWeightKg: [n("LIMIT_CHILD_MIN_KG", 1.5), n("LIMIT_CHILD_MAX_KG", 30)],
    adultWeightKg: [n("LIMIT_ADULT_MIN_KG", 30), n("LIMIT_ADULT_MAX_KG", 130)],
    weightDropConcernKg: n("LIMIT_WEIGHT_DROP_KG", 0.3),
  };
}
