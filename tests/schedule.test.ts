import { describe, expect, it } from 'vitest';
import { buildPeople, prevMonth, scheduleFor } from '../web/src/extract/schedule';
import { emptyPerson, emptyVisit, type StoredRecord } from '../web/src/types';

let n = 0;
const rec = (type: StoredRecord['type'], fields: StoredRecord['fields'], createdAt: string, flags: StoredRecord['flags'] = []): StoredRecord => ({
  id: `r${n++}`, type, fields, flags, status: 'local', createdAt, syncedAt: null,
});
const visit = (name: string, date: string, kg: number | null, type: 'child' | 'pregnant' | 'lactating' | null = 'child') =>
  rec('visit', { ...emptyVisit(date), name, weightKg: kg, beneficiaryType: type }, `${date}T10:00:00Z`);
const person = (name: string, date: string, type: 'child' | 'pregnant' | 'lactating') =>
  rec('person', { ...emptyPerson(date), name, beneficiaryType: type }, `${date}T09:00:00Z`);

describe('beneficiary register', () => {
  it('merges registrations and visits by name, newest spelling and type win', () => {
    const people = buildPeople([
      person('meena', '2026-10-01', 'pregnant'),
      visit('Meena', '2026-10-20', 52),
      visit('Meena ', '2026-11-10', 53, 'lactating'),
      visit('Priya', '2026-11-12', 9.4),
    ]);
    expect(people.map((p) => p.name)).toEqual(['Meena ', 'Priya']);
    const meena = people[0];
    expect(meena.beneficiaryType).toBe('lactating');
    expect(meena.registeredOn).toBe('2026-10-01');
    expect(meena.visits.map((v) => v.weightKg)).toEqual([52, 53]);
    expect(meena.lastVisit?.date).toBe('2026-11-10');
  });
});

describe('simplified monthly visit rule', () => {
  const people = buildPeople([
    person('Asha', '2026-09-15', 'child'), // registered long ago, never visited → due + missed
    visit('Bina', '2026-10-05', 10), // visited last month only → due, not missed
    visit('Chitra', '2026-11-03', 11), // visited this month → done
    person('Devi', '2026-11-02', 'pregnant'), // registered this month → due, not missed
  ]);
  const s = scheduleFor(people, '2026-11-27');

  it('done = visited this month, due = not yet', () => {
    expect(s.done.map((p) => p.name)).toEqual(['Chitra']);
    expect(s.due.map((p) => p.name).sort()).toEqual(['Asha', 'Bina', 'Devi']);
  });
  it('missed = in the register last month with no visit last month', () => {
    expect(s.missed.map((p) => p.name)).toEqual(['Asha']);
  });
  it('a visit without a weight does not count as done', () => {
    const p = buildPeople([visit('Esha', '2026-11-05', null)]);
    expect(scheduleFor(p, '2026-11-27').due.map((x) => x.name)).toEqual(['Esha']);
  });
  it('prevMonth wraps the year', () => {
    expect(prevMonth('2026-01')).toBe('2025-12');
    expect(prevMonth('2026-11')).toBe('2026-10');
  });
});
