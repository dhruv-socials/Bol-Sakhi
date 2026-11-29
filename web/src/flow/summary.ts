/** Turning a draft into the spoken read-back and the questions the app asks. */
import { t } from '../i18n';
import type { Issue } from '../extract/validator';
import type { AnyField, AnyFields, BeneficiaryType, DailyFields, Flag, Lang, PersonFields, RecordType, VisitFields } from '../types';

export function formatValue(field: AnyField, value: unknown, lang: Lang): string {
  const s = t(lang);
  if (value === null || value === undefined || (Array.isArray(value) && !value.length)) return s.notSaid;
  if (field === 'beneficiaryType') return s.types[value as BeneficiaryType];
  if (field === 'weightKg') return `${value} ${s.kg}`;
  if (field === 'date' || field === 'visitDate' || field === 'registeredOn') return formatDate(String(value), lang);
  if (field === 'concerns' && Array.isArray(value)) return value.map((c) => s.concernLabels[c] ?? c).join(', ');
  if (Array.isArray(value)) return value.join(', ');
  return String(value);
}

export function formatDate(iso: string, lang: Lang, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long' }): string {
  const [y, m, d] = iso.split('-').map(Number);
  try {
    return new Date(y, m - 1, d).toLocaleDateString(`${lang}-IN`, opts);
  } catch {
    return iso;
  }
}

export const DAILY_ROWS: (keyof DailyFields)[] = ['date', 'attendance', 'hotMeals', 'thrChildren', 'thrPregnant', 'thrLactating'];
export const VISIT_ROWS: (keyof VisitFields)[] = ['name', 'beneficiaryType', 'weightKg', 'visitDate', 'concerns', 'note'];
export const PERSON_ROWS: (keyof PersonFields)[] = ['name', 'beneficiaryType', 'registeredOn'];

export function rowsFor(type: RecordType): AnyField[] {
  return type === 'daily' ? DAILY_ROWS : type === 'visit' ? VISIT_ROWS : PERSON_ROWS;
}

export function readBack(type: RecordType, fields: AnyFields, flags: Flag[], lang: Lang): string {
  const s = t(lang);
  const parts: string[] = [];
  for (const k of rowsFor(type)) {
    if (k === 'note') continue; // the note repeats the reported words
    const v = (fields as unknown as Record<string, unknown>)[k];
    if (v === null || (Array.isArray(v) && !v.length)) continue;
    parts.push(`${s.labels[k]}: ${formatValue(k, v, lang)}.`);
  }
  if (flags.length) parts.push(s.flagged);
  parts.push(s.isCorrect);
  return parts.join(' ');
}

export function issueQuestion(issue: Issue, lang: Lang): string {
  const s = t(lang);
  switch (issue.code) {
    case 'ambiguous': return s.didYouSay(issue.options[0], issue.options[1]);
    case 'hot_gt_att': return s.hotGtAtt(issue.hot, issue.att);
    case 'implausible': return s.implausible(s.labels[issue.field], issue.value);
    case 'missing': return s.ask[issue.field] ?? s.labels[issue.field];
  }
}

/** Short one-line summary of a record, for lists. */
export function recordTitle(type: RecordType, fields: AnyFields, lang: Lang): string {
  const s = t(lang);
  if (type === 'daily') return `${s.daily} · ${formatDate((fields as DailyFields).date, lang)}`;
  if (type === 'visit') return (fields as VisitFields).name ?? s.notSaid;
  return (fields as PersonFields).name ?? s.notSaid;
}
