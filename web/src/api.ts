/** Calls to the small backend. Every call has a fallback; nothing here may crash the app. */
import type { CentreProfile, DailyExtraction, Lang, StoredRecord, VisitExtraction } from './types';
import type { KnownBeneficiary } from './extract/rules';
import type { RecordStore, ReviewUpdate } from './store/RecordStore';

export type LlmStatus = 'key not set' | 'ready' | 'unreachable';

export async function fetchStatus(): Promise<LlmStatus> {
  try {
    const res = await fetch('/api/status', { cache: 'no-store' });
    if (!res.ok) return 'unreachable';
    const body = (await res.json()) as { llm?: string };
    return body.llm === 'ready' ? 'ready' : 'key not set';
  } catch {
    return 'unreachable';
  }
}

export async function extractRemote(
  transcript: string, mode: 'daily' | 'visit', lang: Lang, today: string, known: KnownBeneficiary[], timeoutMs = 9000,
): Promise<DailyExtraction | VisitExtraction | null> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch('/api/extract', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ transcript, mode, lang, today, knownNames: known.map((k) => k.name) }),
      signal: ctrl.signal,
    });
    if (!res.ok) return null;
    const body = (await res.json()) as { ok: boolean; result?: DailyExtraction | VisitExtraction };
    return body.ok && body.result ? body.result : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

// ── Demo sync ───────────────────────────────────────────────────────────────────

export type SyncResult =
  | { ok: true; synced: number; reviewed: number }
  | { ok: false; reason: 'offline' | 'error' };

/**
 * Sends unsynced records to the demo server and pulls back supervisor reviews.
 * Records stay on the phone either way; a failure just leaves them queued.
 */
export async function syncRecords(
  store: RecordStore, centre: CentreProfile, opts: { pullOnly?: boolean; timeoutMs?: number } = {},
): Promise<SyncResult> {
  const timeoutMs = opts.timeoutMs ?? 15000;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return { ok: false, reason: 'offline' };
  // pullOnly: just fetch supervisor reviews; pushing records stays her choice (Sync button / back online).
  const pending = opts.pullOnly ? [] : store.list().filter((r) => r.status !== 'synced');
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch('/api/sync', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ centre, records: pending }),
      signal: ctrl.signal,
    });
    if (!res.ok) return { ok: false, reason: 'error' };
    const body = (await res.json()) as { ok: boolean; syncedIds?: string[]; reviews?: ReviewUpdate[] };
    if (!body.ok) return { ok: false, reason: 'error' };
    const synced = store.markSynced(body.syncedIds ?? []);
    const reviewed = store.applyReviews(body.reviews ?? []);
    return { ok: true, synced, reviewed };
  } catch {
    return { ok: false, reason: typeof navigator !== 'undefined' && navigator.onLine === false ? 'offline' : 'error' };
  } finally {
    clearTimeout(timer);
  }
}

// ── Supervisor console ──────────────────────────────────────────────────────────

export interface CentreSummary {
  centreId: string;
  centreName: string;
  workerName: string;
  lastSyncAt: string;
  demo: boolean;
  today: { attendance: number | null; hotMeals: number | null } | null;
  people: number;
  visitsThisMonth: number;
  due: number;
  missed: number;
  openFlags: number;
  reviewedFlags: number;
}

export type QueueRecord = StoredRecord & { centreId: string; centreName?: string; open: boolean };

export interface Overview {
  today: string;
  totals: { centres: number; submittedToday: number; openFlags: number; visitsThisMonth: number };
  centres: CentreSummary[];
  flags: QueueRecord[];
}

async function json<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { ...init, headers: { 'content-type': 'application/json', ...(init?.headers ?? {}) } });
  if (!res.ok) throw new Error(`${res.status}`);
  return (await res.json()) as T;
}

export const supervisorApi = {
  overview: (today: string) => json<Overview & { ok: true }>(`/api/supervisor/overview?today=${today}`),
  records: (centre: string) => json<{ ok: true; records: QueueRecord[] }>(`/api/supervisor/records?centre=${encodeURIComponent(centre)}`),
  review: (recordId: string, note: string) =>
    json<{ ok: true }>(`/api/supervisor/flags/${encodeURIComponent(recordId)}/review`, { method: 'POST', body: JSON.stringify(note ? { note } : {}) }),
  seedDemo: (today: string) => json<{ ok: true; added: number }>('/api/supervisor/demo', { method: 'POST', body: JSON.stringify({ today }) }),
  removeDemo: () => json<{ ok: true; removed: number }>('/api/supervisor/demo', { method: 'DELETE' }),
};
