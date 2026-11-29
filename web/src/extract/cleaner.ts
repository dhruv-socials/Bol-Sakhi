/**
 * Cleaner: strips filler words and stuttered repeats. It never touches numbers — digits
 * or number words in any language. A repeated "18 18" or "bees bees" is kept as said,
 * because deciding what she meant is her job, not ours.
 */
import { FILLERS, LANGS_FOR_NUMBERS, numberWordsFor } from './languages';
import { detokenize, pieces, tokenize, type Token } from './text';

const fillerPieces = FILLERS.map(pieces).sort((a, b) => b.length - a.length);

/** Number words from every language (romanised Hindi "do" included: we never drop numbers). */
const NUMBER_WORDS = new Set(LANGS_FOR_NUMBERS.flatMap((l) => Object.keys(numberWordsFor(l))));

const isNumberLike = (t: Token) => t.digit || NUMBER_WORDS.has(t.text);

export function clean(raw: string): string {
  const tokens = tokenize(raw);
  const kept: Token[] = [];
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (!t.punct && !isNumberLike(t)) {
      const filler = fillerPieces.find((p) => p.every((w, j) => tokens[i + j] && tokens[i + j].text === w));
      if (filler) {
        i += filler.length - 1;
        continue;
      }
      const prev = kept[kept.length - 1];
      // "the the", "आज आज": drop the stutter. Numbers are never collapsed.
      if (prev && !prev.punct && prev.text === t.text) continue;
    }
    // Collapse runs of punctuation ("., ,") to the first mark.
    if (t.punct && kept.length && kept[kept.length - 1].punct) continue;
    kept.push(t);
  }
  while (kept.length && kept[0].punct) kept.shift();
  return detokenize(kept);
}
