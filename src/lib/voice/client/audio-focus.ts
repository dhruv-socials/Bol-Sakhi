/**
 * Half-duplex audio focus: the microphone and the speaker never run at the same time, so the app
 * cannot transcribe its own voice. Whoever acquires focus makes the previous holder release it
 * (speaker starting → capture is cancelled; worker starts talking → playback is interrupted).
 */
export type FocusOwner = "mic" | "speaker";

interface Holder {
  owner: FocusOwner;
  token: symbol;
  onLose: () => void;
}

let current: Holder | null = null;

/** Acquire focus; returns a release function (no-op if focus was already taken by someone else). */
export function acquireAudioFocus(owner: FocusOwner, onLose: () => void): () => void {
  const prev = current;
  const token = Symbol(owner);
  current = { owner, token, onLose };
  if (prev) {
    try {
      prev.onLose();
    } catch {
      /* ignore */
    }
  }
  return () => {
    if (current?.token === token) current = null;
  };
}

export function audioFocusOwner(): FocusOwner | null {
  return current?.owner ?? null;
}

/** Test helper. */
export function resetAudioFocus() {
  current = null;
}
