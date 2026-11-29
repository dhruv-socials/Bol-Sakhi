/**
 * Follow-up flags. A flag restates facts — the weight she recorded, the earlier weight, or
 * the words she used — and asks for a supervisor to look. It never gives advice or a diagnosis.
 */
import { FLAG_TEXT, type Flag, type StoredRecord, type VisitFields } from '../types';

export function normaliseName(name: string): string {
  return name.normalize('NFC').trim().toLowerCase().replace(/\s+/g, ' ');
}

/** The most recent saved visit for the same person (by name). */
export function lastVisitFor(records: StoredRecord[], name: string | null): StoredRecord | null {
  if (!name) return null;
  const key = normaliseName(name);
  const matches = records
    .filter((r) => r.type === 'visit' && normaliseName((r.fields as VisitFields).name ?? '') === key && (r.fields as VisitFields).weightKg !== null)
    .sort((a, b) => ((b.fields as VisitFields).visitDate + b.createdAt).localeCompare((a.fields as VisitFields).visitDate + a.createdAt));
  return matches[0] ?? null;
}

export function computeVisitFlags(f: VisitFields, previous: StoredRecord | null): Flag[] {
  const flags: Flag[] = [];
  const prev = previous?.fields as VisitFields | undefined;
  if (prev && prev.weightKg !== null && f.weightKg !== null && f.weightKg < prev.weightKg - 0.05) {
    const drop = Math.round((prev.weightKg - f.weightKg) * 100) / 100;
    flags.push({
      kind: 'weight_drop',
      text: FLAG_TEXT,
      detail: `Weight ${f.weightKg} kg is lower than the last saved ${prev.weightKg} kg (${prev.visitDate}), down ${drop} kg.`,
    });
  }
  if (f.concerns.length) {
    flags.push({ kind: 'concern', text: FLAG_TEXT, detail: `Worker reported: ${f.concerns.join(', ')}.` });
  }
  return flags;
}
