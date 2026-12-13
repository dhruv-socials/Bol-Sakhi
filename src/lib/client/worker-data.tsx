"use client";
/**
 * Worker data provider: serves the cached IndexedDB snapshot instantly (works offline),
 * refreshes from /api/worker/bootstrap when online, polls for supervisor updates,
 * and owns the sync queue lifecycle.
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

export function WorkerDataProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<WorkerBootstrap | null>(null);
  const [status, setStatus] = useState<Status>("loading");
  const [fetchedAt, setFetchedAt] = useState<number | null>(null);
  const [sync, setSync] = useState<SyncSnapshot>(getSyncState());
  const connection = useRef<{ id: string; stop: () => void } | null>(null);
  const lifecycle = useRef<AbortController | null>(null);

  const connect = useCallback((id: string) => {
    if (connection.current?.id === id) return;
    connection.current?.stop();
    connection.current = { id, stop: startSync(id) };
  }, []);

  const refresh = useCallback(async () => {
    const signal = lifecycle.current?.signal;
    if (!signal || signal.aborted) return;
    try {
      const res = await fetch("/api/worker/bootstrap", { credentials: "same-origin", cache: "no-store", signal });
      if (res.status === 401 || res.status === 403) {
        connection.current?.stop();
        connection.current = null;
        setData(null);
        setStatus("signed-out");
        return;
      }
      if (!res.ok) throw new Error(String(res.status));
      const { data: fresh } = (await res.json()) as { data: WorkerBootstrap };
      if (signal.aborted) return;
      const prev = localStorage.getItem(LAST_USER);
      if (prev && prev !== fresh.me.id) await clearLocalData(fresh.me.id); // account switched on this device
      localStorage.setItem(LAST_USER, fresh.me.id);
      await localDb().snapshots.put({ userId: fresh.me.id, data: fresh, fetchedAt: Date.now() }).catch(() => undefined);
      if (signal.aborted) return;
      if (getSyncState().authRequired && connection.current?.id === fresh.me.id) {
        connection.current.stop();
        connection.current = null;
      }
      connect(fresh.me.id);
      setData(fresh);
      setFetchedAt(Date.now());
      setStatus("ready");
    } catch {
      if (signal.aborted) return;
      const uid = localStorage.getItem(LAST_USER);
      const cached = uid ? await localDb().snapshots.get(uid).catch(() => undefined) : undefined;
      if (signal.aborted) return;
      if (cached) {
        connect(cached.userId);
        setData(cached.data as WorkerBootstrap);
        setFetchedAt(cached.fetchedAt);
        setStatus("offline-cache");
      } else {
        setStatus((previous) => previous === "signed-out" ? previous : "error");
      }
    }
  }, [connect]);

  useEffect(() => {
    const controller = new AbortController();
    lifecycle.current = controller;
    void refresh();
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      void navigator.serviceWorker.register("/sw.js").then((registration) => {
        registration.active?.postMessage("warm");
      }).catch(() => undefined);
    }
    const unsub = subscribeSync((s) => {
      setSync(s);
    });
    const reconnect = () => { void refresh(); };
    window.addEventListener("online", reconnect);
    return () => {
      controller.abort();
      connection.current?.stop();
      connection.current = null;
      window.removeEventListener("online", reconnect);
      unsub();
    };
  }, [refresh]);

  // Poll for supervisor updates while visible; refresh after successful syncs.
  useEffect(() => {
    const id = setInterval(() => {
      if (document.visibilityState === "visible" && navigator.onLine) void refresh();
    }, 20000);
    return () => clearInterval(id);
  }, [refresh]);
  useEffect(() => {
    if (sync.lastSyncAt) void refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sync.lastSyncAt]);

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
