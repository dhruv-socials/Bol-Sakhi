/**
 * Validation of draft fields. Limits are configurable demo/domain constraints —
 * NOT official government rules. Issues are returned in priority order: the flow
 * asks about the FIRST error only (one targeted question at a time).
 */
import type { BeneficiaryCategory, DomainLimits, DraftKind, ExtractedField, FieldKey, ValidationIssue } from "./types";
import { isValidISODate } from "./extract";

export const DEFAULT_LIMITS: DomainLimits = {
  maxAttendance: 60,
  maxThr: 200,
  childWeightKg: [1.5, 30],
  adultWeightKg: [30, 120],
  weightDropConcernKg: 0.3,
};

/** Required fields per draft kind, in the order they are asked. */
export const REQUIRED_FIELDS: Record<DraftKind, FieldKey[]> = {
  daily_record: ["date", "attendance", "hotMeals", "thrDistributed"],
  home_visit: ["beneficiaryName", "visitDate"],
  register_beneficiary: ["name", "category", "sex", "ageMonths", "guardianName"],
};

export interface ValidateOptions {
  limits: DomainLimits;
  today: string;
  /** ISO dates of daily records that already exist for this centre (duplicate check). */
  existing?: string[];
  /** Category of the resolved beneficiary (home visits) — selects the weight range. */
  beneficiaryCategory?: BeneficiaryCategory;
  /** True when the spoken name matched several beneficiaries and none was chosen yet. */
  ambiguousBeneficiary?: boolean;
}

type FieldValues = Partial<Record<FieldKey | string, unknown>>;

function isExtracted(v: unknown): v is ExtractedField<unknown> {
  return !!v && typeof v === "object" && "value" in (v as object) && "evidence" in (v as object);
}

/** Unwrap a record of ExtractedField (draft.fields) into plain values. */
export function plainValues(fields: Record<string, unknown>): FieldValues {
  const out: FieldValues = {};
  for (const [k, v] of Object.entries(fields)) out[k] = isExtracted(v) ? v.value : v;
  return out;
}

const present = (v: unknown) => v !== undefined && v !== null && v !== "";

function checkCount(issues: ValidationIssue[], field: FieldKey, v: unknown) {
  if (!present(v)) return false;
  const n = Number(v);
  if (!Number.isFinite(n)) {
    issues.push({ code: "implausible", field, severity: "error", params: { value: String(v) } });
    return false;
  }
  if (n < 0) {
    issues.push({ code: "negative", field, severity: "error", params: { value: n } });
    return false;
  }
  if (!Number.isInteger(n)) {
    issues.push({ code: "not_whole_number", field, severity: "error", params: { value: n } });
    return false;
  }
  return true;
}

function checkDate(issues: ValidationIssue[], field: FieldKey, v: unknown, today: string) {
  if (!present(v)) return;
  const s = String(v);
  if (!isValidISODate(s)) issues.push({ code: "invalid_date", field, severity: "error", params: { value: s } });
  else if (s > today) issues.push({ code: "future_date", field, severity: "error", params: { value: s, today } });
}

