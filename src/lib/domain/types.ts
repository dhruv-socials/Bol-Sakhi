/**
 * Bol Sakhi shared domain contracts.
 *
 * OWNER: lead coordinator. Workers may ADD optional fields/union members but must not
 * rename or remove anything here without coordination. This module is pure TypeScript
 * (no runtime deps) so it can run in the browser (offline), on the server and in tests.
 */

/** Fully supported application languages. */
export type Lang = "en" | "hi" | "ta" | "te";
/** Every supported language, in display order. */
export const LANGS = ["en", "hi", "ta", "te"] as const satisfies readonly Lang[];

/** Script detected in a span of text. */
export type Script = "latin" | "devanagari" | "tamil" | "telugu" | "other";

export type BeneficiaryCategory = "child" | "pregnant" | "lactating";

/** What the worker is trying to do with an utterance. */
export type Intent =
  | "daily_record" // attendance / hot meals / THR for the centre on a date
  | "home_visit"
  | "register_beneficiary"
  | "briefing" // "what do I need to do today?"
  | "show_tasks"
  | "show_followups"
  | "confirm"
  | "deny"
  | "correct"
  | "cancel"
  | "repeat"
  | "resume"
  | "stop"
  | "unknown";

/** Character offsets into the ORIGINAL transcript (UTF-16 code-unit offsets, end exclusive). */
export interface Evidence {
  start: number;
  end: number;
  text: string;
}

export type ExtractionMethod = "deterministic" | "llm" | "manual";

export interface ExtractedField<T> {
  value: T;
  evidence: Evidence[];
  method: ExtractionMethod;
  /** 0..1. Deterministic keyword-adjacent matches should score high, loose associations lower. */
  confidence: number;
}

/** Non-diagnostic, worker-reported observation codes. NOT clinical diagnoses. */
export type ObservationCode =
  | "fever"
  | "cough"
  | "diarrhoea"
  | "vomiting"
  | "not_eating"
  | "swelling"
  | "weakness"
  | "rash"
  | "missed_checkup"
  | "missed_thr"
  | "other_concern";

export interface Observation {
  code: ObservationCode;
  /** true when the worker said the symptom is ABSENT ("no fever", "bukhar nahi hai"). */
  negated: boolean;
  evidence: Evidence;
}

export interface DailyRecordFields {
  date?: string; // ISO yyyy-mm-dd
  attendance?: number;
  hotMeals?: number;
  thrDistributed?: number; // take-home ration packets distributed
}

export interface HomeVisitFields {
  /** Spoken name as heard; resolved to beneficiaryId via matching. */
  beneficiaryName?: string;
  beneficiaryId?: string;
  visitDate?: string; // ISO
  weightKg?: number;
  observations?: Observation[];
  notes?: string;
}

export interface RegistrationFields {
  name?: string;
  category?: BeneficiaryCategory;
  ageMonths?: number; // children in months; adults stored as months too (years x 12)
  sex?: "female" | "male"; // children; women are female
  guardianName?: string;
  expectedDeliveryDate?: string; // pregnant, ISO
}

export type DraftKind = "daily_record" | "home_visit" | "register_beneficiary";

export type FieldKey =
  | keyof DailyRecordFields
  | keyof HomeVisitFields
  | keyof RegistrationFields;

/** Fields that take a spoken number. */
export const NUMERIC_FIELDS: readonly FieldKey[] = ["attendance", "hotMeals", "thrDistributed", "weightKg", "ageMonths"];

/** Fields whose presence means an utterance carries record data (not just a command). */
export const DATA_FIELDS: readonly FieldKey[] = [...NUMERIC_FIELDS, "category"];

/** Output of the extractor for one utterance. */
export interface ExtractionResult {
  transcript: string;
  /** Normalized text used for matching (lowercased, digits normalized, script-safe). */
  normalized: string;
  scripts: Script[];
  intent: Intent;
  intentConfidence: number;
  /** Extracted values keyed by field name. */
  fields: Partial<Record<FieldKey, ExtractedField<unknown>>>;
  observations: Observation[];
  /** Fields the speaker explicitly self-corrected in this utterance ("25... nahi, 26"). */
  selfCorrected: FieldKey[];
  /** Numbers found that could not be confidently associated with a field. */
  unassignedNumbers: { value: number; evidence: Evidence }[];
  method: ExtractionMethod;
}

export type IssueSeverity = "error" | "warning";
export type IssueCode =
  | "missing_required"
  | "not_whole_number"
  | "negative"
  | "implausible"
  | "meals_exceed_attendance"
  | "thr_exceeds_limit"
  | "invalid_date"
  | "future_date"
  | "unknown_beneficiary"
  | "ambiguous_beneficiary"
  | "duplicate_record"
  | "weight_out_of_range"
  | "category_mismatch";

export interface ValidationIssue {
  code: IssueCode;
  field: FieldKey;
  severity: IssueSeverity;
  /** Interpolation params for localized messages, e.g. { attendance: 28, hotMeals: 32 }. */
  params?: Record<string, string | number>;
}

