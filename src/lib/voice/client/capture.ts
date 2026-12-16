/**
 * Browser microphone capture. getUserMedia (with AEC/NS/AGC) records into MediaRecorder. A Web Audio
 * AnalyserNode feeds the live level meter and the energy VAD in ./vad.ts.
 * Modes: "push_to_talk" (explicit stop) and "hands_free" (VAD ends the utterance).
 */
import { acquireAudioFocus } from "./audio-focus";
import { DEFAULT_VAD, NOISY_VAD, initialVad, levelFromRms, rmsOf, vadStep, type VadConfig, type VadState } from "./vad";

export type MicPermission = "prompt" | "granted" | "denied" | "unsupported";
export type CaptureMode = "push_to_talk" | "hands_free";
export type CaptureErrorKind = "permission_denied" | "no_microphone" | "mic_busy" | "insecure_context" | "unsupported" | "recorder_failed";
export type CaptureStatus = "idle" | "starting" | "listening" | "speech" | "stopping";

export type CaptureResult =
  | { kind: "audio"; blob: Blob; mimeType: string; durationMs: number; speechDetected: boolean; reason: "end_of_utterance" | "max_duration" | "manual" }
  | { kind: "no_speech"; durationMs: number }
  | { kind: "cancelled" }
  | { kind: "error"; error: CaptureErrorKind; message: string };

export interface CaptureOptions {
  mode: CaptureMode;
  /** Noisy environment: longer end-of-utterance silence (1.8 s) and higher start threshold. */
  noisy?: boolean;
  vad?: Partial<VadConfig>;
  onSpeechStart?: () => void;
  onStatus?: (s: CaptureStatus) => void;
}

/** Preference order: Opus in WebM (Chrome/Android/Firefox), then Ogg, then MP4/AAC (Safari/iOS). */
export const MIME_CANDIDATES = ["audio/webm;codecs=opus", "audio/webm", "audio/ogg;codecs=opus", "audio/ogg", "audio/mp4;codecs=mp4a.40.2", "audio/mp4", "audio/aac"];

export function pickMimeType(isTypeSupported?: (t: string) => boolean): string | undefined {
  const check = isTypeSupported ?? (typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported ? (t: string) => MediaRecorder.isTypeSupported(t) : undefined);
  if (!check) return undefined;
  return MIME_CANDIDATES.find((t) => {
    try {
      return check(t);
    } catch {
      return false;
    }
  });
}

export function captureSupport(): { ok: true } | { ok: false; error: CaptureErrorKind; message: string } {
  if (typeof window === "undefined") return { ok: false, error: "unsupported", message: "Not in a browser" };
  if (!window.isSecureContext) return { ok: false, error: "insecure_context", message: "Microphone needs HTTPS (or localhost)" };
  if (!navigator.mediaDevices?.getUserMedia) return { ok: false, error: "unsupported", message: "This browser cannot record audio" };
  if (typeof MediaRecorder === "undefined") return { ok: false, error: "unsupported", message: "MediaRecorder is not available" };
  return { ok: true };
}

export async function queryMicPermission(): Promise<MicPermission> {
  if (!captureSupport().ok) return "unsupported";
  try {
    const st = await navigator.permissions?.query({ name: "microphone" as PermissionName });
    if (st) return st.state as MicPermission;
  } catch {
    /* Safari/Firefox may not support querying "microphone" */
  }
  return "prompt";
}

export function mapGetUserMediaError(e: unknown): { error: CaptureErrorKind; message: string } {
  const name = (e as { name?: string } | null)?.name ?? "";
  switch (name) {
    case "NotAllowedError":
    case "PermissionDeniedError":
    case "SecurityError":
      return { error: "permission_denied", message: "Microphone permission was denied" };
    case "NotFoundError":
    case "DevicesNotFoundError":
    case "OverconstrainedError":
      return { error: "no_microphone", message: "No microphone was found" };
    case "NotReadableError":
    case "TrackStartError":
    case "AbortError":
      return { error: "mic_busy", message: "Another app is using the microphone" };
    default:
      return { error: "unsupported", message: e instanceof Error ? e.message : "Could not start the microphone" };
  }
}

type LevelListener = (level: number) => void;

const LEVEL_INTERVAL_MS = 33; // ~30 fps

export class VoiceCapture {
  status: CaptureStatus = "idle";
  private levelListeners = new Set<LevelListener>();
  private stream?: MediaStream;
  private ctx?: AudioContext;
  private recorder?: MediaRecorder;
  private chunks: Blob[] = [];
  private raf?: number;
  private backupTimer?: ReturnType<typeof setTimeout>;
  private resolve?: (r: CaptureResult) => void;
  private finishing = false;
  private releaseFocus?: () => void;
  private startedAt = 0;
  private speechDetected = false;
  private recordingId = 0;
  private opts?: CaptureOptions;

  subscribeLevel(cb: LevelListener): () => void {
    this.levelListeners.add(cb);
    return () => this.levelListeners.delete(cb);
  }

  private setStatus(s: CaptureStatus) {
    this.status = s;
    this.opts?.onStatus?.(s);
  }

  private emitLevel(level: number) {
    for (const l of this.levelListeners) l(level);
  }

