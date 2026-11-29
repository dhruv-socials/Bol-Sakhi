/** Number parsing: digits, decimals and basic number words in English, Hindi, Tamil and Telugu. */
import type { Lang } from '../types';
import {
  DECIMAL_WORDS, DO_VERB_PRECEDERS, EN_TENS, EN_UNITS, FIXED_FRACTIONS, HALF_PREFIX, MONTHS, OR_WORDS,
  TA_TENS_PREFIX, numberWordsFor,
} from './languages';
import type { Token } from './text';

export interface NumTok {
  value: number;
  start: number; // token index
  end: number; // inclusive
  /** Set when she said "12 or 20": value is the first, alt the second. */
  alt?: number;
  isDate?: boolean;
}

function wordValue(tokens: Token[], i: number, words: Record<string, number>): number | undefined {
  const t = tokens[i];
  if (!t || t.punct) return undefined;
  if (t.digit) return Number(t.text);
  if (t.text === 'do' && DO_VERB_PRECEDERS.includes(tokens[i - 1]?.text ?? '')) return undefined;
  return words[t.text];
}

/** Read one number starting at token i. Returns [value, lastIndex] or null. */
function readAt(tokens: Token[], i: number, words: Record<string, number>): [number, number] | null {
  const t = tokens[i];
  if (!t || t.punct) return null;

  if (HALF_PREFIX.includes(t.text)) {
    const next = readAt(tokens, i + 1, words);
    return next ? [next[0] + 0.5, next[1]] : null;
  }
  if (t.text in FIXED_FRACTIONS) return [FIXED_FRACTIONS[t.text], i];

  let value: number | undefined;
  let last = i;

  if (t.text in EN_TENS) {
    value = EN_TENS[t.text];
    const u = EN_UNITS[tokens[i + 1]?.text ?? ''];
    if (u !== undefined && u > 0 && u < 10) { value += u; last = i + 1; }
  } else if (t.text in TA_TENS_PREFIX) {
    // இருபத்து ஐந்து = 25. Digits after a tens word are a separate number, not a unit.
    const u = tokens[i + 1]?.digit ? undefined : wordValue(tokens, i + 1, words);
    if (u !== undefined && u > 0 && u < 10) { value = TA_TENS_PREFIX[t.text] + u; last = i + 1; }
    else value = words[t.text] ?? TA_TENS_PREFIX[t.text];
  } else {
    value = wordValue(tokens, i, words);
  }
  if (value === undefined) return null;

  // "one hundred twenty", "ek sau bees"
  if (['hundred', 'sau', 'सौ'].includes(tokens[last + 1]?.text ?? '') && value < 10) {
    value *= 100;
    last += 1;
    const rest = readAt(tokens, last + 1, words);
    if (rest && rest[0] < 100) { value += rest[0]; last = rest[1]; }
  }

  // "nine point four", "9 point 4", "ஒன்பது புள்ளி நான்கு"
  if (DECIMAL_WORDS.includes(tokens[last + 1]?.text ?? '') && Number.isInteger(value)) {
    const frac = tokens[last + 2];
    if (frac?.digit) return [Number(`${value}.${frac.text}`), last + 2];
    const fv = frac ? wordValue(tokens, last + 2, words) : undefined;
    if (fv !== undefined && fv < 10) return [Number(`${value}.${fv}`), last + 2];
  }
  return [value, last];
}

export function parseNumbers(tokens: Token[], lang: Lang): NumTok[] {
  const words = numberWordsFor(lang);
  const nums: NumTok[] = [];
  for (let i = 0; i < tokens.length; i++) {
    const r = readAt(tokens, i, words);
    if (!r) continue;
    nums.push({ value: r[0], start: i, end: r[1] });
    i = r[1];
  }
  // "12 or 20" → one ambiguous number.
  const merged: NumTok[] = [];
  for (let k = 0; k < nums.length; k++) {
    const a = nums[k];
    const b = nums[k + 1];
    if (b && b.start === a.end + 2 && OR_WORDS.includes(tokens[a.end + 1].text) && a.value !== b.value) {
      merged.push({ value: a.value, alt: b.value, start: a.start, end: b.end });
      k++;
    } else merged.push(a);
  }
  // "27 November" / "November 27" are dates, not counts.
  for (const n of merged) {
    if (MONTHS.includes(tokens[n.end + 1]?.text ?? '') || MONTHS.includes(tokens[n.start - 1]?.text ?? '')) n.isDate = true;
  }
  return merged;
}
