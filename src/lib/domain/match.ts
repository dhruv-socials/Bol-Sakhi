/**
 * Beneficiary matching by phonetic key + edit distance across scripts.
 * Same-name candidates are ALWAYS reported as ambiguous — never merged by name.
 */
import type { BeneficiaryCandidate, MatchResult } from "./types";
import { editDistance, phoneticKey, tokenize, type Token } from "./script";
import { parseNumberWord } from "./numbers";
import { MONTH_AGE_WORDS, YEAR_WORDS, tokenIs } from "./lexicon";

const MATCH_THRESHOLD = 0.75;

function nameTokens(name: string): string[] {
  return tokenize(name)
    .filter((t) => t.kind === "word")
    .map((t) => t.text);
}

function sim(a: string, b: string): number {
  if (!a || !b) return 0;
  if (a === b) return 1;
  const d = editDistance(a, b);
  const len = Math.max(a.length, b.length);
  // Short keys: allow at most one edit
  if (len <= 4 && d > 1) return 0;
  return 1 - d / len;
}

/** Score how well a spoken name matches one candidate (0..1). */
export function nameScore(spoken: string, cand: BeneficiaryCandidate): number {
  const sTok = nameTokens(spoken);
  if (!sTok.length) return 0;
  const sFirst = phoneticKey(sTok[0]);
  const sFull = phoneticKey(sTok.join(""));
  let best = 0;
  for (const nm of [cand.name, ...(cand.aliases ?? [])]) {
    const cTok = nameTokens(nm);
    if (!cTok.length) continue;
    const cFirst = phoneticKey(cTok[0]);
    const cFull = phoneticKey(cTok.join(""));
    let s = Math.max(sim(sFull, cFull), sim(sFirst, cFirst) * (sTok.length === 1 ? 1 : 0.9));
    // "Priya R" vs "Priya Rani": surname initial must agree when spoken
    if (sTok.length > 1 && cTok.length > 1) {
      const sLast = sTok[sTok.length - 1].toLowerCase();
      const cLast = cTok[cTok.length - 1].toLowerCase();
      const initialOk = sLast.length === 1 || cLast.length === 1 ? sLast[0] === cLast[0] : sim(phoneticKey(sLast), phoneticKey(cLast)) >= 0.6;
      s = initialOk ? Math.max(s, sim(sFirst, cFirst)) : Math.min(s, 0.5);
    }
    best = Math.max(best, s);
  }
  return best;
}

export function matchBeneficiary(spokenName: string, candidates: BeneficiaryCandidate[]): MatchResult {
  if (!spokenName || !spokenName.trim() || !candidates.length) return { kind: "none" };
  const scored = candidates
    .map((c) => ({ c, s: nameScore(spokenName, c) }))
    .filter((x) => x.s >= MATCH_THRESHOLD)
    .sort((a, b) => b.s - a.s);
  if (!scored.length) return { kind: "none" };
  const top = scored[0].s;
  // Anything close to the best is a genuine alternative → ambiguous (never merge by name)
  const close = scored.filter((x) => top - x.s <= 0.1);
  if (close.length > 1) return { kind: "ambiguous", candidates: close.map((x) => x.c) };
  return { kind: "unique", candidate: scored[0].c, score: Number(top.toFixed(2)) };
}

// ---------------------------------------------------------------------------
// Disambiguation answers
// ---------------------------------------------------------------------------

const ORDINALS: [number, string[]][] = [
  [1, ["first", "1st", "pehla", "pehli", "pehle", "pahla", "pahli", "pahle", "pehela", "पहला", "पहली", "पहले", "முதல்", "முதலாவது", "முதல்ல", "ஒன்னாவது", "మొదటి", "మొదటిది", "ఒకటో", "ఒకటవ"]],
  [2, ["second", "2nd", "doosra", "doosri", "dusra", "dusri", "doosre", "dusre", "दूसरा", "दूसरी", "दूसरे", "இரண்டாவது", "ரெண்டாவது", "ரெண்டாவ", "రెండో", "రెండవ", "రెండోది"]],
  [3, ["third", "3rd", "teesra", "teesri", "tisra", "tisri", "तीसरा", "तीसरी", "மூன்றாவது", "மூணாவது", "మూడో", "మూడవ"]],
  [4, ["fourth", "4th", "chautha", "chauthi", "चौथा", "चौथी", "நான்காவது", "நாலாவது", "నాలుగో", "నాలుగవ"]],
];
const LAST_WORDS = ["last", "aakhri", "akhri", "antim", "आखिरी", "अंतिम", "கடைசி", "చివరి"];
const RELATION_WORDS = [
  "beti", "beta", "bachchi", "bachcha", "ladki", "ladka", "daughter", "son", "child", "mother", "maa", "amma",
  "बेटी", "बेटा", "बच्ची", "बच्चा", "माँ", "மகள்", "மகன்", "பொண்ணு", "பையன்", "அம்மா", "కూతురు", "కొడుకు", "అమ్మ", "బిడ్డ",
];
const POSSESSIVE = ["ki", "ka", "ke", "की", "का", "के", "of", "oda", "ఓడ"];

