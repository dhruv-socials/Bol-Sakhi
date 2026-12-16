"use client";
/**
 * Durable sync queue. Every write (online or offline) is enqueued first, then flushed to /api/ops.
 * - The client generates clientOpId, so the server ignores duplicates from retries and lost responses.
 * - Exponential backoff with jitter, manual retry, and automatic retry on `online`.
 * - Conflicts and rejections stay as "needs_attention" with the server's explanation. They are never dropped.
 * - A 401 pauses the queue until the worker signs in again. Pending work is kept.
 */
import { localDb, type QueuedOp } from "./db";
import type { ClientOp, OpResult } from "@/lib/api/ops";

type Listener = (s: SyncSnapshot) => void;
export interface SyncSnapshot {
  pending: number;
  failed: number;
  needsAttention: number;
  syncing: boolean;
  online: boolean;
  authRequired: boolean;
  lastSyncAt?: number;
  lastError?: string;
}

const listeners = new Set<Listener>();
let state: SyncSnapshot = { pending: 0, failed: 0, needsAttention: 0, syncing: false, online: true, authRequired: false };
let flushing: Promise<void> | null = null;
let currentUser: string | null = null;
let activeSync: symbol | undefined;
let timer: ReturnType<typeof setTimeout> | null = null;

function emit(patch: Partial<SyncSnapshot>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l(state));
}

export function subscribeSync(l: Listener) {
  listeners.add(l);
  l(state);
  return () => listeners.delete(l);
}
export const getSyncState = () => state;

async function recount() {
  const user = currentUser;
  if (!user) return;
  const rows = await localDb().queue.where("userId").equals(user).toArray();
  if (user !== currentUser) return;
  emit({
    pending: rows.filter((r) => r.status === "pending" || r.status === "syncing").length,
    failed: rows.filter((r) => r.status === "failed").length,
    needsAttention: rows.filter((r) => r.status === "needs_attention").length,
  });
}

export function startSync(userId: string) {
  const owner = Symbol();
  activeSync = owner;
  currentUser = userId;
  emit({ authRequired: false, pending: 0, failed: 0, needsAttention: 0, lastError: undefined });
  if (typeof window !== "undefined") {
    emit({ online: navigator.onLine });
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
  }
  void recount().then(() => flush()).catch(() => emit({ lastError: "Local sync storage is unavailable" }));
  return () => {
    if (activeSync !== owner) return;
    activeSync = undefined;
    currentUser = null;
    window.removeEventListener("online", onOnline);
    window.removeEventListener("offline", onOffline);
    if (timer) clearTimeout(timer);
  };
}

function onOnline() {
  emit({ online: true });
  void flush({ force: true });
}
function onOffline() {
  emit({ online: false });
}

export async function enqueue(op: ClientOp, label: string): Promise<QueuedOp> {
  const user = currentUser;
  if (!user) throw new Error("Sync not started");
  const now = Date.now();
  const db = localDb();
  const row: QueuedOp = {
    clientOpId: op.clientOpId,
    userId: user,
    op,
    status: "pending",
    attempts: 0,
    nextAttemptAt: now,
    label,
    createdAt: now,
    updatedAt: now,
  };
  const saved = await db.transaction("rw", db.queue, async () => {
    const existing = await db.queue.get(op.clientOpId);
    if (existing && existing.userId !== user) throw new Error("This record belongs to another account");
    if (existing && existing.status !== "needs_attention") return existing;
    await db.queue.put(row);
    return row;
  });
  await recount();
  return saved;
}

/** Enqueue and try to deliver right away; resolves with the server result or `queued` when offline. */
export async function submit(op: ClientOp, label: string): Promise<{ queued: boolean; result?: OpResult }> {
  await enqueue(op, label);
  // Deliver this op on its own, right after any flush already running. Older failed
  // ops are never sent ahead of it. They keep retrying in the background.
  await flush({ only: [op.clientOpId] });
  const row = await localDb().queue.get(op.clientOpId);
  if (row?.result) return { queued: false, result: row.result };
  return { queued: true };
}

const backoff = (attempts: number) => Math.min(60_000, 1500 * 2 ** attempts) * (0.75 + Math.random() * 0.5);

