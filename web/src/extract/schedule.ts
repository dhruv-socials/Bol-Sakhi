/**
 * The beneficiary register and the visit schedule, derived from saved records.
 *
 * Poshan Tracker shows home visits as Due / Completed / Missed using an official schedule.
 * We use a deliberately SIMPLIFIED, clearly labelled rule instead:
 *   - every person in the register should get one visit with a weight per calendar month;
 *   - "done"   = visited this month;
 *   - "due"    = not visited yet this month;
 *   - "missed" = was in the register last month but got no visit last month.
 * Pure functions: no storage, no dates other than the `today` passed in.
 */
import { normaliseName } from './flags';
import { monthOf, type BeneficiaryType, type PersonFields, type StoredRecord, type VisitFields } from '../types';

export interface PersonVisit {
  recordId: string;
  date: string;
  weightKg: number | null;
  concerns: string[];
  flags: number;
  reviewed: number;
}

export interface Person {
  /** Normalised name: the register's key (matching is by name on this phone). */
  key: string;
  name: string;
  beneficiaryType: BeneficiaryType | null;
  registeredOn: string;
  /** Oldest first. */
  visits: PersonVisit[];
  lastVisit: PersonVisit | null;
  sample: boolean;
}

export function buildPeople(records: StoredRecord[]): Person[] {
  const byKey = new Map<string, Person>();
  const ensure = (name: string, date: string, sample: boolean): Person => {
    const key = normaliseName(name);
    let p = byKey.get(key);
    if (!p) {
      p = { key, name, beneficiaryType: null, registeredOn: date, visits: [], lastVisit: null, sample };
      byKey.set(key, p);
    }
    if (date < p.registeredOn) p.registeredOn = date;
    p.sample = p.sample && sample;
    return p;
  };
  // Oldest first, so later records win for name spelling and type.
  const sorted = [...records].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  for (const r of sorted) {
    if (r.type === 'person') {
      const f = r.fields as PersonFields;
      if (!f.name) continue;
      const p = ensure(f.name, f.registeredOn, Boolean(r.sample));
      p.name = f.name;
      if (f.beneficiaryType) p.beneficiaryType = f.beneficiaryType;
    } else if (r.type === 'visit') {
      const f = r.fields as VisitFields;
      if (!f.name) continue;
      const p = ensure(f.name, f.visitDate, Boolean(r.sample));
      p.name = f.name;
      if (f.beneficiaryType) p.beneficiaryType = f.beneficiaryType;
      p.visits.push({
        recordId: r.id,
        date: f.visitDate,
        weightKg: f.weightKg,
        concerns: f.concerns,
        flags: r.flags.length,
        reviewed: r.flags.filter((x) => x.review).length,
      });
    }
  }
  for (const p of byKey.values()) {
    p.visits.sort((a, b) => a.date.localeCompare(b.date));
    p.lastVisit = p.visits[p.visits.length - 1] ?? null;
  }
  return [...byKey.values()].sort((a, b) => a.name.localeCompare(b.name));
}

/** 'YYYY-MM' of the month before. */
export function prevMonth(month: string): string {
  const [y, m] = month.split('-').map(Number);
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`;
}

/** A visit counts for the month only if a weight was recorded (the rule shown on screen). */
export const visitedIn = (p: Person, month: string) => p.visits.some((v) => monthOf(v.date) === month && v.weightKg !== null);

export interface Schedule {
  due: Person[];
  done: Person[];
  missed: Person[];
}

export function scheduleFor(people: Person[], today: string): Schedule {
  const month = monthOf(today);
  const last = prevMonth(month);
  const byOldestVisit = (a: Person, b: Person) => (a.lastVisit?.date ?? '').localeCompare(b.lastVisit?.date ?? '');
  return {
    due: people.filter((p) => !visitedIn(p, month)).sort(byOldestVisit),
    done: people.filter((p) => visitedIn(p, month)).sort((a, b) => byOldestVisit(b, a)),
    missed: people.filter((p) => monthOf(p.registeredOn) <= last && !visitedIn(p, last)),
  };
}

export function findPerson(people: Person[], key: string): Person | undefined {
  return people.find((p) => p.key === key);
}
