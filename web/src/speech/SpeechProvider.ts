import type { Lang, Transcript } from '../types';

export type SpeechErrorCode = 'denied' | 'unsupported' | 'no-speech' | 'network' | 'ended' | 'other';

export interface SpeechError {
  code: SpeechErrorCode;
  message: string;
}

/**
 * Speech input adapter. The flow controller only talks to this interface, so Web Speech,
 * a dictation text field (e.g. Wispr Flow typing into it) and the built-in sample are
 * interchangeable.
 */
export interface SpeechProvider {
  readonly kind: 'voice' | 'dictation' | 'sample';
  start(lang: Lang): void;
  stop(): void;
  onTranscript: ((t: Transcript) => void) | null;
  onInterim: ((text: string) => void) | null;
  onError: ((e: SpeechError) => void) | null;
}

export const SPEECH_TAGS: Record<Lang, string> = { ta: 'ta-IN', hi: 'hi-IN', te: 'te-IN', en: 'en-IN' };
