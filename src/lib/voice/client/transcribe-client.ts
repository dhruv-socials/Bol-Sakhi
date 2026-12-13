/** Client for POST /api/voice/transcribe. Never throws to the UI: every failure is a typed result. */
import type { Lang } from "@/lib/domain/types";
import type { ProviderErrorKind, TranscribeResponse, VoiceErrorResponse } from "@/lib/voice/types";

export type ClientTranscribeErrorKind = ProviderErrorKind | "offline" | "session_expired" | "too_large" | "cancelled";

export interface ClientTranscribeError {
  ok: false;
  error: ClientTranscribeErrorKind;
  message: string;
  status?: number;
  attempts: VoiceErrorResponse["attempts"];
}

export type TranscribeClientResult = TranscribeResponse | ClientTranscribeError;

export interface TranscribeOptions {
  timeoutMs?: number;
  signal?: AbortSignal;
  durationMs?: number;
  endpoint?: string;
  fetchImpl?: typeof fetch;
}

function extFor(mime: string) {
  if (mime.includes("webm")) return "webm";
  if (mime.includes("ogg")) return "ogg";
  if (mime.includes("mp4") || mime.includes("aac")) return "m4a";
  if (mime.includes("wav")) return "wav";
  return "bin";
}

export async function transcribeAudio(audio: Blob, lang: Lang | "auto", opts: TranscribeOptions = {}): Promise<TranscribeClientResult> {
  const fail = (error: ClientTranscribeErrorKind, message: string, status?: number, attempts: VoiceErrorResponse["attempts"] = []): ClientTranscribeError => ({
    ok: false,
    error,
    message,
    status,
    attempts,
  });
  if (typeof navigator !== "undefined" && navigator.onLine === false) return fail("offline", "No internet connection");

  const ctrl = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    ctrl.abort();
  }, opts.timeoutMs ?? 20_000);
  const onOuterAbort = () => ctrl.abort();
  opts.signal?.addEventListener("abort", onOuterAbort, { once: true });

  try {
    const form = new FormData();
    const mime = audio.type || "audio/webm";
    form.append("audio", audio, `utterance.${extFor(mime)}`);
    form.append("lang", lang);
    if (opts.durationMs) form.append("durationMs", String(Math.round(opts.durationMs)));
    const res = await (opts.fetchImpl ?? fetch)(opts.endpoint ?? "/api/voice/transcribe", {
      method: "POST",
      body: form,
      signal: ctrl.signal,
      credentials: "same-origin",
    });
    let body: unknown = null;
    try {
      body = await res.json();
    } catch {
      /* non-JSON */
    }
    if (res.ok && body && (body as TranscribeResponse).ok === true && typeof (body as TranscribeResponse).transcript === "string") {
      return body as TranscribeResponse;
    }
    const b = (body ?? {}) as Partial<VoiceErrorResponse> & { error?: string };
    if (res.status === 401) return fail("session_expired", "Please sign in again", 401);
    if (res.status === 413) return fail("too_large", b.message ?? "Recording too large", 413);
    if (res.status === 429) return fail("rate_limited", b.message ?? "Too many requests", 429);
    const kind = (typeof b.error === "string" ? b.error : res.ok ? "invalid_response" : "unknown") as ClientTranscribeErrorKind;
    return fail(kind, b.message ?? `HTTP ${res.status}`, res.status, Array.isArray(b.attempts) ? b.attempts : []);
  } catch {
    if (opts.signal?.aborted && !timedOut) return fail("cancelled", "Cancelled");
    if (timedOut) return fail("timeout", "Transcription took too long");
    return fail("network", "Network error");
  } finally {
    clearTimeout(timer);
    opts.signal?.removeEventListener("abort", onOuterAbort);
  }
}
