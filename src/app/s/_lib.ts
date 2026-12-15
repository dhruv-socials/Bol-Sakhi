"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api, ApiError } from "@/lib/client/api";
import type * as Supervisor from "@/server/services/supervisor";
import type { recordDetail } from "@/server/services/worker";

type Json<T> = T extends Date ? string : T extends object ? { [K in keyof T]: Json<T[K]> } : T;
type Result<T extends (...args: never[]) => unknown> = Json<Awaited<ReturnType<T>>>;

export type Centre = Result<typeof Supervisor.listCentres>[number];
export type Worker = Result<typeof Supervisor.listWorkers>[number];
export type Beneficiary = Result<typeof Supervisor.listBeneficiaries>[number];
export type BeneficiaryHistory = Result<typeof Supervisor.beneficiaryHistory>;
export type Task = Result<typeof Supervisor.listTasks>[number];
export type Dashboard = Result<typeof Supervisor.dashboard>;
export type Queue = Result<typeof Supervisor.reviewQueue>;
export type RecordData = Result<typeof recordDetail>;

export function endpoint(path: string, filters: Record<string, string> = {}) {
  const params = new URLSearchParams(Object.entries(filters).filter(([, value]) => value));
  return params.size ? `${path}?${params}` : path;
}

export function requestError(error: unknown) {
  return error instanceof ApiError ? error : new ApiError(0, "network", "Could not connect. Check your connection and try again.");
}

function fetchJson<T>(url: string, signal: AbortSignal) {
  return api<T>(url, { signal, cache: "no-store" });
}

// Track which URL produced a result and abort replaced requests when filters change.
export function useResource<T>(url: string | null, pollMs?: number, fetchData = fetchJson<T>) {
  const [result, setResult] = useState<{ url: string; revision: number; data: T | null; error: ApiError | null }>();
  const [revision, setRevision] = useState(0);
  const reload = useCallback(() => setRevision((value) => value + 1), []);

  useEffect(() => {
    if (!url) return;
    const controller = new AbortController();
    let latest = 0;
    async function load(path: string) {
      const id = ++latest;
      try {
        const data = await fetchData(path, controller.signal);
        if (!controller.signal.aborted && id === latest) setResult({ url: path, revision, data, error: null });
      } catch (error) {
        if (!controller.signal.aborted && id === latest) setResult({ url: path, revision, data: null, error: requestError(error) });
      }
    }
    void load(url);
    const interval = pollMs ? window.setInterval(() => {
      if (document.visibilityState === "visible") void load(url);
    }, pollMs) : undefined;
    return () => {
      controller.abort();
      window.clearInterval(interval);
    };
  }, [url, revision, pollMs, fetchData]);

  const current = result?.url === url ? result : undefined;
  return { data: current?.data ?? null, error: current?.error ?? null, loading: Boolean(url && !current), refreshing: Boolean(current && current.revision !== revision), reload };
}

export function useMutation() {
  const active = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  async function run<T>(request: () => Promise<T>, onSuccess: (value: T) => void) {
    if (active.current) return;
    active.current = true;
    setBusy(true);
    setError(null);
    try {
      onSuccess(await request());
    } catch (failure) {
      setError(requestError(failure));
    } finally {
      active.current = false;
      setBusy(false);
    }
  }
  return { busy, error, run };
}

export const humanize = (value: string) => value.replaceAll("_", " ").replace(/^./, (letter) => letter.toUpperCase());

export function centreLabel(centres: Centre[], id: string) {
  return centres.find((centre) => centre.id === id)?.code ?? "Centre";
}

export function recordLink(kind: string, id: string) {
  return `/s/reviews/${kind}/${encodeURIComponent(id)}`;
}

export function concernLabel(concern: { kind: string; detail: Record<string, unknown> }) {
  if (concern.kind === "weight_decrease" && typeof concern.detail.dropKg === "number") {
    return `Weight ${concern.detail.dropKg} kg lower than previous visit`;
  }
  if (concern.kind === "worker_reported" && Array.isArray(concern.detail.observations)) {
    return `Worker reported ${concern.detail.observations.map(String).map((value) => value.replaceAll("_", " ")).join(", ")}`;
  }
  return humanize(concern.kind);
}
