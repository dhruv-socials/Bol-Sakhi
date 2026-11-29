/** Read-back with speechSynthesis, choosing a voice by language. */
import type { Lang } from '../types';
import { SPEECH_TAGS } from './SpeechProvider';

export interface Speaker {
  /** Resolves when speaking is done. `spoken` is false when no voice exists for the language. */
  speak(text: string, lang: Lang): Promise<{ spoken: boolean }>;
  cancel(): void;
  hasVoice(lang: Lang): boolean;
}

/** Time to read a prompt on screen when it cannot be spoken. */
export const readingTimeMs = (text: string) => Math.min(6000, Math.max(1500, text.length * 45));

export class BrowserSpeaker implements Speaker {
  private voices: SpeechSynthesisVoice[] = [];
  private synth: SpeechSynthesis | null = typeof speechSynthesis !== 'undefined' ? speechSynthesis : null;

  constructor() {
    if (!this.synth) return;
    const load = () => { this.voices = this.synth!.getVoices(); };
    load();
    this.synth.addEventListener?.('voiceschanged', load);
  }

  private voiceFor(lang: Lang): SpeechSynthesisVoice | null {
    const tag = SPEECH_TAGS[lang].toLowerCase();
    const norm = (v: SpeechSynthesisVoice) => v.lang.toLowerCase().replace('_', '-');
    return this.voices.find((v) => norm(v) === tag) ?? this.voices.find((v) => norm(v).startsWith(lang)) ?? null;
  }

  hasVoice(lang: Lang) {
    return Boolean(this.synth && this.voiceFor(lang));
  }

  speak(text: string, lang: Lang): Promise<{ spoken: boolean }> {
    const voice = this.voiceFor(lang);
    if (!this.synth || !voice) {
      return new Promise((r) => setTimeout(() => r({ spoken: false }), readingTimeMs(text)));
    }
    this.synth.cancel();
    return new Promise((resolve) => {
      const u = new SpeechSynthesisUtterance(text);
      u.voice = voice;
      u.lang = voice.lang;
      u.rate = 0.95;
      let done = false;
      const finish = () => { if (!done) { done = true; clearTimeout(guard); resolve({ spoken: true }); } };
      // A voice that fails to play is the same as no voice: show the text and give time to read it.
      const failed = () => {
        if (done) return;
        done = true;
        clearTimeout(guard);
        setTimeout(() => resolve({ spoken: false }), readingTimeMs(text));
      };
      // Some Android browsers never fire "end"; don't let the flow hang.
      const guard = setTimeout(finish, 2000 + text.length * 110);
      u.onend = finish;
      u.onerror = (e) => (e.error === 'interrupted' || e.error === 'canceled' ? finish() : failed());
      this.synth!.speak(u);
    });
  }

  cancel() {
    this.synth?.cancel();
  }
}
