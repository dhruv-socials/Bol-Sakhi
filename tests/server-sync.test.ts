import { existsSync } from 'node:fs';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../server/app';
import { FLAG_TEXT, emptyDaily, emptyVisit, type StoredRecord } from '../web/src/types';

let base = '';
let dir = '';
let close: () => void = () => {};
const NOW = new Date('2026-11-27T12:00:00Z');

beforeAll(async () => {
  dir = await mkdtemp(path.join(os.tmpdir(), 'bolsakhi-'));
  const server = createApp({ dataDir: dir, now: () => NOW }).listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  close = () => server.close();
});
afterAll(async () => {
  close();
  await rm(dir, { recursive: true, force: true });
});

const post = (url: string, body: unknown, method = 'POST') =>
  fetch(`${base}${url}`, { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });

const centre = { centreId: 'phone-1', centreName: 'AWC 1', workerName: 'Selvi' };
const flagged: StoredRecord = {
  id: 'v1', type: 'visit', status: 'local', createdAt: '2026-11-27T10:00:00Z', syncedAt: null,
  fields: { ...emptyVisit('2026-11-27'), name: 'Kavitha', beneficiaryType: 'child', weightKg: 9.4, concerns: ['fever'] },
  flags: [{ kind: 'concern', text: FLAG_TEXT, detail: 'Worker reported: fever.' }],
  transcript: 'Kavitha weight 9.4 kilo fever',
};
const daily: StoredRecord = {
  id: 'd1', type: 'daily', status: 'local', createdAt: '2026-11-27T09:00:00Z', syncedAt: null,
  fields: { ...emptyDaily('2026-11-27'), attendance: 18, hotMeals: 16 }, flags: [],
};

describe('demo sync → supervisor review → back to the phone', () => {
  it('syncs records and writes the data file atomically', async () => {
    const res = await post('/api/sync', { centre, records: [flagged, daily] });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toMatchObject({ ok: true, syncedIds: ['v1', 'd1'], reviews: [] });
    const file = path.join(dir, 'bolsakhi-data.json');
    expect(existsSync(file)).toBe(true);
    expect(JSON.parse(await readFile(file, 'utf8')).records.v1.centreId).toBe('phone-1');
  });

  it('the overview shows the centre, today\'s record and the open flag', async () => {
    const o = await (await fetch(`${base}/api/supervisor/overview?today=2026-11-27`)).json();
    expect(o.totals).toMatchObject({ centres: 1, submittedToday: 1, openFlags: 1, visitsThisMonth: 1 });
    expect(o.centres[0]).toMatchObject({ centreName: 'AWC 1', today: { attendance: 18, hotMeals: 16 }, openFlags: 1 });
    expect(o.flags.map((f: { id: string }) => f.id)).toEqual(['v1']);
  });

  it('a review is stored and comes back on the next sync, even if the phone sends the old copy', async () => {
    const r = await post('/api/supervisor/flags/v1/review', { note: 'Will visit Friday' });
    expect(r.status).toBe(200);
    const again = await (await post('/api/sync', { centre, records: [flagged] })).json();
    expect(again.reviews).toEqual([{ recordId: 'v1', flagIndex: 0, review: { reviewedAt: NOW.toISOString(), note: 'Will visit Friday' } }]);
    const o = await (await fetch(`${base}/api/supervisor/overview?today=2026-11-27`)).json();
    expect(o.totals.openFlags).toBe(0);
  });

  it('one phone cannot overwrite another centre\'s record', async () => {
    const other = { centreId: 'phone-2', centreName: 'AWC 2', workerName: '' };
    const res = await (await post('/api/sync', { centre: other, records: [{ ...flagged, transcript: 'tampered' }] })).json();
    expect(res.syncedIds).toEqual([]);
    const recs = await (await fetch(`${base}/api/supervisor/records?centre=phone-1`)).json();
    expect(recs.records.find((x: StoredRecord) => x.id === 'v1').transcript).toBe('Kavitha weight 9.4 kilo fever');
  });

  it('rejects malformed sync bodies and unknown records', async () => {
    expect((await post('/api/sync', { centre, records: [{ id: 'x' }] })).status).toBe(400);
    expect((await post('/api/supervisor/flags/nope/review', {})).status).toBe(404);
  });

  it('demo data can be loaded and removed without touching real records', async () => {
    const seeded = await (await post('/api/supervisor/demo', { today: '2026-11-27' })).json();
    expect(seeded.added).toBeGreaterThan(30);
    const o = await (await fetch(`${base}/api/supervisor/overview?today=2026-11-27`)).json();
    expect(o.centres.filter((c: { demo: boolean }) => c.demo)).toHaveLength(3);
    expect(o.totals.openFlags).toBeGreaterThan(0);
    // Flags in demo data come from the real flag code: facts and reported words only.
    for (const f of o.flags) for (const x of f.flags) expect(x.text).toBe(FLAG_TEXT);
    // One centre has not submitted today; one person was missed last month.
    expect(o.centres.some((c: { today: unknown; demo: boolean }) => c.demo && c.today === null)).toBe(true);
    expect(o.centres.some((c: { missed: number }) => c.missed > 0)).toBe(true);
    const removed = await (await post('/api/supervisor/demo', {}, 'DELETE')).json();
    expect(removed.removed).toBe(seeded.added);
    const after = await (await fetch(`${base}/api/supervisor/overview?today=2026-11-27`)).json();
    expect(after.centres.some((c: { demo: boolean }) => c.demo)).toBe(false);
    expect(after.centres.map((c: { centreId: string }) => c.centreId)).toContain('phone-1');
  });
});
