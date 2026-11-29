/**
 * Dictation path: a focused text field receives text from a system dictation tool
 * (for example Wispr Flow, or the phone keyboard's mic) or from typing. There is no
 * direct integration with any dictation app — they simply type into the field.
 */
import type { Lang } from '../types';
import type { SpeechProvider } from './SpeechProvider';

export class DictationInputProvider implements SpeechProvider {
  readonly kind = 'dictation' as const;
  onTranscript: SpeechProvider['onTranscript'] = null;
  onInterim: SpeechProvider['onInterim'] = null;
  onError: SpeechProvider['onError'] = null;
  /** The UI sets this to focus its text field when the app starts listening. */
  onFocusRequest: (() => void) | null = null;
  listening = false;

  start(_lang: Lang) {
    this.listening = true;
    this.onFocusRequest?.();
  }

  stop() {
    this.listening = false;
  }

  /** Called by the UI when she presses Enter or "Use this text". */
  submit(text: string) {
    const trimmed = text.trim();
    if (!trimmed) return;
    this.onTranscript?.({ text: trimmed });
  }

  /** Live text while the dictation tool is typing. */
  input(text: string) {
    this.onInterim?.(text);
  }
}
