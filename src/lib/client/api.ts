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

type Loaded<T> = { ok: true; data: T } | { ok: false; error: ApiError };

async function fetchOnce<T>(url: string): Promise<Loaded<T>> {
  try {
    return { ok: true, data: await api<T>(url) };
  } catch (e) {
    return { ok: false, error: e instanceof ApiError ? e : new ApiError(0, "network", "You appear to be offline") };
  }
}

/** Tiny polling fetch hook: lightweight live updates without websockets. */
export function useApi<T>(url: string | null, opts: { pollMs?: number } = {}) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [loading, setLoading] = useState(!!url);
  const alive = useRef(true);
  // A new URL starts loading again (adjusting state during render, not in an effect).
  const [loadingUrl, setLoadingUrl] = useState(url);
  if (loadingUrl !== url) {
    setLoadingUrl(url);
    setLoading(!!url);
  }
  const apply = useCallback((result: Loaded<T>) => {
    if (!alive.current) return;
    if (result.ok) { setData(result.data); setError(null); } else setError(result.error);
    setLoading(false);
  }, []);
  const load = useCallback(async () => {
    if (!url) return;
    apply(await fetchOnce<T>(url));
  }, [url, apply]);
  useEffect(() => {
    alive.current = true;
    if (!url) return () => { alive.current = false; };
    const run = () => { void fetchOnce<T>(url).then(apply); };
    run();
    if (!opts.pollMs) return () => { alive.current = false; };
    const id = setInterval(() => { if (document.visibilityState === "visible") run(); }, opts.pollMs);
    window.addEventListener("focus", run);
    return () => { alive.current = false; clearInterval(id); window.removeEventListener("focus", run); };
  }, [apply, opts.pollMs, url]);
  return { data, error, loading, reload: load, setData };
}
