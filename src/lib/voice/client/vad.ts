/**
 * Energy-based voice activity detection as a pure reducer over RMS frames.
 * States: calibrating (noise floor), waiting, speech, then done(end_of_utterance | no_speech | max_duration).
 */

export interface VadConfig {
  /** Initial noise-floor calibration window. */
  calibrationMs: number;
  /** Silence after speech that ends the utterance (1200 normal, 1800 noisy). */
  silenceMs: number;
  /** Hard cap on recording length. */
  maxDurationMs: number;
  /** Give up if no speech starts within this time. */
  noSpeechTimeoutMs: number;
  /** Speech threshold = max(minThreshold, noiseFloor * startFactor). */
  startFactor: number;
  minThreshold: number;
  /** Speech must stay above threshold this long to count as started (rejects clicks). */
  minSpeechMs: number;
  /** Speech continues while rms > threshold * holdFactor (hysteresis). */
  holdFactor: number;
}

export const DEFAULT_VAD: VadConfig = {
  calibrationMs: 300,
  silenceMs: 1200,
  maxDurationMs: 15_000,
  noSpeechTimeoutMs: 8_000,
  startFactor: 2.5,
  minThreshold: 0.012,
  minSpeechMs: 120,
  holdFactor: 0.7,
};

export const NOISY_VAD: Partial<VadConfig> = { silenceMs: 1800, startFactor: 3 };

export type VadPhase = "calibrating" | "waiting" | "speech" | "done";
export type VadOutcome = "end_of_utterance" | "no_speech" | "max_duration";

export interface VadState {
  phase: VadPhase;
  elapsedMs: number;
  noiseFloor: number;
  calibSum: number;
  calibFrames: number;
  /** Consecutive ms above threshold while waiting. */
  aboveMs: number;
  /** Consecutive ms below hold threshold while in speech. */
  silentMs: number;
  speechStartMs?: number;
  speechEndMs?: number;
  outcome?: VadOutcome;
}

export type VadEvent = { type: "speech_start"; atMs: number } | { type: "done"; outcome: VadOutcome; atMs: number };

export function initialVad(): VadState {
  return { phase: "calibrating", elapsedMs: 0, noiseFloor: 0, calibSum: 0, calibFrames: 0, aboveMs: 0, silentMs: 0 };
}

export function vadThreshold(s: VadState, cfg: VadConfig): number {
  return Math.max(cfg.minThreshold, s.noiseFloor * cfg.startFactor);
}

/** Advance the detector by one frame of `dtMs` with measured `rms` (0..1). */
export function vadStep(state: VadState, rms: number, dtMs: number, cfg: VadConfig = DEFAULT_VAD): { state: VadState; event?: VadEvent } {
  if (state.phase === "done") return { state };
  const s: VadState = { ...state, elapsedMs: state.elapsedMs + dtMs };
  const r = Number.isFinite(rms) && rms > 0 ? rms : 0;

  if (s.elapsedMs >= cfg.maxDurationMs) {
    const outcome: VadOutcome = s.phase === "speech" ? "max_duration" : "no_speech";
    return { state: { ...s, phase: "done", outcome, speechEndMs: s.phase === "speech" ? s.elapsedMs : undefined }, event: { type: "done", outcome, atMs: s.elapsedMs } };
  }

  if (s.phase === "calibrating") {
    s.calibSum += r;
    s.calibFrames += 1;
    s.noiseFloor = s.calibSum / s.calibFrames;
    if (s.elapsedMs >= cfg.calibrationMs) s.phase = "waiting";
    return { state: s };
  }

  const threshold = vadThreshold(s, cfg);

  if (s.phase === "waiting") {
    if (r > threshold) {
      s.aboveMs += dtMs;
      if (s.aboveMs >= cfg.minSpeechMs) {
        s.phase = "speech";
        s.speechStartMs = s.elapsedMs - s.aboveMs;
        s.silentMs = 0;
        return { state: s, event: { type: "speech_start", atMs: s.speechStartMs } };
      }
    } else {
      s.aboveMs = 0;
      // Adapt the floor slowly to the ambient level (only while nobody is talking).
      s.noiseFloor = s.noiseFloor * 0.95 + r * 0.05;
    }
    if (s.elapsedMs >= cfg.noSpeechTimeoutMs) {
      return { state: { ...s, phase: "done", outcome: "no_speech" }, event: { type: "done", outcome: "no_speech", atMs: s.elapsedMs } };
    }
    return { state: s };
  }

  // speech
  if (r > threshold * cfg.holdFactor) {
    s.silentMs = 0;
  } else {
    s.silentMs += dtMs;
    if (s.silentMs >= cfg.silenceMs) {
      const end = s.elapsedMs - s.silentMs;
      return { state: { ...s, phase: "done", outcome: "end_of_utterance", speechEndMs: end }, event: { type: "done", outcome: "end_of_utterance", atMs: s.elapsedMs } };
    }
  }
  return { state: s };
}

/** RMS of a time-domain frame (Float32 samples in -1..1). */
export function rmsOf(samples: ArrayLike<number>): number {
  let sum = 0;
  for (let i = 0; i < samples.length; i++) sum += samples[i] * samples[i];
  return samples.length ? Math.sqrt(sum / samples.length) : 0;
}

/** Perceptual 0..1 level for meters (speech RMS is typically 0.02 to 0.3). */
export function levelFromRms(rms: number): number {
  return Math.max(0, Math.min(1, Math.sqrt(rms) * 1.8));
}
