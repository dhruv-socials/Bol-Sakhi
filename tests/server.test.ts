import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../server/app';

let base = '';
let close: () => void = () => {};
const saved = process.env.ANTHROPIC_API_KEY;

beforeAll(async () => {
  delete process.env.ANTHROPIC_API_KEY;
  const server = createApp().listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  close = () => server.close();
});
afterAll(() => {
  close();
  if (saved !== undefined) process.env.ANTHROPIC_API_KEY = saved;
});

describe('server with no keys', () => {
  it('GET /api/status reports "key not set"', async () => {
    const res = await fetch(`${base}/api/status`);
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ llm: 'key not set' });
  });

  it('POST /api/extract falls back cleanly (client uses rules)', async () => {
    const res = await fetch(`${base}/api/extract`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ transcript: 'attendance 18', mode: 'daily', lang: 'en', today: '2026-11-27' }),
    });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: false, reason: 'key not set' });
  });

  it('rejects malformed requests without crashing', async () => {
    const res = await fetch(`${base}/api/extract`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"mode":"x"}' });
    expect(res.status).toBe(400);
    const broken = await fetch(`${base}/api/extract`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{not json' });
    expect(broken.status).toBe(400);
    expect(await broken.json()).toEqual({ ok: false, reason: 'bad request' });
  });
});

describe('LLM path (injected fake model)', () => {
  it('guards the model output: unspoken numbers are dropped', async () => {
    const app = createApp({ extractor: async () => ({ attendance: 18, hotMeals: 99 }) });
    const server = app.listen(0);
    await new Promise((r) => server.once('listening', r));
    const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/extract`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ transcript: 'attendance 18 hot meals 16', mode: 'daily', lang: 'en', today: '2026-11-27' }),
    });
    const body = await res.json();
    server.close();
    expect(body.ok).toBe(true);
    expect(body.result.fields).toMatchObject({ attendance: 18, hotMeals: null });
    expect(body.result.source).toBe('llm');
  });
});
