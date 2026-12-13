import { describe, expect, it } from "vitest";
import { DEFAULT_VAD, NOISY_VAD, initialVad, levelFromRms, rmsOf, vadStep, type VadConfig, type VadEvent, type VadState } from "@/lib/voice/client/vad";

const FRAME = 20;

/** Feed `ms` worth of frames at constant rms; collect events. */
function feed(state: VadState, rms: number, ms: number, cfg: VadConfig = DEFAULT_VAD) {
  const events: VadEvent[] = [];
  let s = state;
  for (let t = 0; t < ms; t += FRAME) {
    const r = vadStep(s, rms, FRAME, cfg);
    s = r.state;
    if (r.event) events.push(r.event);
  }
  return { state: s, events };
}

describe("VAD reducer", () => {
  it("calibrates the noise floor during the first 300 ms", () => {
    const { state } = feed(initialVad(), 0.01, 300);
    expect(state.phase).toBe("waiting");
    expect(state.noiseFloor).toBeCloseTo(0.01, 5);
  });

  it("detects speech start after sustained energy above the adaptive threshold", () => {
    let { state } = feed(initialVad(), 0.01, 300);
    const short = feed(state, 0.2, 60); // click / pop: too short
    expect(short.events).toEqual([]);
    ({ state } = feed(short.state, 0.01, 100));
    const r = feed(state, 0.2, 200);
    expect(r.events[0]).toMatchObject({ type: "speech_start" });
    expect(r.state.phase).toBe("speech");
  });

  it("does not treat steady background noise as speech (adaptive floor)", () => {
    const { state, events } = feed(initialVad(), 0.08, 3000);
    expect(events).toEqual([]);
    expect(state.phase).toBe("waiting");
  });

  it("ends the utterance after the configured silence", () => {
    let s = feed(initialVad(), 0.01, 300).state;
    s = feed(s, 0.2, 1000).state;
    const before = feed(s, 0.005, 1100);
    expect(before.events).toEqual([]);
    const after = feed(before.state, 0.005, 200);
    expect(after.events[0]).toMatchObject({ type: "done", outcome: "end_of_utterance" });
    expect(after.state.speechEndMs).toBeGreaterThan(1000);
  });

  it("brief pauses inside speech do not end the utterance; noisy mode waits longer", () => {
    const noisy = { ...DEFAULT_VAD, ...NOISY_VAD };
    let s = feed(initialVad(), 0.01, 300, noisy).state;
    s = feed(s, 0.3, 500, noisy).state;
    const pause = feed(s, 0.005, 1500, noisy); // would end in normal mode
    expect(pause.events).toEqual([]);
    expect(feed(pause.state, 0.005, 400, noisy).events[0]).toMatchObject({ outcome: "end_of_utterance" });
  });

  it("returns no_speech after the no-speech timeout", () => {
    const { events, state } = feed(initialVad(), 0.005, 8100);
    expect(events).toEqual([{ type: "done", outcome: "no_speech", atMs: 8000 }]);
    expect(state.outcome).toBe("no_speech");
  });

  it("caps the recording at max duration while speaking", () => {
    let s = feed(initialVad(), 0.01, 300).state;
    const r = feed(s, 0.3, 15_000);
    s = r.state;
    expect(r.events.at(-1)).toMatchObject({ type: "done", outcome: "max_duration" });
    expect(s.elapsedMs).toBe(15_000);
  });

  it("is inert once done", () => {
    const { state } = feed(initialVad(), 0.005, 8100);
    expect(vadStep(state, 0.9, FRAME)).toEqual({ state });
  });

  it("computes RMS and a clamped level", () => {
    expect(rmsOf([0.5, -0.5, 0.5, -0.5])).toBeCloseTo(0.5);
    expect(rmsOf([])).toBe(0);
    expect(levelFromRms(0)).toBe(0);
    expect(levelFromRms(1)).toBe(1);
  });
});