function ordinalOf(t: Token): number | undefined {
  for (const [n, ws] of ORDINALS) if (ws.some((w) => w.normalize("NFC") === t.norm || (/[஀-౿]/.test(w) && t.norm.startsWith(w.normalize("NFC"))))) return n;
  return undefined;
}

/**
 * Resolve the worker's answer to "which one?" among the offered candidates.
 * Handles displayId suffix digits, "Priya R", guardian ("Sunita ki beti"),
 * age ("teen saal wali", "4 years"), ordinals in 4 languages ("the second one",
 * "pehli wali", "இரண்டாவது", "రెండో"), "last", and plain option numbers.
 */
export function resolveDisambiguation(utterance: string, candidates: BeneficiaryCandidate[]): MatchResult {
  const toks = tokenize(utterance ?? "");
  const words = toks.filter((t) => t.kind !== "punct");
  if (!words.length || !candidates.length) return { kind: "none" };
  const one = (c: BeneficiaryCandidate, s = 1): MatchResult => ({ kind: "unique", candidate: c, score: s });

  // 1. displayId digits ("0042", "ending 42")
  for (const t of toks.filter((x) => x.kind === "num" && /^\d{2,}$/.test(x.norm))) {
    const hits = candidates.filter((c) => c.displayId.replace(/\D/g, "").endsWith(t.norm) || c.displayId.endsWith(t.norm));
    if (hits.length === 1) return one(hits[0]);
  }

  // 2. Age: "<n> saal (wali)", "<n> years", "<n> mahine"
  for (let i = 0; i < toks.length - 1; i++) {
    const t = toks[i];
    if (t.kind === "punct") continue;
    const nxt = toks[i + 1];
    const yr = tokenIs(nxt, YEAR_WORDS);
    const mo = tokenIs(nxt, MONTH_AGE_WORDS);
    if (!yr && !mo) continue;
    const v = t.kind === "num" ? Number(t.norm) : parseNumberWord(t.norm);
    if (v === undefined) continue;
    const withAge = candidates.filter((c) => c.ageMonths != null);
    const hits = withAge.filter((c) => (yr ? Math.floor((c.ageMonths as number) / 12) === v : Math.abs((c.ageMonths as number) - v) <= 1));
    if (hits.length === 1) return one(hits[0]);
    if (hits.length > 1) return { kind: "ambiguous", candidates: hits };
  }

  // 3. Guardian: "Sunita ki beti", "Sunita's daughter", "daughter of Sunita", "mother Sunita"
  const hasRelation = toks.some((t) => tokenIs(t, RELATION_WORDS)) || /'s\b/.test(utterance);
  if (hasRelation) {
    const nameWords = words.filter((t) => !tokenIs(t, RELATION_WORDS) && !POSSESSIVE.includes(t.norm) && !["wali", "vala", "wala", "the", "one", "her", "his"].includes(t.norm));
    for (const w of nameWords) {
      const key = phoneticKey(w.text.replace(/'s$/i, ""));
      const hits = candidates.filter((c) => c.guardianName && phoneticKey(c.guardianName.split(/\s+/)[0]) && sim(key, phoneticKey(c.guardianName.split(/\s+/)[0])) >= 0.75);
      if (hits.length === 1) return one(hits[0]);
    }
  }

  // 4. Name (possibly with surname initial): "Priya R"
  const byName = candidates
    .map((c) => ({ c, s: nameScore(utterance, c) }))
    .filter((x) => x.s >= 0.75)
    .sort((a, b) => b.s - a.s);
  if (byName.length === 1) return one(byName[0].c, byName[0].s);
  if (byName.length > 1) {
    const top = byName.filter((x) => byName[0].s - x.s < 0.05);
    if (top.length === 1) return one(top[0].c, top[0].s);
  }
  // initial only: "R wali", "R"
  const initials = words.filter((t) => t.script === "latin" && t.text.length === 1);
  for (const t of initials) {
    const hits = candidates.filter((c) => {
      const parts = c.name.trim().split(/\s+/);
      return parts.length > 1 && parts[parts.length - 1][0]?.toLowerCase() === t.norm;
    });
    if (hits.length === 1) return one(hits[0]);
  }

  // 5. Ordinals / last
  for (const t of words) {
    const n = ordinalOf(t);
    if (n !== undefined && n <= candidates.length) return one(candidates[n - 1]);
    if (tokenIs(t, LAST_WORDS)) return one(candidates[candidates.length - 1]);
  }
  // "number 2", "option 2", bare "2", "do" (hi) — only when the utterance is short
  if (words.length <= 3) {
    for (const t of words) {
      const v = t.kind === "num" ? Number(t.norm) : parseNumberWord(t.norm);
      if (v !== undefined && Number.isInteger(v) && v >= 1 && v <= candidates.length) return one(candidates[v - 1]);
    }
  }
  return byName.length > 1 ? { kind: "ambiguous", candidates: byName.map((x) => x.c) } : { kind: "none" };
}
