/**
 * "Never invent values": every number the LLM returns must be a number she actually said,
 * and a name must appear in the transcript. Anything else is dropped to null and marked
 * uncertain, so the app asks for it instead of saving a guess. Used by the server.
 */
import {
  DAILY_NUMERIC, emptyDaily, emptyVisit,
  type BeneficiaryType, type DailyExtraction, type DailyFields, type Lang, type VisitExtraction, type VisitFields,
} from '../types';
import { clean } from './cleaner';
import { CONCERNS } from './languages';
import { parseNumbers } from './numbers';
import { tokenize } from './text';

export const CONCERN_LABELS = Object.keys(CONCERNS);

function spokenNumbers(transcript: string, lang: Lang): Set<number> {
  const set = new Set<number>();
  for (const n of parseNumbers(tokenize(clean(transcript)), lang)) {
    set.add(n.value);
    if (n.alt !== undefined) set.add(n.alt);
  }
  return set;
}

function okDate(d: unknown, today: string): string {
  if (typeof d !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return today;
  const diff = (Date.parse(today) - Date.parse(d)) / 86_400_000;
  return diff >= 0 && diff <= 7 ? d : today;
}

export function guardDaily(raw: Partial<Record<keyof DailyFields, unknown>>, transcript: string, lang: Lang, today: string): DailyExtraction {
  const said = spokenNumbers(transcript, lang);
  const fields = emptyDaily(okDate(raw.date, today));
  const uncertain: string[] = [];
  for (const k of DAILY_NUMERIC) {
    const v = raw[k];
    if (typeof v === 'number' && Number.isFinite(v)) {
      if (said.has(v)) fields[k] = v;
      else uncertain.push(k);
    }
  }
  return { fields, missing_fields: DAILY_NUMERIC.filter((k) => fields[k] === null), uncertain_fields: uncertain, ambiguities: [], source: 'llm' };
}

export function guardVisit(raw: Partial<Record<keyof VisitFields, unknown>>, transcript: string, lang: Lang, today: string): VisitExtraction {
  const said = spokenNumbers(transcript, lang);
  const fields = emptyVisit(okDate(raw.visitDate, today));
  const uncertain: string[] = [];
  if (typeof raw.weightKg === 'number') {
    if (said.has(raw.weightKg)) fields.weightKg = raw.weightKg;
    else uncertain.push('weightKg');
  }
  if (typeof raw.name === 'string' && raw.name.trim()) {
    const name = raw.name.trim();
    if (transcript.toLowerCase().includes(name.toLowerCase())) fields.name = name;
    else uncertain.push('name');
  }
  if (raw.beneficiaryType === 'child' || raw.beneficiaryType === 'pregnant' || raw.beneficiaryType === 'lactating') {
    fields.beneficiaryType = raw.beneficiaryType as BeneficiaryType;
  }
  if (Array.isArray(raw.concerns)) fields.concerns = raw.concerns.filter((c): c is string => typeof c === 'string' && CONCERN_LABELS.includes(c));
  if (typeof raw.note === 'string' && raw.note.trim()) fields.note = raw.note.trim().slice(0, 240);
  const missing = (['name', 'beneficiaryType', 'weightKg'] as const).filter((k) => fields[k] === null);
  return { fields, missing_fields: [...missing], uncertain_fields: uncertain, ambiguities: [], source: 'llm' };
}
