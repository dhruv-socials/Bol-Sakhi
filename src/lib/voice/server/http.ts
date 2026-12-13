/** Shared fetch + error mapping for provider adapters. No SDKs: plain fetch/FormData. */
import { ProviderError, type ProviderId } from "@/lib/voice/types";
import type { Lang } from "@/lib/domain/types";

const QUOTA_RE = /quota|credit|insufficient|billing|balance|exhausted/i;

/** Map an HTTP failure to a ProviderError. Body text is only inspected for quota wording, never returned. */
export function mapHttpError(provider: ProviderId, status: number, body: string): ProviderError {
  if (status === 401 || status === 403) return new ProviderError(provider, "auth_failed", `HTTP ${status}`);
  if (status === 402) return new ProviderError(provider, "quota_exhausted", "HTTP 402");
  if (status === 429 || status === 498) {
    return QUOTA_RE.test(body)
      ? new ProviderError(provider, "quota_exhausted", `HTTP ${status} (quota)`)
      : new ProviderError(provider, "rate_limited", `HTTP ${status}`);
  }
  if (status === 413 || status === 415) return new ProviderError(provider, "unsupported", `HTTP ${status}`);
  if (status >= 500) return new ProviderError(provider, "network", `HTTP ${status}`, true);
  return new ProviderError(provider, "unknown", `HTTP ${status}`);
}

/** Map a thrown fetch error (abort/network) to a ProviderError. */
export function mapThrown(provider: ProviderId, e: unknown): ProviderError {
  if (e instanceof ProviderError) return e;
  const name = (e as { name?: string } | null)?.name;
  if (name === "AbortError" || name === "TimeoutError") return new ProviderError(provider, "timeout", "Request timed out");
  if (e instanceof SyntaxError) return new ProviderError(provider, "invalid_response", "Malformed JSON");
  return new ProviderError(provider, "network", e instanceof Error ? e.message : "Network error", true);
}

/** fetch → ok Response, or throws a mapped ProviderError. */
export async function providerFetch(provider: ProviderId, url: string, init: RequestInit): Promise<Response> {
  let res: Response;
  try {
    res = await fetch(url, init);
  } catch (e) {
    throw mapThrown(provider, e);
  }
  if (!res.ok) {
    let body = "";
    try {
      body = (await res.text()).slice(0, 2000);
    } catch {
      /* ignore */
    }
    throw mapHttpError(provider, res.status, body);
  }
  return res;
}

export async function readJson<T>(provider: ProviderId, res: Response): Promise<T> {
  try {
    return (await res.json()) as T;
  } catch (e) {
    throw mapThrown(provider, e instanceof SyntaxError ? e : new SyntaxError("bad json"));
  }
}

/** BCP-47 India locale for our app languages. */
export const BCP47: Record<Lang, string> = { en: "en-IN", hi: "hi-IN", ta: "ta-IN", te: "te-IN" };

/** File extension providers use to detect the container (OpenAI/Groq sniff by filename). */
export function extForMime(mime: string): string {
  const m = mime.toLowerCase().split(";")[0].trim();
  if (m.includes("webm")) return "webm";
  if (m.includes("ogg") || m.includes("opus")) return "ogg";
  if (m === "audio/mp4" || m === "audio/m4a" || m === "audio/x-m4a" || m === "audio/aac") return "m4a";
  if (m.includes("mpeg") || m.includes("mp3")) return "mp3";
  if (m.includes("wav")) return "wav";
  if (m.includes("flac")) return "flac";
  return "webm";
}

export function toBlob(audio: Blob | ArrayBuffer, mimeType: string): Blob {
  return audio instanceof Blob ? audio : new Blob([audio], { type: mimeType });
}

/** Combine an outer signal (client disconnect) with the router's per-attempt signal. */
export function anySignal(signals: (AbortSignal | undefined)[]): AbortSignal | undefined {
  const list = signals.filter((s): s is AbortSignal => !!s);
  if (list.length <= 1) return list[0];
  const ctrl = new AbortController();
  for (const s of list) {
    if (s.aborted) {
      ctrl.abort(s.reason);
      break;
    }
    s.addEventListener("abort", () => ctrl.abort(s.reason), { once: true });
  }
  return ctrl.signal;
}