const BATCH = 5;

export function flush(opts: { force?: boolean; only?: string[] } = {}): Promise<void> {
  if (flushing) return opts.only ? flushing.then(() => flush(opts)) : flushing;
  flushing = (async () => {
    const user = currentUser;
    if (!user || state.authRequired) return;
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      emit({ online: false });
      return;
    }
    const db = localDb();
    const now = Date.now();
    const due = (await db.queue.where("userId").equals(user).toArray())
      .filter((r) => (r.status === "pending" || r.status === "failed" || r.status === "syncing")
        && (opts.only ? opts.only.includes(r.clientOpId) : opts.force || r.nextAttemptAt <= now))
      .sort((a, b) => a.createdAt - b.createdAt)
      .slice(0, BATCH);
    if (!due.length || user !== currentUser) return;
    emit({ syncing: true });
    await db.queue.bulkPut(due.map((r) => ({ ...r, status: "syncing" as const, updatedAt: now })));
    try {
      const res = await fetch("/api/ops", {
        method: "POST",
        headers: { "content-type": "application/json", "x-bol-sakhi-worker": user },
        body: JSON.stringify({ ops: due.map((r) => r.op) }),
        credentials: "same-origin",
        signal: AbortSignal.timeout(10_000),
      });
      if (res.status === 401) {
        await db.queue.bulkPut(due.map((r) => ({ ...r, status: "pending" as const })));
        if (user === currentUser) emit({ authRequired: true, lastError: "Sign in again to sync" });
        return;
      }
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body?.message ?? `Server error ${res.status}`);
      }
      const { results } = (await res.json()) as { results: OpResult[] };
      const byId = new Map(results.map((r) => [r.clientOpId, r]));
      await db.queue.bulkPut(
        due.map((r) => {
          const result = byId.get(r.clientOpId);
          if (!result) return { ...r, status: "failed" as const, attempts: r.attempts + 1, nextAttemptAt: Date.now() + backoff(r.attempts) };
          const ok = result.status === "applied" || result.status === "duplicate";
          return {
            ...r,
            result,
            status: ok ? ("done" as const) : ("needs_attention" as const),
            lastError: ok ? undefined : result.error,
            attempts: r.attempts + 1,
            updatedAt: Date.now(),
          };
        }),
      );
      if (user === currentUser) emit({ lastSyncAt: Date.now(), lastError: undefined, authRequired: false });
      // Keep completed ops briefly for the history screen, then prune.
      const cutoff = Date.now() - 24 * 3600_000;
      await db.queue.where("status").equals("done").and((r) => r.updatedAt < cutoff).delete();
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Network error";
      await db.queue.bulkPut(
        due.map((r) => ({ ...r, status: "failed" as const, attempts: r.attempts + 1, nextAttemptAt: Date.now() + backoff(r.attempts), lastError: { code: "network", message: msg } })),
      );
      if (user === currentUser) emit({ lastError: msg });
    } finally {
      emit({ syncing: false });
      await recount();
      scheduleNext();
    }
  })().finally(() => {
    flushing = null;
  });
  return flushing;
}

async function scheduleNext() {
  if (timer) clearTimeout(timer);
  if (!currentUser || state.authRequired || !state.online) return;
  const rows = await localDb().queue.where("userId").equals(currentUser).toArray();
  const next = rows.filter((r) => r.status === "failed" || r.status === "pending").map((r) => r.nextAttemptAt);
  if (!next.length) return;
  const wait = Math.max(1000, Math.min(...next) - Date.now());
  timer = setTimeout(() => void flush(), wait);
}

export async function retryAll() {
  if (!currentUser) return;
  const db = localDb();
  const rows = await db.queue.where("userId").equals(currentUser).toArray();
  await db.queue.bulkPut(rows.filter((r) => r.status === "failed").map((r) => ({ ...r, status: "pending" as const, nextAttemptAt: Date.now() })));
  await flush({ force: true });
}

export async function dismissOp(clientOpId: string) {
  await localDb().queue.delete(clientOpId);
  await recount();
}

export async function listQueue(userId: string) {
  return (await localDb().queue.where("userId").equals(userId).toArray()).sort((a, b) => b.createdAt - a.createdAt);
}
