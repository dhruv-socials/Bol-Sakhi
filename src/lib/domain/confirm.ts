/**
 * Classify the worker's reply to a read-back. Conservative by design: anything
 * that is not a clean "yes" is NOT a confirmation. "haan, lekin meal 26 hai" is a
 * correction; mixed yes/no, numbers, or unrelated text are never "confirm".
 */
import type { Lang } from "./types";
import { tokenize } from "./script";
import { parseNumbersInTokens } from "./numbers";
import {
  CANCEL_WORDS,
  CONFIRM_WORDS,
  CORRECTION_CUES,
  DENY_WORDS,
  FIELD_KEYWORDS,
  REPEAT_WORDS,
  findPhrases,
} from "./lexicon";

export type ConfirmationClass = "confirm" | "deny" | "correction" | "cancel" | "repeat" | "unclear";

const SOFT_FILLERS = [
  "please", "ji", "haan ji", "ok", "bhai", "didi", "madam", "sir", "it", "is", "hai", "everything", "all", "sab", "sab kuch",
  "theek", "that", "this", "its", "it's", "yes", "go", "ahead", "now", "abhi", "kar", "karo", "do", "दो", "करो", "कर", "சரி", "ఇప్పుడు",
  "ங்க", "అండి", "அது", "అది", "यह", "ये", "yeh", "ye", "bilkul",
];

/** Confirm words that can be negated by a following "nahi"/"illai" ("theek nahi"). */
const ADJECTIVE_CONFIRM = ["sahi", "theek", "thik", "correct", "right", "सही", "ठीक", "சரி", "సరి", "సరైనది"];

export function classifyConfirmation(utterance: string, lang: Lang): ConfirmationClass {
  const toks = tokenize(utterance ?? "");
  const words = toks.filter((t) => t.kind !== "punct");
  if (!words.length) return "unclear";

  const covered = new Set<number>();
  const mark = (list: readonly string[]) => {
    const hits = findPhrases(toks, list);
    hits.forEach((h) => {
      for (let i = h.first; i <= h.last; i++) covered.add(i);
    });
    return hits;
  };

  const cancel = findPhrases(toks, CANCEL_WORDS);
  const fieldHits = Object.values(FIELD_KEYWORDS).flatMap((l) => findPhrases(toks, l));
  const denyHits = findPhrases(toks, DENY_WORDS);
  // A deny phrase that contains a confirm word ("sahi nahi") wins over that confirm word.
  const confirmHits = findPhrases(toks, CONFIRM_WORDS).filter((c) => !denyHits.some((d) => d.first <= c.first && c.last <= d.last));
  // Number words inside control phrases ("rehne do", "save kar do") are not values.
  const phraseCovered = new Set<number>();
  for (const h of [...cancel, ...confirmHits, ...denyHits, ...findPhrases(toks, SOFT_FILLERS)]) for (let i = h.first; i <= h.last; i++) phraseCovered.add(i);
  const numbers = parseNumbersInTokens(toks, { lang }).filter(
    (n) => toks[n.tokenRange[0]].kind === "num" || !(phraseCovered.has(n.tokenRange[0]) && phraseCovered.has(n.tokenRange[1])),
  );
  if (cancel.length && !numbers.length && !fieldHits.length) return "cancel";
  const cueHits = findPhrases(toks, CORRECTION_CUES);

  // Any new value or field mention → correction (needs re-read-back), never confirm.
  if (numbers.length || fieldHits.length) {
    // A bare number with a "yes"/"save" and no field or correction cue ("save 100") is unclear.
    return fieldHits.length || denyHits.length || cueHits.length ? "correction" : "unclear";
  }

  if (findPhrases(toks, REPEAT_WORDS).length && !confirmHits.length && !denyHits.length) {
    const rep = new Set<number>();
    findPhrases(toks, REPEAT_WORDS).forEach((h) => {
      for (let i = h.first; i <= h.last; i++) rep.add(i);
    });
    if (words.length <= 5) return "repeat";
  }

  // Deny words that are also correction cues ("nahi", "no"): plain denial.
  mark(DENY_WORDS);
  const denyOnly = denyHits.length > 0;
  mark(CONFIRM_WORDS);
  mark(SOFT_FILLERS);
  const allCovered = toks.every((t, i) => t.kind === "punct" || covered.has(i));

  // "sahi nahi hai" / "theek nahi" → deny (confirm word + negation)
  if (denyOnly && confirmHits.length) {
    const negationAfterConfirm = denyHits.some((d) =>
      confirmHits.some((c) => d.first > c.last && d.first - c.last <= 2 && ADJECTIVE_CONFIRM.includes(toks[c.last].norm)),
    );
    const negationBeforeConfirm = denyHits.some((d) => confirmHits.some((c) => d.last < c.first && c.first - d.last <= 1 && /^(not|na)$/.test(toks[d.first].norm)));
    if ((negationAfterConfirm || negationBeforeConfirm) && allCovered) return "deny";
    return "unclear"; // "yes no" — never guess
  }
  if (denyOnly) return allCovered ? "deny" : cueHits.length ? "correction" : "deny";
  if (confirmHits.length && allCovered) {
    // "but"/"lekin" after a yes without any value is still not a clean confirm
    if (cueHits.some((c) => !confirmHits.some((h) => h.first <= c.first && c.last <= h.last))) return "unclear";
    return "confirm";
  }
  return "unclear";
}
