import { describe, expect, it } from 'vitest';
import { computeVisitFlags, lastVisitFor } from '../web/src/extract/flags';
import { guardDaily, guardVisit } from '../web/src/extract/guard';
import { validateDaily, validateVisit } from '../web/src/extract/validator';
import { MemoryRecordStore } from '../web/src/store/RecordStore';
import { emptyDaily, emptyVisit, FLAG_TEXT } from '../web/src/types';

const T = '2026-11-27';

describe('validator', () => {
  it('hot meals above attendance asks which is correct (and changes nothing)', () => {
    const f = { ...emptyDaily(T), attendance: 18, hotMeals: 20 };
    const issues = validateDaily(f);
    expect(issues[0]).toEqual({ code: 'hot_gt_att', hot: 20, att: 18 });
    expect(f).toMatchObject({ attendance: 18, hotMeals: 20 });
  });
  it('requires attendance and hot meals', () => {
    expect(validateDaily({ ...emptyDaily(T), attendance: 10 })).toEqual([{ code: 'missing', field: 'hotMeals' }]);
  });
  it('flags implausible weights by beneficiary type', () => {
    const v = { ...emptyVisit(T), name: 'A', beneficiaryType: 'child' as const, weightKg: 54 };
    expect(validateVisit(v)).toEqual([{ code: 'implausible', field: 'weightKg', value: 54 }]);
    expect(validateVisit({ ...v, beneficiaryType: 'pregnant' })).toEqual([]);
  });
});

const ADVICE = /\b(should|must|give|take|refer|hospital|doctor|medicine|treat|diagnos|malnourish|underweight|sam\b|mam\b|severe|feed|ors|zinc)/i;

describe('follow-up flags', () => {
  const store = new MemoryRecordStore();
  store.add({ type: 'visit', flags: [], createdAt: '2026-10-28T09:00:00.000Z', fields: { ...emptyVisit('2026-10-28'), name: 'Kavitha', beneficiaryType: 'child', weightKg: 10.1 } });

  it('a weight drop creates a flag that only restates the numbers', () => {
    const now = { ...emptyVisit(T), name: 'kavitha', beneficiaryType: 'child' as const, weightKg: 9.4 };
    const flags = computeVisitFlags(now, lastVisitFor(store.list(), now.name));
    expect(flags).toHaveLength(1);
    expect(flags[0].text).toBe(FLAG_TEXT);
    expect(flags[0].text).toBe('Flagged for supervisor review');
    expect(flags[0].detail).toContain('9.4');
    expect(flags[0].detail).toContain('10.1');
    for (const f of flags) expect(`${f.text} ${f.detail}`).not.toMatch(ADVICE);
  });
  it('no flag when weight went up', () => {
    const now = { ...emptyVisit(T), name: 'Kavitha', weightKg: 10.6 };
    expect(computeVisitFlags(now, lastVisitFor(store.list(), now.name))).toEqual([]);
  });
  it('a reported concern creates a flag with her words only', () => {
    const now = { ...emptyVisit(T), name: 'New', weightKg: 8, concerns: ['not eating', 'fever'] };
    const flags = computeVisitFlags(now, null);
    expect(flags[0].detail).toBe('Worker reported: not eating, fever.');
    expect(flags[0].detail).not.toMatch(ADVICE);
  });
});

describe('LLM guard (never invent values)', () => {
  it('drops numbers that were not spoken', () => {
    const x = guardDaily({ attendance: 18, hotMeals: 17, thrChildren: 12 }, 'attendance 18 hot meals 20', 'en', T);
    expect(x.fields).toMatchObject({ attendance: 18, hotMeals: null, thrChildren: null });
    expect(x.uncertain_fields).toEqual(['hotMeals', 'thrChildren']);
  });
  it('accepts number words and drops names not in the transcript', () => {
    const x = guardVisit({ name: 'Sunita', weightKg: 12, beneficiaryType: 'child', concerns: ['fever', 'made up'] }, 'Priya ka wazan barah kilo, bukhar hai', 'hi', T);
    expect(x.fields).toMatchObject({ name: null, weightKg: 12, concerns: ['fever'] });
  });
});
