/** Browser Web Speech API recogniser (ta-IN, hi-IN, te-IN, en-IN). Needs no key. */
import type { Lang } from '../types';
import { SPEECH_TAGS, type SpeechError, type SpeechProvider } from './SpeechProvider';

/* Minimal typings: the Web Speech API is not in TypeScript's DOM lib everywhere. */
interface Alt { transcript: string; confidence: number }
interface Result { isFinal: boolean; length: number; [i: number]: Alt }
interface ResultEvent { resultIndex: number; results: { length: number; [i: number]: Result } }
interface Recognition {
  lang: string; continuous: boolean; interimResults: boolean; maxAlternatives: number;
  onresult: ((e: ResultEvent) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void; stop(): void; abort(): void;
}
type RecognitionCtor = new () => Recognition;

function ctor(): RecognitionCtor | null {
  const w = globalThis as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

/** Pause after the last final phrase before the utterance counts as finished. */
const END_OF_UTTERANCE_MS = 1600;

export class WebSpeechProvider implements SpeechProvider {
  readonly kind = 'voice' as const;
  onTranscript: SpeechProvider['onTranscript'] = null;
  onInterim: SpeechProvider['onInterim'] = null;
  onError: SpeechProvider['onError'] = null;

  private rec: Recognition | null = null;
  private finals: { text: string; confidence: number; alts: string[] }[] = [];
  private debounce: ReturnType<typeof setTimeout> | null = null;
  private active = false;

  static isSupported(): boolean {
    return ctor() !== null;
  }

  start(lang: Lang) {
    const C = ctor();
    if (!C) {
      this.onError?.({ code: 'unsupported', message: 'This browser cannot listen.' });
      return;
    }
    this.stop();
    this.finals = [];
    this.active = true;
    const rec = new C();
    rec.lang = SPEECH_TAGS[lang];
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 3;
    rec.onresult = (e) => {
      let interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) {
          const alts: string[] = [];
          for (let k = 1; k < r.length; k++) alts.push(r[k].transcript);
          this.finals.push({ text: r[0].transcript, confidence: r[0].confidence, alts });
        } else interim += r[0].transcript;
      }
      this.onInterim?.(this.joined() + (interim ? ' ' + interim : ''));
      if (this.debounce) clearTimeout(this.debounce);
      if (!interim && this.finals.length) this.debounce = setTimeout(() => this.flush(), END_OF_UTTERANCE_MS);
    };
    rec.onerror = (e) => {
      if (e.error === 'aborted') return;
      const map: Record<string, SpeechError> = {
        'not-allowed': { code: 'denied', message: 'Microphone permission was denied.' },
        'service-not-allowed': { code: 'denied', message: 'Speech service is not allowed in this browser.' },
        'audio-capture': { code: 'denied', message: 'No microphone was found.' },
        'no-speech': { code: 'no-speech', message: 'No speech heard.' },
        network: { code: 'network', message: 'Speech recognition needs a network connection in this browser.' },
        'language-not-supported': { code: 'unsupported', message: 'This language is not supported by the browser recogniser.' },
      };
      this.onError?.(map[e.error] ?? { code: 'other', message: e.error });
    };
    rec.onend = () => {
      if (this.finals.length) this.flush();
      else if (this.active) this.onError?.({ code: 'ended', message: 'Recogniser stopped.' });
    };
    this.rec = rec;
    try {
      rec.start();
    } catch (err) {
      this.onError?.({ code: 'other', message: String(err) });
    }
  }

  private joined() {
    return this.finals.map((f) => f.text.trim()).join(' ').trim();
  }

  private flush() {
    if (this.debounce) clearTimeout(this.debounce);
    this.debounce = null;
    if (!this.finals.length) return;
    const text = this.joined();
    const known = this.finals.filter((f) => f.confidence > 0);
    const confidence = known.length ? known.reduce((s, f) => s + f.confidence, 0) / known.length : undefined;
    const head = this.finals.slice(0, -1).map((f) => f.text.trim()).join(' ');
    const alternatives = this.finals[this.finals.length - 1].alts.map((a) => `${head} ${a}`.trim());
    this.finals = [];
    this.stop();
    this.onTranscript?.({ text, confidence, alternatives });
  }

  stop() {
    this.active = false;
    if (this.debounce) clearTimeout(this.debounce);
    this.debounce = null;
    const rec = this.rec;
    this.rec = null;
    if (rec) {
      rec.onresult = null;
      rec.onerror = null;
      rec.onend = null;
      try { rec.abort(); } catch { /* already stopped */ }
    }
  }
}
