import { describe, expect, it } from 'vitest';
import { FlowController } from '../web/src/flow/FlowController';
import { SampleProvider } from '../web/src/speech/SampleProvider';
import type { Speaker } from '../web/src/speech/Speaker';
import { MemoryRecordStore } from '../web/src/store/RecordStore';
import { emptyVisit, type PersonFields, type VisitFields } from '../web/src/types';

const T = '2026-11-27';
const profile = { centreId: 'centre-1', centreName: 'Test Centre', workerName: 'Selvi' };

function setup(utterances: string[]) {
  const store = new MemoryRecordStore();
  const said: string[] = [];
  const speaker: Speaker = { speak: async (t) => { said.push(t); return { spoken: true }; }, cancel: () => {}, hasVoice: () => true };
  const flow = new FlowController({ speaker, store, today: () => T, profile: () => profile, sampleDwellMs: 0 }, 'en');
  flow.setInput(new SampleProvider(utterances, 0));
  return { flow, store, said };
}

async function until(cond: () => boolean, label: string) {
  for (let i = 0; i < 500; i++) {
    if (cond()) return;
    await new Promise((r) => setTimeout(r, 0));
  }
  throw new Error(`timed out waiting for: ${label}`);
}

describe('saved records carry what she said', () => {
  it('transcript, highlighted evidence, source and centre are stored with the record', async () => {
    const { flow, store } = setup(['attendance 20 hot meals 18', 'yes']);
    flow.begin();
    await until(() => store.list().length === 1, 'saved');
    const r = store.list()[0];
    expect(r.transcript).toBe('attendance 20 hot meals 18');
    expect(r.cleaned).toBe('attendance 20 hot meals 18');
    expect(r.evidence?.map((e) => e.field).sort()).toEqual(['attendance', 'hotMeals']);
    expect(r.source).toBe('rules');
    expect(r).toMatchObject({ centreId: 'centre-1', centreName: 'Test Centre' });
  });

  it('a corrected field drops its stale evidence', async () => {
    const { flow, store } = setup(['attendance 20 hot meals 18', 'change hot meals to 14', 'yes']);
    flow.begin();
    await until(() => store.list().length === 1, 'saved');
    expect(store.list()[0].evidence?.map((e) => e.field)).toEqual(['attendance']);
  });
});

describe('Add person by voice', () => {
  it('registers a person; asks for the type when it was not said', async () => {
    const { flow, store, said } = setup(['Add Meena to the list', 'pregnant', 'yes']);
    flow.setMode('person');
    flow.begin();
    await until(() => store.list().length === 1, 'registered');
    expect(said).toContain('Is this a child, a pregnant woman, or a lactating mother?');
    const r = store.list()[0];
    expect(r.type).toBe('person');
    expect(r.fields as PersonFields).toMatchObject({ name: 'Meena', beneficiaryType: 'pregnant', registeredOn: T });
  });
});

describe('Visit started from a person page', () => {
  it('a short answer is enough; name and type come from the person, weight drop still flags', async () => {
    const { flow, store, said } = setup(['9.8 kilo', 'yes']);
    store.add({ type: 'visit', flags: [], createdAt: '2026-10-20T10:00:00Z', fields: { ...emptyVisit('2026-10-20'), name: 'Kavitha', beneficiaryType: 'child', weightKg: 10.4 } });
    flow.startVisitFor('Kavitha', 'child');
    await until(() => store.list().length === 2, 'visit saved');
    expect(said[0]).toBe('Visit for Kavitha: tell me the weight and anything you noticed.');
    const v = store.list().find((r) => (r.fields as VisitFields).visitDate === T)!;
    expect(v.fields as VisitFields).toMatchObject({ name: 'Kavitha', beneficiaryType: 'child', weightKg: 9.8 });
    expect(v.flags.map((f) => f.kind)).toEqual(['weight_drop']);
  });
});
