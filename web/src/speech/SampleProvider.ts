/** Plays canned utterances through the normal flow, so the demo needs no microphone. */
import type { Lang } from '../types';
import type { SpeechProvider } from './SpeechProvider';

export interface SampleScript {
  lang: Lang;
  mode: 'daily' | 'visit';
  /** One utterance per time the app listens: the record, then replies to its questions. */
  utterances: string[];
}

export const SAMPLE_SCRIPTS: SampleScript[] = [
  {
    lang: 'hi',
    mode: 'daily',
    utterances: [
      'Aaj 18 bachche aaye, garam khana 20 bachchon ne khaya. Take home ration bachchon ko 12, garbhvati mahilaon ko 5, dhatri maon ko 4.',
      'hot meals 16 kar do',
      'haan',
    ],
  },
  {
    lang: 'ta',
    mode: 'visit',
    utterances: [
      'இன்று குழந்தை கவிதா வீட்டுக்கு போனேன். Weight 9.4 கிலோ. சரியா சாப்பிடல, fever இருக்கு.',
      'ஆமா',
    ],
  },
];

/** Earlier visit used so the Tamil sample can show a weight comparison. */
export const SAMPLE_HISTORY = { name: 'கவிதா', beneficiaryType: 'child' as const, weightKg: 10.1, daysAgo: 30 };

export class SampleProvider implements SpeechProvider {
  readonly kind = 'sample' as const;
  onTranscript: SpeechProvider['onTranscript'] = null;
  onInterim: SpeechProvider['onInterim'] = null;
  onError: SpeechProvider['onError'] = null;
  private queue: string[];
  private timers: ReturnType<typeof setTimeout>[] = [];

  /** wordMs = 0 makes it instant (tests). */
  constructor(utterances: string[], private wordMs = 140, private leadMs = 700) {
    this.queue = [...utterances];
  }

  get remaining() {
    return this.queue.length;
  }

  start(_lang: Lang) {
    this.stop();
    const next = this.queue.shift();
    if (next === undefined) {
      this.onError?.({ code: 'ended', message: 'Sample finished.' });
      return;
    }
    if (this.wordMs === 0) {
      queueMicrotask(() => this.onTranscript?.({ text: next, confidence: 0.95 }));
      return;
    }
    const words = next.split(/\s+/);
    words.forEach((_, i) => {
      this.timers.push(setTimeout(() => this.onInterim?.(words.slice(0, i + 1).join(' ')), this.leadMs + i * this.wordMs));
    });
    this.timers.push(setTimeout(() => this.onTranscript?.({ text: next, confidence: 0.95 }), this.leadMs + words.length * this.wordMs + 400));
  }

  stop() {
    this.timers.forEach(clearTimeout);
    this.timers = [];
  }
}
