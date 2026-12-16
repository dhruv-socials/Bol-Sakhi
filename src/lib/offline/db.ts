"use client";
/**
 * Local IndexedDB (Dexie). Holds ONLY what a signed-in worker needs offline:
 * their cached bootstrap snapshot, unfinished drafts and the durable sync queue.
 * Everything is keyed by userId and wiped on sign-out / account switch.
 */
import Dexie, { type Table } from "dexie";
import type { ClientOp, OpResult } from "@/lib/api/ops";
import type { Draft } from "@/lib/domain/types";

export type QueueStatus = "pending" | "syncing" | "failed" | "needs_attention" | "done";

export interface QueuedOp {
  clientOpId: string;
  userId: string;
  op: ClientOp;
  status: QueueStatus;
  attempts: number;
  nextAttemptAt: number;
  lastError?: { code: string; message: string; details?: unknown };
  result?: OpResult;
  /** Readable summary for the sync screen (e.g. "Daily record · 28 / 26"). */
  label: string;
  createdAt: number;
  updatedAt: number;
}

export interface CachedSnapshot {
  userId: string;
  data: unknown; // WorkerBootstrap JSON
  fetchedAt: number;
}

export interface StoredDraft {
  id: string;
  userId: string;
  draft: Draft;
  taskId?: string;
  flowState: string;
  updatedAt: number;
}

export interface MetaRow {
  key: string;
  value: unknown;
}

class BolSakhiDB extends Dexie {
  queue!: Table<QueuedOp, string>;
  snapshots!: Table<CachedSnapshot, string>;
  drafts!: Table<StoredDraft, string>;
  meta!: Table<MetaRow, string>;
  constructor() {
    super("bolsakhi");
    this.version(1).stores({
      queue: "clientOpId, userId, status, nextAttemptAt, createdAt",
      snapshots: "userId",
      drafts: "id, userId, updatedAt",
      meta: "key",
    });
  }
}

let _db: BolSakhiDB | null = null;
export function localDb(): BolSakhiDB {
  if (!_db) _db = new BolSakhiDB();
  return _db;
}

/** Remove every cached record belonging to anyone other than `keepUserId` (or everyone). */
export async function clearLocalData(keepUserId?: string) {
  const db = localDb();
  await db.transaction("rw", [db.snapshots, db.drafts, db.meta], async () => {
    if (keepUserId) {
      await db.snapshots.where("userId").notEqual(keepUserId).delete();
      await db.drafts.where("userId").notEqual(keepUserId).delete();
    } else {
      await db.snapshots.clear();
      await db.drafts.clear();
      await db.meta.clear();
    }
  });
}

export async function getMeta<T>(key: string): Promise<T | undefined> {
  return (await localDb().meta.get(key))?.value as T | undefined;
}
export async function setMeta(key: string, value: unknown) {
  await localDb().meta.put({ key, value });
}
