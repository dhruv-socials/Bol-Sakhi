"use client";
/**
 * Worker data provider. It shows the cached IndexedDB snapshot first, which works offline.
 * It then revalidates from /api/worker/bootstrap in the background and polls for
 * supervisor updates while the app is visible. It also starts and stops the sync queue.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { WorkerBootstrap } from "@/server/services/worker";
import { clearLocalData, localDb } from "@/lib/offline/db";
import { getSyncState, startSync, subscribeSync, type SyncSnapshot } from "@/lib/offline/sync";

type Status = "loading" | "ready" | "offline-cache" | "signed-out" | "error";

interface Ctx {
  data: WorkerBootstrap | null;
  status: Status;
  sync: SyncSnapshot;
  refresh: () => Promise<void>;
  fetchedAt: number | null;
}

const WorkerCtx = createContext<Ctx | null>(null);
const LAST_USER = "bolsakhi:lastUser";
const SW_WARMED = "bolsakhi:swWarmed";
const FETCH_TIMEOUT_MS = 8000;
const POLL_MS = 60_000;
/** Refocusing the app refreshes only when the data is older than this. */
const STALE_MS = 15_000;

type Fetched =
  | { kind: "fresh"; data: WorkerBootstrap; same: boolean }
  | { kind: "signed-out" }
  | { kind: "failed"; cached?: { userId: string; data: WorkerBootstrap; fetchedAt: number } }
  | { kind: "aborted" };

/** Payload identity without the per-request timestamp, so unchanged polls are no-ops. */
function fingerprint(data: WorkerBootstrap) {
  const { generatedAt: _ignored, ...rest } = data;
  void _ignored;
  return JSON.stringify(rest);
}

async function readCache() {
  const uid = localStorage.getItem(LAST_USER);
  if (!uid) return undefined;
  const row = await localDb().snapshots.get(uid).catch(() => undefined);
  return row ? { userId: row.userId, data: row.data as WorkerBootstrap, fetchedAt: row.fetchedAt } : undefined;
}

/** Fingerprint of the hashed build assets on this page: changes with every deploy. */
function buildKey() {
  return [...document.querySelectorAll<HTMLScriptElement>('script[src*="/_next/static/"]')].map((s) => s.src).sort().join("|");
}

