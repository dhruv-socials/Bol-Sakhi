/**
 * Half-duplex audio focus: the microphone and the speaker never run at the same time, so the app
 * cannot transcribe its own voice. Acquiring focus makes the previous holder release it.
 * Starting the speaker cancels capture, and the worker starting to talk interrupts playback.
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
