"use client";
import { useCallback, useEffect, useRef, useState } from "react";

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string, public details?: unknown) {
    super(message);
  }
}

export async function api<T>(url: string, init?: RequestInit & { json?: unknown }): Promise<T> {
  const res = await fetch(url, {
    ...init,
    credentials: "same-origin",
    headers: { ...(init?.json !== undefined ? { "content-type": "application/json" } : {}), ...init?.headers },
    body: init?.json !== undefined ? JSON.stringify(init.json) : init?.body,
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || body?.ok === false) throw new ApiError(res.status, body?.error ?? "error", body?.message ?? `Request failed (${res.status})`, body?.details);
  return (body?.data ?? body) as T;
}

/** Tiny polling fetch hook: lightweight live updates without websockets. */
export function useApi<T>(url: string | null, opts: { pollMs?: number } = {}) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [loading, setLoading] = useState(!!url);
  const alive = useRef(true);
  const load = useCallback(async () => {
    if (!url) return;
    try {
      const d = await api<T>(url);
      if (alive.current) { setData(d); setError(null); }
    } catch (e) {
      if (alive.current) setError(e instanceof ApiError ? e : new ApiError(0, "network", "You appear to be offline"));
    } finally {
      if (alive.current) setLoading(false);
    }
  }, [url]);
  useEffect(() => {
    alive.current = true;
    setLoading(!!url);
    void load();
    if (!opts.pollMs) return () => { alive.current = false; };
    const id = setInterval(() => { if (document.visibilityState === "visible") void load(); }, opts.pollMs);
    const onFocus = () => void load();
    window.addEventListener("focus", onFocus);
    return () => { alive.current = false; clearInterval(id); window.removeEventListener("focus", onFocus); };
  }, [load, opts.pollMs, url]);
  return { data, error, loading, reload: load, setData };
}