export function WorkerDataProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<WorkerBootstrap | null>(null);
  const [status, setStatus] = useState<Status>("loading");
  const [fetchedAt, setFetchedAt] = useState<number | null>(null);
  const [sync, setSync] = useState<SyncSnapshot>(getSyncState());
  const connection = useRef<{ id: string; stop: () => void } | null>(null);
  const lifecycle = useRef<AbortController | null>(null);
  const lastPrint = useRef<string | null>(null);
  const lastFetch = useRef(0);
  const inflight = useRef<Promise<void> | null>(null);

  const connect = useCallback((id: string) => {
    if (connection.current?.id === id) return;
    connection.current?.stop();
    connection.current = { id, stop: startSync(id) };
  }, []);

  /** Network read with a timeout. Never touches React state. */
  const fetchFresh = useCallback(async (signal: AbortSignal): Promise<Fetched> => {
    const timeout = new AbortController();
    const abort = () => timeout.abort();
    signal.addEventListener("abort", abort);
    const timer = setTimeout(abort, FETCH_TIMEOUT_MS);
    try {
      const res = await fetch("/api/worker/bootstrap", { credentials: "same-origin", cache: "no-store", signal: timeout.signal });
      if (res.status === 401 || res.status === 403) return { kind: "signed-out" };
      if (!res.ok) throw new Error(String(res.status));
      const { data: fresh } = (await res.json()) as { data: WorkerBootstrap };
      if (signal.aborted) return { kind: "aborted" };
      const prev = localStorage.getItem(LAST_USER);
      if (prev && prev !== fresh.me.id) await clearLocalData(fresh.me.id); // account switched on this device
      localStorage.setItem(LAST_USER, fresh.me.id);
      const print = fingerprint(fresh);
      const same = print === lastPrint.current;
      if (!same) {
        lastPrint.current = print;
        await localDb().snapshots.put({ userId: fresh.me.id, data: fresh, fetchedAt: Date.now() }).catch(() => undefined);
      }
      return { kind: "fresh", data: fresh, same };
    } catch {
      if (signal.aborted) return { kind: "aborted" };
      return { kind: "failed", cached: await readCache() };
    } finally {
      clearTimeout(timer);
      signal.removeEventListener("abort", abort);
    }
  }, []);

  const apply = useCallback((result: Fetched) => {
    if (lifecycle.current?.signal.aborted || result.kind === "aborted") return;
    if (result.kind === "signed-out") {
      connection.current?.stop();
      connection.current = null;
      lastPrint.current = null;
      setData(null);
      setStatus("signed-out");
      return;
    }
    if (result.kind === "fresh") {
      lastFetch.current = Date.now();
      if (getSyncState().authRequired && connection.current?.id === result.data.me.id) {
        connection.current.stop();
        connection.current = null;
      }
      connect(result.data.me.id);
      if (!result.same) {
        setData(result.data);
        setFetchedAt(Date.now());
      }
      setStatus("ready");
      return;
    }
    if (result.cached) {
      connect(result.cached.userId);
      setData((current) => current ?? result.cached!.data);
      setFetchedAt((current) => current ?? result.cached!.fetchedAt);
      setStatus("offline-cache");
    } else {
      setStatus((previous) => previous === "signed-out" ? previous : "error");
    }
  }, [connect]);

  const refresh = useCallback(() => {
    const signal = lifecycle.current?.signal;
    if (!signal || signal.aborted) return Promise.resolve();
    // Coalesce overlapping refreshes (poll + focus + sync) into one request.
    inflight.current ??= fetchFresh(signal).then(apply).finally(() => { inflight.current = null; });
    return inflight.current;
  }, [apply, fetchFresh]);

  useEffect(() => {
    const controller = new AbortController();
    lifecycle.current = controller;

    // 1. Paint the last snapshot immediately; 2. revalidate in the background.
    void readCache().then((cached) => {
      if (controller.signal.aborted || !cached) return;
      lastPrint.current ??= fingerprint(cached.data);
      setData((current) => current ?? cached.data);
      setFetchedAt((current) => current ?? cached.fetchedAt);
    });
    void fetchFresh(controller.signal).then(apply);

    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      void navigator.serviceWorker.register("/sw.js").then((registration) => {
        // Cache the offline app shell once per deploy, not on every page load.
        const key = buildKey();
        if (key && localStorage.getItem(SW_WARMED) !== key) {
          registration.active?.postMessage("warm");
          localStorage.setItem(SW_WARMED, key);
        }
      }).catch(() => undefined);
    }

    let lastSyncAt = getSyncState().lastSyncAt;
    const unsub = subscribeSync((s) => {
      setSync(s);
      // A successful sync changed server data: pick it up once.
      if (s.lastSyncAt && s.lastSyncAt !== lastSyncAt) {
        lastSyncAt = s.lastSyncAt;
        void refresh();
      }
    });

    const reconnect = () => { void refresh(); };
    const onVisible = () => {
      if (document.visibilityState === "visible" && Date.now() - lastFetch.current > STALE_MS) void refresh();
    };
    const poll = setInterval(() => {
      if (document.visibilityState === "visible" && navigator.onLine) void refresh();
    }, POLL_MS);
    window.addEventListener("online", reconnect);
    window.addEventListener("focus", onVisible);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      controller.abort();
      clearInterval(poll);
      connection.current?.stop();
      connection.current = null;
      window.removeEventListener("online", reconnect);
      window.removeEventListener("focus", onVisible);
      document.removeEventListener("visibilitychange", onVisible);
      unsub();
    };
  }, [apply, fetchFresh, refresh]);

  const value = useMemo(() => ({ data, status, sync, refresh, fetchedAt }), [data, status, sync, refresh, fetchedAt]);
  return <WorkerCtx.Provider value={value}>{children}</WorkerCtx.Provider>;
}

export function useWorker() {
  const c = useContext(WorkerCtx);
  if (!c) throw new Error("useWorker outside WorkerDataProvider");
  return c;
}

export async function signOutEverywhere() {
  await fetch("/api/auth/sign-out", { method: "POST", credentials: "same-origin" }).catch(() => {});
  localStorage.removeItem(LAST_USER);
  await clearLocalData();
  await localDb().queue.where("status").equals("done").delete();
  if ("serviceWorker" in navigator) navigator.serviceWorker.controller?.postMessage("clear");
}