export function validate(kind: DraftKind, fieldsIn: Record<string, unknown>, opts: ValidateOptions): ValidationIssue[] {
  const f = plainValues(fieldsIn);
  const { limits, today } = opts;
  const issues: ValidationIssue[] = [];

  if (kind === "daily_record") {
    checkDate(issues, "date", f.date, today);
    if (present(f.date) && opts.existing?.includes(String(f.date))) {
      issues.push({ code: "duplicate_record", field: "date", severity: "error", params: { date: String(f.date) } });
    }
    const aOk = checkCount(issues, "attendance", f.attendance);
    const mOk = checkCount(issues, "hotMeals", f.hotMeals);
    const tOk = checkCount(issues, "thrDistributed", f.thrDistributed);
    if (aOk && Number(f.attendance) > limits.maxAttendance) {
      issues.push({ code: "implausible", field: "attendance", severity: "error", params: { value: Number(f.attendance), max: limits.maxAttendance } });
    }
    if (aOk && mOk && Number(f.hotMeals) > Number(f.attendance)) {
      issues.push({
        code: "meals_exceed_attendance",
        field: "hotMeals",
        severity: "error",
        params: { attendance: Number(f.attendance), hotMeals: Number(f.hotMeals) },
      });
    } else if (mOk && Number(f.hotMeals) > limits.maxAttendance) {
      issues.push({ code: "implausible", field: "hotMeals", severity: "error", params: { value: Number(f.hotMeals), max: limits.maxAttendance } });
    }
    if (tOk && Number(f.thrDistributed) > limits.maxThr) {
      issues.push({ code: "thr_exceeds_limit", field: "thrDistributed", severity: "error", params: { value: Number(f.thrDistributed), max: limits.maxThr } });
    }
  }

  if (kind === "home_visit") {
    if (opts.ambiguousBeneficiary) {
      issues.push({ code: "ambiguous_beneficiary", field: "beneficiaryId", severity: "error", params: { name: String(f.beneficiaryName ?? "") } });
    } else if (present(f.beneficiaryName) && !present(f.beneficiaryId)) {
      issues.push({ code: "unknown_beneficiary", field: "beneficiaryName", severity: "error", params: { name: String(f.beneficiaryName) } });
    }
    checkDate(issues, "visitDate", f.visitDate, today);
    if (present(f.weightKg)) {
      const w = Number(f.weightKg);
      if (!Number.isFinite(w) || w <= 0) {
        issues.push({ code: "weight_out_of_range", field: "weightKg", severity: "error", params: { value: String(f.weightKg) } });
      } else {
        const range = opts.beneficiaryCategory && opts.beneficiaryCategory !== "child" ? limits.adultWeightKg : limits.childWeightKg;
        if (opts.beneficiaryCategory && (w < range[0] || w > range[1])) {
          issues.push({ code: "weight_out_of_range", field: "weightKg", severity: "error", params: { value: w, min: range[0], max: range[1] } });
        } else if (!opts.beneficiaryCategory && (w < limits.childWeightKg[0] || w > limits.adultWeightKg[1])) {
          issues.push({ code: "weight_out_of_range", field: "weightKg", severity: "error", params: { value: w, min: limits.childWeightKg[0], max: limits.adultWeightKg[1] } });
        }
      }
    }
  }

  if (kind === "register_beneficiary") {
    if (present(f.ageMonths)) {
      if (checkCount(issues, "ageMonths", f.ageMonths) && f.category === "child" && Number(f.ageMonths) > 72) {
        issues.push({ code: "category_mismatch", field: "ageMonths", severity: "error", params: { value: Number(f.ageMonths), category: "child" } });
      }
    }
    if (present(f.ageMonths) && f.category && f.category !== "child") {
      const years = Number(f.ageMonths) / 12;
      if (Number.isFinite(years) && (years < 14 || years > 55)) {
        issues.push({ code: "implausible", field: "ageMonths", severity: "error", params: { value: Math.round(years), min: 14, max: 55 } });
      }
    }
    if (present(f.expectedDeliveryDate)) {
      const s = String(f.expectedDeliveryDate);
      if (!isValidISODate(s)) issues.push({ code: "invalid_date", field: "expectedDeliveryDate", severity: "error", params: { value: s } });
      if (f.category && f.category !== "pregnant") {
        issues.push({ code: "category_mismatch", field: "expectedDeliveryDate", severity: "warning", params: { category: String(f.category) } });
      }
    }
  }

  // Missing required fields (asked after value problems in already-given fields)
  for (const req of REQUIRED_FIELDS[kind]) {
    if (kind === "home_visit" && req === "beneficiaryName" && (present(f.beneficiaryId) || present(f.beneficiaryName))) continue;
    // Sex is asked for children only; women are recorded as female.
    if (kind === "register_beneficiary" && req === "sex" && f.category !== "child") continue;
    if (!present(f[req])) issues.push({ code: "missing_required", field: req, severity: "error" });
  }

  return sortIssues(issues);
}

const PRIORITY: Record<string, number> = {
  meals_exceed_attendance: 0,
  ambiguous_beneficiary: 1,
  unknown_beneficiary: 2,
  negative: 3,
  not_whole_number: 3,
  implausible: 4,
  thr_exceeds_limit: 4,
  weight_out_of_range: 4,
  invalid_date: 5,
  future_date: 5,
  duplicate_record: 6,
  category_mismatch: 7,
  missing_required: 8,
};

function sortIssues(issues: ValidationIssue[]): ValidationIssue[] {
  return issues
    .map((iss, i) => ({ iss, i }))
    .sort((a, b) => (a.iss.severity === b.iss.severity ? 0 : a.iss.severity === "error" ? -1 : 1) || PRIORITY[a.iss.code] - PRIORITY[b.iss.code] || a.i - b.i)
    .map((x) => x.iss);
}

export function hasErrors(issues: ValidationIssue[]): boolean {
  return issues.some((i) => i.severity === "error");
}
