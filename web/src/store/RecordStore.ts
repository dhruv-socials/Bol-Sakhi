/**
 * Local record storage: the phone is the source of truth. Sync sends copies to the demo
 * server (never to Poshan Tracker) and brings supervisor reviews back.
 */
import type { FlagReview, StoredRecord } from '../types';

export interface ReviewUpdate {
  recordId: string;
  flagIndex: number;
  review: FlagReview;
}

export interface RecordStore {
  list(): StoredRecord[];
  add(r: Omit<StoredRecord, 'id' | 'createdAt' | 'status' | 'syncedAt'> & Partial<Pick<StoredRecord, 'createdAt'>>): StoredRecord;
  /** Marks every unsynced record "Synced (simulated)". Returns how many changed. */
  markAllSynced(now?: Date): number;
  /** Marks the given records synced. Returns how many changed. */
  markSynced(ids: string[], now?: Date): number;
  /** Copies supervisor reviews onto local flags. Returns how many flags changed. */
  applyReviews(updates: ReviewUpdate[]): number;
  subscribe(fn: () => void): () => void;
}

function newId(): string {
  const c = globalThis.crypto;
  return c && 'randomUUID' in c ? c.randomUUID() : `r_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

abstract class BaseStore implements RecordStore {
  private listeners = new Set<() => void>();
  protected abstract read(): StoredRecord[];
  protected abstract write(records: StoredRecord[]): void;

  private cache: StoredRecord[] | null = null;

  /** Newest first. Returns the same array until something changes (safe for useSyncExternalStore). */
  list(): StoredRecord[] {
    if (!this.cache) this.cache = this.read().sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return this.cache;
  }

  add(r: Parameters<RecordStore['add']>[0]): StoredRecord {
    const rec: StoredRecord = { ...r, id: newId(), createdAt: r.createdAt ?? new Date().toISOString(), status: 'local', syncedAt: null };
    this.write([...this.read(), rec]);
    this.emit();
    return rec;
  }

  markAllSynced(now: Date = new Date()): number {
    return this.markSynced(this.read().map((r) => r.id), now);
  }

  markSynced(ids: string[], now: Date = new Date()): number {
    const want = new Set(ids);
    const records = this.read();
    let n = 0;
    for (const r of records) if (want.has(r.id) && r.status !== 'synced') { r.status = 'synced'; r.syncedAt = now.toISOString(); n++; }
    if (n) { this.write(records); this.emit(); }
    return n;
  }

  applyReviews(updates: ReviewUpdate[]): number {
    if (!updates.length) return 0;
    const records = this.read();
    let n = 0;
    for (const u of updates) {
      const flag = records.find((r) => r.id === u.recordId)?.flags[u.flagIndex];
      if (flag && flag.review?.reviewedAt !== u.review.reviewedAt) { flag.review = u.review; n++; }
    }
    if (n) { this.write(records); this.emit(); }
    return n;
  }

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => { this.listeners.delete(fn); };
  };

  private emit() {
    this.cache = null;
    this.listeners.forEach((f) => f());
  }
}

export class MemoryRecordStore extends BaseStore {
  private records: StoredRecord[] = [];
  protected read() { return this.records.map((r) => ({ ...r })); }
  protected write(records: StoredRecord[]) { this.records = records.map((r) => ({ ...r })); }
}

const KEY = 'bolsakhi.records.v1';

export class LocalStorageRecordStore extends BaseStore {
  private fallback: StoredRecord[] = [];
  protected read(): StoredRecord[] {
    try {
      const raw = localStorage.getItem(KEY);
      return raw ? (JSON.parse(raw) as StoredRecord[]) : [];
    } catch {
      return this.fallback.map((r) => ({ ...r }));
    }
  }
  protected write(records: StoredRecord[]) {
    this.fallback = records;
    try { localStorage.setItem(KEY, JSON.stringify(records)); } catch { /* private mode: keep in memory */ }
  }
}