/** Configurable demo/domain constraints. These are NOT official government rules. */
export interface DomainLimits {
  maxAttendance: number; // e.g. 60
  maxThr: number; // e.g. 200
  childWeightKg: [number, number]; // e.g. [1.5, 30]
  adultWeightKg: [number, number]; // e.g. [30, 120]
  weightDropConcernKg: number; // e.g. 0.3. Configurable threshold for the operational flag.
}

/** Minimal beneficiary view used for matching (no sensitive fields). */
export interface BeneficiaryCandidate {
  id: string;
  displayId: string; // short stable human ID e.g. "BS-AWC12-0042"
  name: string;
  /** Alternative spellings / native-script forms. */
  aliases?: string[];
  category: BeneficiaryCategory;
  ageMonths?: number;
  guardianName?: string;
}

export type MatchResult =
  | { kind: "none" }
  | { kind: "unique"; candidate: BeneficiaryCandidate; score: number }
  | { kind: "ambiguous"; candidates: BeneficiaryCandidate[] };

// ---------------------------------------------------------------------------
// Conversation flow (deterministic state machine)
// ---------------------------------------------------------------------------

export type FlowState =
  | "idle"
  | "listening"
  | "processing"
  | "clarifying"
  | "disambiguating"
  | "awaiting_confirmation"
  | "saving"
  | "saved"
  | "recovering"
  | "cancelled"
  | "paused";

/** A localizable spoken/visual prompt. Rendered by renderPrompt(lang, prompt). */
export interface Prompt {
  key: PromptKey;
  params?: Record<string, string | number>;
}

export type PromptKey =
  | "ask_intent"
  | "ask_field" // params.field
  | "conflict_meals_attendance" // params.attendance, hotMeals
  | "invalid_value" // params.field, value
  | "disambiguate" // params.options (pre-rendered list)
  | "no_beneficiary_match" // params.name
  | "readback_daily" // params.attendance, hotMeals, thr, date
  | "readback_visit" // params.name, displayId, date, weight, observations
  | "readback_registration"
  | "confirm_question"
  | "saved"
  | "saved_offline"
  | "cancelled"
  | "not_understood"
  | "repeat_please"
  | "still_there"
  | "paused"
  | "offer_guided"
  | "correction_applied"
  | "confirm_ambiguous" // "Please say yes to save or tell me what to change"
  | "ask_all" // params.kind, params.name (visit): one open question for the whole record
  | "ask_missing" // params.fields: pre-rendered list of the still-missing fields
  | "duplicate_daily" // params.dateText: a record already exists for that day
  | "choose_due" // params.options, params.name (unmatched name, optional): pick from today's visits
  | "briefing"; // params rendered by briefing builder

export interface Draft {
  id: string; // client-generated UUID, also used as idempotency key on save
  kind: DraftKind;
  fields: Record<string, ExtractedField<unknown>>;
  /** Audit trail of utterances that built this draft. */
  turns: { transcript: string; at: string; method: ExtractionMethod }[];
  createdAt: string;
  updatedAt: string;
}

export interface FlowContext {
  state: FlowState;
  lang: Lang;
  draft: Draft | null;
  /** Field currently being asked about (clarifying). */
  pendingField?: FieldKey;
  /** Candidates offered during disambiguation. */
  pendingCandidates?: BeneficiaryCandidate[];
  issues: ValidationIssue[];
  failedAttempts: number;
  silenceCount: number;
  lastPrompt?: Prompt;
  /** The open "tell me about the visit" question was already asked for this draft. */
  detailsAsked?: boolean;
  /** guided = ask one field at a time (noisy env / repeated failures). */
  mode: "conversational" | "guided";
}

export type FlowEvent =
  | { type: "START"; kind?: DraftKind }
  | { type: "UTTERANCE"; extraction: ExtractionResult }
  | { type: "SELECT_CANDIDATE"; beneficiaryId: string }
  | { type: "MANUAL_EDIT"; field: FieldKey; value: unknown }
  | { type: "CONFIRM" } // explicit button press
  | { type: "CANCEL" }
  | { type: "SILENCE" }
  | { type: "STT_FAILED" }
  | { type: "SAVE_OK"; offline: boolean }
  | { type: "SAVE_FAILED"; reason: string }
  | { type: "RESUME"; draft: Draft }
  | { type: "RESET" };

export type FlowEffect =
  | { type: "speak"; prompt: Prompt }
  | { type: "listen" }
  | { type: "persist_draft"; draft: Draft }
  | { type: "clear_draft"; draftId: string }
  | { type: "save"; draft: Draft }
  | { type: "haptic"; pattern: "tick" | "success" | "warning" }
  | { type: "navigate"; to: "tasks" | "followups" | "home" | "briefing" };

export interface FlowDeps {
  responseLang?: Lang;
  /** Beneficiaries the current worker is authorized for (from cache/server). */
  candidates: BeneficiaryCandidate[];
  limits: DomainLimits;
  today: string; // ISO date, injected for determinism
  /** ISO dates that already have a daily record for this centre (duplicate check). */
  existingDailyDates?: string[];
  /** People with a visit due today or earlier: offered when no (known) name was said. */
  dueCandidates?: BeneficiaryCandidate[];
  newId: () => string;
  now: () => string;
}

export interface FlowStepResult {
  ctx: FlowContext;
  effects: FlowEffect[];
}
