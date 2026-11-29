import { afterEach, describe, expect, it, vi } from 'vitest';
import { FlowController, type FlowState } from '../web/src/flow/FlowController';
import { SampleProvider } from '../web/src/speech/SampleProvider';
import type { Speaker } from '../web/src/speech/Speaker';
import { MemoryRecordStore } from '../web/src/store/RecordStore';
import type { DailyFields, VisitFields } from '../web/src/types';

const T = '2026-11-27';

function fakeSpeaker() {
  const said: string[] = [];
  const speaker: Speaker = {
    speak: async (text) => { said.push(text); return { spoken: true }; },
    cancel: () => {},
    hasVoice: () => true,
  };
  return { speaker, said };
}

async function until(cond: () => boolean, label: string) {
  for (let i = 0; i < 500; i++) {
    if (cond()) return;
    await new Promise((r) => setTimeout(r, 0));
  }
  throw new Error(`timed out waiting for: ${label}`);
}

function setup(utterances?: string[]) {
  const store = new MemoryRecordStore();
  const { speaker, said } = fakeSpeaker();
  const flow = new FlowController({ speaker, store, today: () => T, sampleProvider: (u) => new SampleProvider(u, 0), sampleDwellMs: 0 }, 'en');
  const seen: FlowState[] = [];
  flow.subscribe(() => seen.push(flow.state));
  if (utterances) flow.setInput(new SampleProvider(utterances, 0));
  return { flow, store, said, seen };
}

afterEach(() => vi.useRealTimers());

describe('Play sample: the full flow without a microphone', () => {
  it('extracts, asks about hot meals > attendance, applies the correction, reads back, and saves both records', async () => {
    const { flow, store, said, seen } = setup();
    flow.playSample();
    await until(() => !flow.state.sampleRunning, 'sample to finish');

    const records = store.list();
    const daily = records.find((r) => r.type === 'daily')!;
    const visit = records.find((r) => r.type === 'visit' && !r.sample)!;

    // Daily: the clarifying question was asked, then only hot meals changed.
    expect(said.some((s) => s.includes('गरम खाना 20') && s.includes('हाज़िरी 18'))).toBe(true);
    expect(daily.fields as DailyFields).toMatchObject({ attendance: 18, hotMeals: 16, thrChildren: 12, thrPregnant: 5, thrLactating: 4 });
    expect(daily.status).toBe('local');
    // Read-back of the whole record happened before saving.
    expect(said.some((s) => s.includes('गरम खाना: 16') && s.includes('हाज़िरी: 18') && s.includes('क्या यह सही है?'))).toBe(true);

    // Visit: weight dropped from the seeded 10.1 kg → flagged, plus her reported concerns.
    expect(visit.fields as VisitFields).toMatchObject({ name: 'கவிதா', weightKg: 9.4, concerns: ['not eating', 'fever'] });
    expect(visit.flags.map((f) => f.kind)).toEqual(['weight_drop', 'concern']);
    expect(visit.flags.every((f) => f.text === 'Flagged for supervisor review')).toBe(true);

    // The confirm card was shown (a confirm phase existed) before each save.
    expect(seen.filter((s) => s.phase === 'saved').length).toBeGreaterThanOrEqual(2);
  });
});

describe('error recovery', () => {
  it('under 3 words → asks again; after 2 failures → guided mode, one field at a time', async () => {
    const { flow, said, store } = setup(['umm', 'hmm okay', '18', '15', '0', '0', '0', 'yes']);
    flow.setMode('daily');
    flow.begin();
    await until(() => store.list().length === 1, 'guided record saved');
    expect(said).toContain("I couldn't hear clearly. Please say it again, closer to the phone.");
    expect(said.some((s) => s.startsWith("Let's do it one at a time. How many children came today?"))).toBe(true);
    expect(said).toContain('How many children had the hot meal?');
    expect(store.list()[0].fields).toMatchObject({ attendance: 18, hotMeals: 15, thrChildren: 0 });
  });

  it('ambiguous numbers → "Did you say 12 or 20?"', async () => {
    const { flow, said, store } = setup(['attendance twelve or twenty, hot meals 10', 'twenty', 'yes']);
    flow.begin();
    await until(() => store.list().length === 1, 'saved');
    expect(said).toContain('Did you say 12 or 20?');
    expect(store.list()[0].fields).toMatchObject({ attendance: 20, hotMeals: 10 });
  });

  it('a voice correction updates only that field and reads the whole record back', async () => {
    const { flow, said, store } = setup(['attendance 20 hot meals 18 ration children 7', 'change hot meals to 14', 'yes']);
    flow.begin();
    await until(() => store.list().length === 1, 'saved');
    expect(store.list()[0].fields).toMatchObject({ attendance: 20, hotMeals: 14, thrChildren: 7 });
    const readBacks = said.filter((s) => s.endsWith('Is this correct?'));
    expect(readBacks).toHaveLength(2);
    expect(readBacks[1]).toContain('Attendance: 20.');
    expect(readBacks[1]).toContain('Take-home ration · children: 7.');
  });

  it('10 seconds of silence → repeats the question once, then waits', async () => {
    vi.useFakeTimers();
    const store = new MemoryRecordStore();
    const { speaker, said } = fakeSpeaker();
    const flow = new FlowController({ speaker, store, today: () => T, silenceMs: 10_000 }, 'en');
    const silentVoice = { kind: 'voice' as const, start() {}, stop() {}, onTranscript: null, onInterim: null, onError: null };
    flow.setInput(silentVoice);
    flow.begin();
    await vi.advanceTimersByTimeAsync(0);
    expect(said).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(said).toHaveLength(2);
    expect(said[1]).toBe(said[0]);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(said).toHaveLength(2);
    expect(flow.state.phase).toBe('waiting');
  });

  it('a denied microphone stops listening and shows the problem instead of crashing', async () => {
    const { flow } = setup();
    const p = { kind: 'voice' as const, start() { this.onError?.({ code: 'denied', message: 'denied' }); }, stop() {}, onTranscript: null, onInterim: null, onError: null as null | ((e: { code: 'denied'; message: string }) => void) };
    flow.setInput(p as never);
    flow.begin();
    await until(() => flow.state.micProblem !== null, 'mic problem');
    expect(flow.state.micProblem?.code).toBe('denied');
    expect(flow.state.phase).toBe('waiting');
  });
});
