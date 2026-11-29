/** Shared domain types. Pure: no DOM, no Node — used by the web app, the server and the tests. */

export type Lang = 'ta' | 'hi' | 'te' | 'en';
export const LANGS: Lang[] = ['ta', 'hi', 'te', 'en'];

/** daily = centre record, visit = home visit, person = beneficiary registration. */
export type RecordType = 'daily' | 'visit' | 'person';
export type BeneficiaryType = 'child' | 'pregnant' | 'lactating';
export const BENEFICIARY_TYPES: BeneficiaryType[] = ['child', 'pregnant', 'lactating'];

export interface DailyFields {
  date: string; // YYYY-MM-DD
  attendance: number | null;
  hotMeals: number | null;
  thrChildren: number | null;
  thrPregnant: number | null;
  thrLactating: number | null;
}

export interface VisitFields {
  name: string | null;
  beneficiaryType: BeneficiaryType | null;
  weightKg: number | null;
  visitDate: string; // YYYY-MM-DD
  note: string | null;
  /** Concerns the worker said out loud, as canonical labels ("fever", "not eating"). */
  concerns: string[];
}

/** A beneficiary added to the worker's register by voice. */
export interface PersonFields {
  name: string | null;
  beneficiaryType: BeneficiaryType | null;
  registeredOn: string; // YYYY-MM-DD
}

export type AnyFields = DailyFields | VisitFields | PersonFields;

export type DailyField = keyof DailyFields;
export type VisitField = keyof VisitFields;
export type PersonField = keyof PersonFields;
export type AnyField = DailyField | VisitField | PersonField;

export type DailyCountField = Exclude<DailyField, 'date'>;
export const DAILY_NUMERIC: DailyCountField[] = ['attendance', 'hotMeals', 'thrChildren', 'thrPregnant', 'thrLactating'];
export const DAILY_REQUIRED: DailyCountField[] = ['attendance', 'hotMeals'];
export const VISIT_REQUIRED: VisitField[] = ['name', 'beneficiaryType', 'weightKg'];
/** Order used by guided mode (one question per field). */
export const DAILY_GUIDED: DailyCountField[] = ['attendance', 'hotMeals', 'thrChildren', 'thrPregnant', 'thrLactating'];
export const VISIT_GUIDED: VisitField[] = ['name', 'beneficiaryType', 'weightKg'];
export const PERSON_REQUIRED: PersonField[] = ['name', 'beneficiaryType'];
export const PERSON_GUIDED: PersonField[] = ['name', 'beneficiaryType'];

export const FLAG_TEXT = 'Flagged for supervisor review';

/** Set by a supervisor in the demo console; synced back to the worker's phone. */
export interface FlagReview {
  reviewedAt: string;
  note: string | null;
}

export interface Flag {
  kind: 'weight_drop' | 'concern';
  text: typeof FLAG_TEXT;
  /** Only restates facts / what the worker said. Never advice or diagnosis. */
  detail: string;
  review?: FlagReview;
}

/** Which words of the (cleaned) sentence produced a field: character [start, end) spans. */
export interface Evidence {
  field: string;
  spans: [number, number][];
}

export interface Ambiguity {
  field: AnyField;
  options: [number, number];
}

export interface Extraction<F> {
  fields: F;
  missing_fields: string[];
  uncertain_fields: string[];
  ambiguities: Ambiguity[];
  source: 'rules' | 'llm';
  /** The cleaned sentence that `evidence` spans point into (rule-based results only). */
  cleaned?: string;
  evidence?: Evidence[];
}

export type DailyExtraction = Extraction<DailyFields>;
export type VisitExtraction = Extraction<VisitFields>;
export type PersonExtraction = Extraction<PersonFields>;
export type AnyExtraction = DailyExtraction | VisitExtraction | PersonExtraction;

export type SyncStatus = 'local' | 'synced';

export interface StoredRecord {
  id: string;
  type: RecordType;
  fields: AnyFields;
  flags: Flag[];
  status: SyncStatus;
  createdAt: string;
  syncedAt: string | null;
  /** True for the seeded "previous visit" used by Play sample. */
  sample?: boolean;
  /** What she said, as heard (first description of the record). */
  transcript?: string;
  /** Cleaned sentence + evidence spans, for "what I understood" highlighting. */
  cleaned?: string;
  evidence?: Evidence[];
  source?: 'rules' | 'llm';
  /** Which Anganwadi centre recorded it (from the local profile). */
  centreId?: string;
  centreName?: string;
}

/** The phone's local profile. No login: this is only a label for the demo supervisor console. */
export interface CentreProfile {
  centreId: string;
  centreName: string;
  workerName: string;
}

export interface Transcript {
  text: string;
  /** 0..1 when the recogniser reports it; undefined/0 means unknown. */
  confidence?: number;
  /** Other hypotheses from the recogniser, best first. */
  alternatives?: string[];
}

export function todayISO(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function shiftDays(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  return todayISO(new Date(y, m - 1, d + days));
}

export function emptyDaily(date: string): DailyFields {
  return { date, attendance: null, hotMeals: null, thrChildren: null, thrPregnant: null, thrLactating: null };
}

export function emptyVisit(date: string): VisitFields {
  return { name: null, beneficiaryType: null, weightKg: null, visitDate: date, note: null, concerns: [] };
}

export function emptyPerson(date: string): PersonFields {
  return { name: null, beneficiaryType: null, registeredOn: date };
}

/** YYYY-MM of an ISO date. */
export const monthOf = (iso: string) => iso.slice(0, 7);
