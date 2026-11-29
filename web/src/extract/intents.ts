/** Parses the short replies in the confirm loop: yes/no, "change hot meals to 14", bare numbers. */
import {
  DAILY_NUMERIC, type BeneficiaryType, type DailyFields, type Lang, type PersonFields, type RecordType, type VisitFields,
} from '../types';
import { clean } from './cleaner';
import { BENEFICIARY, NO_WORDS, YES_WORDS } from './languages';
import { parseNumbers } from './numbers';
import { extractConcerns, extractDaily, extractVisit } from './rules';
import { findHits, tokenize } from './text';

const asKw = (words: string[]) => words.map((text) => ({ text, side: 'either' as const }));

export function parseYesNo(text: string): 'yes' | 'no' | null {
  const tokens = tokenize(clean(text)).filter((t) => !t.punct);
  if (!tokens.length || tokens.length > 6) return null;
  if (parseNumbers(tokens, 'hi').length) return null; // a number means she is correcting something
  // Check "no" first so "not correct" and "sahi nahi" read as no.
  if (findHits(tokens, asKw(NO_WORDS)).length) return 'no';
  if (findHits(tokens, asKw(YES_WORDS)).length) return 'yes';
  return null;
}

/** The single number in a reply, if there is exactly one ("barah", "12", "twelve kilo"). */
export function bareNumber(text: string, lang: Lang): number | null {
  const nums = parseNumbers(tokenize(clean(text)), lang).filter((n) => !n.isDate);
  return nums.length === 1 ? nums[0].value : null;
}

const NAME_CMD = /(?:name|naam|नाम|பெயர்|பேரு|పేరు)\s*(?:is|to|hai|है|ko)?\s*([\p{L}\p{M}]+)/iu;

export type Correction = Partial<DailyFields> | Partial<VisitFields> | Partial<PersonFields>;

/**
 * A spoken correction. Returns only the fields she named, so applying it leaves every
 * other field as it was. Null when no field+value could be read.
 */
export function parseCorrection(text: string, mode: RecordType, lang: Lang, today: string): Correction | null {
  if (mode === 'daily') {
    const x = extractDaily(text, lang, today);
    const out: Partial<DailyFields> = {};
    for (const k of DAILY_NUMERIC) if (x.fields[k] !== null) out[k] = x.fields[k];
    return Object.keys(out).length ? out : null;
  }
  const out: Partial<VisitFields> = {};
  const tokens = tokenize(clean(text));
  const m = clean(text).match(NAME_CMD);
  if (m && !/^\d/.test(m[1])) out.name = /^[a-z]/.test(m[1]) ? m[1][0].toUpperCase() + m[1].slice(1) : m[1];
  const x = extractVisit(text, lang, today);
  if (x.fields.weightKg !== null && !x.uncertain_fields.includes('weightKg')) out.weightKg = x.fields.weightKg;
  for (const [type, words] of Object.entries(BENEFICIARY) as [BeneficiaryType, string[]][]) {
    if (findHits(tokens, asKw(words)).length) { out.beneficiaryType = type; break; }
  }
  const concerns = extractConcerns(tokens).labels;
  if (concerns.length) out.concerns = concerns;
  if (mode === 'person') {
    // Registration only has a name and a type.
    const person: Partial<PersonFields> = {};
    if (out.name !== undefined) person.name = out.name;
    if (out.beneficiaryType !== undefined) person.beneficiaryType = out.beneficiaryType;
    return Object.keys(person).length ? person : null;
  }
  return Object.keys(out).length ? out : null;
}
