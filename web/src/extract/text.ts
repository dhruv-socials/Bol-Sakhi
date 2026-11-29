/** Tokenising and keyword matching shared by the cleaner, number parser and extractor. */
import type { Kw } from './languages';

export interface Token {
  /** Lower-cased, NFC-normalised text. */
  text: string;
  /** Original casing (used for names). */
  orig: string;
  punct: boolean;
  digit: boolean;
  /** Character offsets [start, end) into normaliseText(input). */
  start: number;
  end: number;
}

const TOKEN_RE = /(\d+(?:\.\d+)?)|([\p{L}\p{M}][\p{L}\p{M}\p{N}'’]*)|([.,;!?।|:])/gu;

/**
 * The exact string token offsets refer to. Each hyphen-like character becomes one space
 * (same length), so offsets map 1:1 onto what the "what I understood" view displays.
 */
export function normaliseText(input: string): string {
  return input.normalize('NFC').replace(/[-–—_/]/g, ' ');
}

export function tokenize(input: string): Token[] {
  const out: Token[] = [];
  const s = normaliseText(input);
  for (const m of s.matchAll(TOKEN_RE)) {
    const orig = m[0];
    const start = m.index ?? 0;
    out.push({
      orig,
      text: orig.toLowerCase().replace(/’/g, "'"),
      punct: Boolean(m[3]),
      digit: Boolean(m[1]),
      start,
      end: start + orig.length,
    });
  }
  return out;
}

/** Character span covering tokens i..j (inclusive). */
export function spanOf(tokens: Token[], i: number, j: number = i): [number, number] {
  return [tokens[i].start, tokens[j].end];
}

export function detokenize(tokens: Token[]): string {
  let s = '';
  for (const t of tokens) {
    if (t.punct) s += t.orig;
    else s += (s ? ' ' : '') + t.orig;
  }
  return s;
}

const isAscii = (s: string) => /^[\x00-\x7f]+$/.test(s);

/** Does token `tok` match keyword piece `piece`? */
export function tokenMatches(tok: string, piece: string): boolean {
  if (tok === piece) return true;
  if (isAscii(piece)) return tok === piece + 's' || tok === piece + 'es';
  // Native scripts: allow case suffixes (குழந்தைகளுக்கு starts with குழந்தை).
  return piece.length >= 2 && tok.startsWith(piece);
}

export interface Hit {
  start: number;
  end: number; // inclusive token index
  kw: Kw;
  group?: string;
}

const pieceCache = new Map<string, string[]>();
export function pieces(phrase: string): string[] {
  let p = pieceCache.get(phrase);
  if (!p) {
    p = tokenize(phrase).filter((t) => !t.punct).map((t) => t.text);
    pieceCache.set(phrase, p);
  }
  return p;
}

/** Find all non-overlapping occurrences of any keyword, preferring the longest phrase. */
export function findHits(tokens: Token[], list: Kw[], group?: string): Hit[] {
  const hits: Hit[] = [];
  for (let i = 0; i < tokens.length; i++) {
    if (tokens[i].punct) continue;
    let best: Hit | null = null;
    for (const kw of list) {
      const p = pieces(kw.text);
      if (!p.length || i + p.length > tokens.length) continue;
      let ok = true;
      for (let j = 0; j < p.length; j++) {
        const t = tokens[i + j];
        if (t.punct || !tokenMatches(t.text, p[j])) { ok = false; break; }
      }
      if (ok && (!best || p.length > best.end - best.start + 1)) best = { start: i, end: i + p.length - 1, kw, group };
    }
    if (best) {
      hits.push(best);
      i = best.end;
    }
  }
  return hits;
}

export function containsPhrase(tokens: Token[], phrases: string[]): boolean {
  return findHits(tokens, phrases.map((text) => ({ text, side: 'either' as const }))).length > 0;
}

export function wordCount(text: string): number {
  return tokenize(text).filter((t) => !t.punct).length;
}
