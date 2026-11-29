/**
 * Validator: finds problems and names the question to ask. It never changes a value —
 * every fix comes from the worker.
 */
import {
  DAILY_NUMERIC, DAILY_REQUIRED, PERSON_REQUIRED, VISIT_REQUIRED,
  type Ambiguity, type AnyField, type BeneficiaryType, type DailyFields, type PersonFields, type VisitFields,
} from '../types';

export type Issue =
  | { code: 'ambiguous'; field: AnyField; options: [number, number] }
  | { code: 'hot_gt_att'; hot: number; att: number }
  | { code: 'implausible'; field: AnyField; value: number }
  | { code: 'missing'; field: AnyField };

export const MAX_ATTENDANCE = 100;

/** Plausible weight range in kg by beneficiary type. */
export const WEIGHT_RANGE: Record<BeneficiaryType | 'unknown', [number, number]> = {
  child: [0.5, 35],
  pregnant: [30, 150],
  lactating: [30, 150],
  unknown: [0.5, 150],
};

export function validateDaily(f: DailyFields, ambiguities: Ambiguity[] = []): Issue[] {
  const issues: Issue[] = ambiguities.map((a) => ({ code: 'ambiguous', field: a.field, options: a.options }));
  if (f.attendance !== null && f.hotMeals !== null && f.hotMeals > f.attendance) {
    issues.push({ code: 'hot_gt_att', hot: f.hotMeals, att: f.attendance });
  }
  for (const k of DAILY_NUMERIC) {
    const v = f[k];
    if (v !== null && (!Number.isInteger(v) || v < 0 || v > MAX_ATTENDANCE)) issues.push({ code: 'implausible', field: k, value: v });
  }
  for (const k of DAILY_REQUIRED) if (f[k] === null) issues.push({ code: 'missing', field: k });
  return issues;
}

/** Registering a person needs a name and a type; nothing else is asked. */
export function validatePerson(f: PersonFields): Issue[] {
  return PERSON_REQUIRED.filter((k) => f[k] === null).map((field) => ({ code: 'missing' as const, field }));
}

export function validateVisit(f: VisitFields, ambiguities: Ambiguity[] = []): Issue[] {
  const issues: Issue[] = ambiguities.map((a) => ({ code: 'ambiguous', field: a.field, options: a.options }));
  if (f.weightKg !== null) {
    const [lo, hi] = WEIGHT_RANGE[f.beneficiaryType ?? 'unknown'];
    if (f.weightKg < lo || f.weightKg > hi) issues.push({ code: 'implausible', field: 'weightKg', value: f.weightKg });
  }
  for (const k of VISIT_REQUIRED) if (f[k] === null) issues.push({ code: 'missing', field: k });
  return issues;
}