  /** Start capturing; resolves once the utterance ends, is stopped, cancelled, or fails. Call from a user gesture. */
  async start(opts: CaptureOptions): Promise<CaptureResult> {
    if (this.status !== "idle") this.cancel();
    const support = captureSupport();
    if (!support.ok) return { kind: "error", error: support.error, message: support.message };

    const recordingId = ++this.recordingId;
    this.opts = opts;
    this.finishing = false;
    this.speechDetected = false;
    this.chunks = [];
    this.setStatus("starting");
    const cfg: VadConfig = { ...DEFAULT_VAD, ...(opts.noisy ? NOISY_VAD : {}), ...opts.vad };

    // Taking the mic interrupts any prompt being spoken (and vice versa).
    this.releaseFocus = acquireAudioFocus("mic", () => this.cancel());

    const done = new Promise<CaptureResult>((r) => (this.resolve = r));

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 },
      });
      if (recordingId !== this.recordingId || this.finishing) {
        stream.getTracks().forEach((track) => track.stop());
        return done;
      }
      this.stream = stream;
    } catch (e) {
      const m = mapGetUserMediaError(e);
      if (recordingId === this.recordingId) this.finish({ kind: "error", ...m });
      return done;
    }

    try {
      const mimeType = pickMimeType();
      this.recorder = mimeType ? new MediaRecorder(this.stream, { mimeType }) : new MediaRecorder(this.stream);
      this.recorder.ondataavailable = (ev) => {
        if (recordingId === this.recordingId && ev.data?.size) this.chunks.push(ev.data);
      };
      this.recorder.start(250);
      this.startedAt = performance.now();
    } catch (e) {
      this.finish({ kind: "error", error: "recorder_failed", message: e instanceof Error ? e.message : "Recorder failed" });
      return done;
    }

    // Level meter + VAD. If Web Audio fails we still record (push-to-talk keeps working).
    try {
      const AC: typeof AudioContext = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AC();
      if (this.ctx.state === "suspended") await this.ctx.resume().catch(() => undefined);
      if (recordingId !== this.recordingId || this.finishing) return done;
      const analyser = this.ctx.createAnalyser();
      analyser.fftSize = 1024;
      this.ctx.createMediaStreamSource(this.stream).connect(analyser);
      const buf = new Float32Array(analyser.fftSize);
      let vad: VadState = initialVad();
      let last = performance.now();
      let lastLevelAt = 0;
      const tick = () => {
        if (this.finishing) return;
        const t = performance.now();
        const dt = Math.min(250, t - last);
        last = t;
        analyser.getFloatTimeDomainData(buf);
        const rms = rmsOf(buf);
        if (t - lastLevelAt >= LEVEL_INTERVAL_MS) {
          lastLevelAt = t;
          this.emitLevel(levelFromRms(rms));
        }
        const step = vadStep(vad, rms, dt, opts.mode === "hands_free" ? cfg : { ...cfg, noSpeechTimeoutMs: Infinity });
        vad = step.state;
        if (step.event?.type === "speech_start") {
          this.speechDetected = true;
          this.setStatus("speech");
          opts.onSpeechStart?.();
        } else if (step.event?.type === "done") {
          if (step.event.outcome === "no_speech") {
            this.finish({ kind: "no_speech", durationMs: Math.round(t - this.startedAt) });
            return;
          }
          if (opts.mode === "hands_free" || step.event.outcome === "max_duration") {
            void this.finalize(step.event.outcome === "max_duration" ? "max_duration" : "end_of_utterance");
            return;
          }
        }
        this.raf = requestAnimationFrame(tick);
      };
      this.raf = requestAnimationFrame(tick);
    } catch {
      /* no analyser: rely on manual stop + backup timer */
    }

    // rAF pauses in background tabs, so a timer enforces the max-duration cap.
    if (this.finishing) return done;
    this.backupTimer = setTimeout(() => void this.finalize("max_duration"), cfg.maxDurationMs + 500);
    this.setStatus("listening");
    return done;
  }

  /** Push-to-talk release / "done" button: keep the audio and finish. */
  stop() {
    if (this.status === "idle" || this.finishing) return;
    if (this.status === "starting" && !this.recorder) {
      this.cancel();
      return;
    }
    void this.finalize("manual");
  }

  /** Discard everything (navigation, interruption, speaker took focus). */
  cancel() {
    if (this.status === "idle") return;
    this.finish({ kind: "cancelled" });
  }

  private async finalize(reason: "end_of_utterance" | "max_duration" | "manual") {
    if (this.finishing) return;
    const recordingId = this.recordingId;
    this.finishing = true;
    this.setStatus("stopping");
    const rec = this.recorder;
    const durationMs = Math.round(performance.now() - this.startedAt);
    if (rec && rec.state !== "inactive") {
      await new Promise<void>((r) => {
        rec.addEventListener("stop", () => r(), { once: true });
        try {
          rec.stop();
        } catch {
          r();
        }
      });
    }
    if (recordingId !== this.recordingId || !this.resolve) return;
    const mimeType = (rec?.mimeType || this.chunks[0]?.type || "audio/webm").split(";")[0];
    const blob = new Blob(this.chunks, { type: mimeType });
    if (blob.size === 0) this.finish({ kind: "no_speech", durationMs }, true);
    else this.finish({ kind: "audio", blob, mimeType, durationMs, speechDetected: this.speechDetected, reason }, true);
  }

  private finish(result: CaptureResult, alreadyFinishing = false) {
    if (this.finishing && !alreadyFinishing && result.kind !== "cancelled") return;
    this.finishing = true;
    this.cleanup();
    const r = this.resolve;
    this.resolve = undefined;
    r?.(result);
  }

  private cleanup() {
    if (this.raf !== undefined) cancelAnimationFrame(this.raf);
    this.raf = undefined;
    clearTimeout(this.backupTimer);
    try {
      if (this.recorder && this.recorder.state !== "inactive") this.recorder.stop();
    } catch {
      /* ignore */
    }
    this.recorder = undefined;
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = undefined;
    void this.ctx?.close().catch(() => undefined);
    this.ctx = undefined;
    this.releaseFocus?.();
    this.releaseFocus = undefined;
    this.emitLevel(0);
    this.setStatus("idle");
  }
}
