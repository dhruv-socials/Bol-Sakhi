/**
 * Per-key sliding-window rate limiter (in-memory, per server instance). On Vercel each warm
 * instance has its own window, so this limits abuse but is not a global quota.
 */
export class SlidingWindowLimiter {
  private hits = new Map<string, number[]>();
  constructor(
    private limit: number,
    private windowMs = 60_000,
    private now: () => number = Date.now,
  ) {}

  /** Record a hit if allowed. */
  check(key: string): { ok: true; remaining: number } | { ok: false; retryAfterMs: number } {
    const t = this.now();
    const cutoff = t - this.windowMs;
    const list = (this.hits.get(key) ?? []).filter((x) => x > cutoff);
    if (list.length >= this.limit) {
      this.hits.set(key, list);
      return { ok: false, retryAfterMs: Math.max(1, list[0] + this.windowMs - t) };
    }
    list.push(t);
    this.hits.set(key, list);
    if (this.hits.size > 5000) this.prune(cutoff);
    return { ok: true, remaining: this.limit - list.length };
  }

  private prune(cutoff: number) {
    for (const [k, v] of this.hits) if (!v.some((x) => x > cutoff)) this.hits.delete(k);
  }
}

type G = typeof globalThis & { __bolsakhiVoiceLimiter?: SlidingWindowLimiter };

export function getVoiceLimiter(limit: number): SlidingWindowLimiter {
  const g = globalThis as G;
  if (!g.__bolsakhiVoiceLimiter) g.__bolsakhiVoiceLimiter = new SlidingWindowLimiter(limit);
  return g.__bolsakhiVoiceLimiter;
}
