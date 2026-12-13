/** Per-provider circuit breaker + in-memory health metrics (per server instance). */
import type { ProviderErrorKind, ProviderHealth, ProviderId } from "@/lib/voice/types";
import type { Layer } from "./simulation";

export interface ProviderEvent {
  provider: ProviderId;
  layer: Layer;
  ok: boolean;
  errorKind?: ProviderErrorKind;
  latencyMs: number;
  simulated?: boolean;
}

export type ProviderEventSink = (e: ProviderEvent) => void;

interface Entry {
  id: ProviderId;
  layer: Layer;
  model: string;
  configured: boolean;
  consecutiveFailures: number;
  openedAt?: number;
  /** A half-open probe is in flight; other requests skip this provider until it resolves. */
  probing: boolean;
  lastSuccessAt?: number;
  lastErrorAt?: number;
  lastErrorKind?: ProviderErrorKind;
  latencies: number[];
  requests: number;
  failures: number;
}

const LATENCY_WINDOW = 50;

export class HealthRegistry {
  private entries = new Map<string, Entry>();
  constructor(
    private threshold: number,
    private cooldownMs: number,
    private now: () => number = Date.now,
  ) {}

  private key(layer: Layer, id: ProviderId) {
    return `${layer}:${id}`;
  }

  register(layer: Layer, id: ProviderId, model: string, configured: boolean): Entry {
    const k = this.key(layer, id);
    let e = this.entries.get(k);
    if (!e) {
      e = { id, layer, model, configured, consecutiveFailures: 0, probing: false, latencies: [], requests: 0, failures: 0 };
      this.entries.set(k, e);
    }
    e.model = model;
    e.configured = configured;
    return e;
  }

  circuit(layer: Layer, id: ProviderId): ProviderHealth["circuit"] {
    const e = this.entries.get(this.key(layer, id));
    if (!e || e.openedAt === undefined) return "closed";
    return this.now() - e.openedAt >= this.cooldownMs ? "half_open" : "open";
  }

  /** May we call this provider now? Reserves the single half-open probe slot. */
  tryAcquire(layer: Layer, id: ProviderId): boolean {
    const e = this.entries.get(this.key(layer, id));
    if (!e) return true;
    const state = this.circuit(layer, id);
    if (state === "closed") return true;
    if (state === "open") return false;
    if (e.probing) return false;
    e.probing = true;
    return true;
  }

  recordSuccess(layer: Layer, id: ProviderId, latencyMs: number) {
    const e = this.entries.get(this.key(layer, id));
    if (!e) return;
    e.requests++;
    e.consecutiveFailures = 0;
    e.openedAt = undefined;
    e.probing = false;
    e.lastSuccessAt = this.now();
    e.latencies.push(latencyMs);
    if (e.latencies.length > LATENCY_WINDOW) e.latencies.shift();
  }

  /** @param countsTowardBreaker false for simulated failures / caller aborts. */
  recordFailure(layer: Layer, id: ProviderId, kind: ProviderErrorKind, countsTowardBreaker = true) {
    const e = this.entries.get(this.key(layer, id));
    if (!e) return;
    e.requests++;
    e.failures++;
    e.lastErrorAt = this.now();
    e.lastErrorKind = kind;
    const wasProbing = e.probing;
    e.probing = false;
    if (!countsTowardBreaker) return;
    e.consecutiveFailures++;
    if (wasProbing || e.consecutiveFailures >= this.threshold) e.openedAt = this.now();
  }

  /** Release a reserved probe without a verdict (e.g. caller aborted). */
  release(layer: Layer, id: ProviderId) {
    const e = this.entries.get(this.key(layer, id));
    if (e) e.probing = false;
  }

  snapshot(): ProviderHealth[] {
    return [...this.entries.values()].map((e) => {
      const sorted = [...e.latencies].sort((a, b) => a - b);
      return {
        id: e.id,
        layer: e.layer,
        model: e.model,
        configured: e.configured,
        circuit: this.circuit(e.layer, e.id),
        lastSuccessAt: e.lastSuccessAt ? new Date(e.lastSuccessAt).toISOString() : undefined,
        lastErrorAt: e.lastErrorAt ? new Date(e.lastErrorAt).toISOString() : undefined,
        lastErrorKind: e.lastErrorKind,
        p50LatencyMs: sorted.length ? sorted[Math.floor((sorted.length - 1) / 2)] : undefined,
        requests: e.requests,
        failures: e.failures,
      };
    });
  }
}
