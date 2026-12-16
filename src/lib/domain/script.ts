/**
 * Script detection, offset-preserving tokenization and rule-based transliteration
 * of Devanagari / Tamil / Telugu into a loose Latin key used for NAME and
 * number-word matching. Pure TypeScript, no runtime dependencies.
 */
import type { Script } from "./types";

export interface Token {
  /** Original text slice (transcript.slice(start, end)). */
  text: string;
  /** NFC + lowercase + native digits converted to ASCII. */
  norm: string;
  start: number;
  end: number;
  script: Script;
  kind: "word" | "num" | "punct";
}

export function scriptOfChar(ch: string): Script {
  const c = ch.codePointAt(0) ?? 0;
  if (c >= 0x0900 && c <= 0x097f) return "devanagari";
  if (c >= 0x0b80 && c <= 0x0bff) return "tamil";
  if (c >= 0x0c00 && c <= 0x0c7f) return "telugu";
  if ((c >= 0x41 && c <= 0x5a) || (c >= 0x61 && c <= 0x7a) || (c >= 0xc0 && c <= 0x24f)) return "latin";
  return "other";
}

/** Dominant script of a word (first non-"other" letter). */
export function scriptOf(text: string): Script {
  for (const ch of text) {
    const s = scriptOfChar(ch);
    if (s !== "other") return s;
  }
  return "other";
}

/** All scripts present in a text, in order of first appearance (digits/punct ignored). */
export function detectScripts(text: string): Script[] {
  const out: Script[] = [];
  for (const ch of text) {
    const s = scriptOfChar(ch);
    if (s !== "other" && !out.includes(s)) out.push(s);
  }
  return out;
}

const DIGIT_BASES = [0x0966 /* Devanagari */, 0x0be6 /* Tamil */, 0x0c66 /* Telugu */];

/** Convert Devanagari / Tamil / Telugu digits to ASCII digits (length-preserving). */
export function toAsciiDigits(s: string): string {
  let out = "";
  for (const ch of s) {
    const c = ch.codePointAt(0) ?? 0;
    let mapped = ch;
    for (const base of DIGIT_BASES) {
      if (c >= base && c <= base + 9) mapped = String(c - base);
    }
    out += mapped;
  }
  return out;
}

export function normalizeWord(s: string): string {
  return toAsciiDigits(s.normalize("NFC").toLowerCase()).replace(/[‌‍]/g, "");
}

/** NFC-normalize + lowercase + ASCII digits. Note: may change length; use tokens for offsets. */
export function normalizeText(s: string): string {
  return normalizeWord(s).replace(/\s+/g, " ").trim();
}

const TOKEN_RE = /[\p{L}\p{M}‌‍]+(?:'[\p{L}]+)?|\p{Nd}+(?:[.,]\p{Nd}+)?|[^\s\p{L}\p{M}\p{Nd}]/gu;

/** Tokenize, keeping UTF-16 offsets into the ORIGINAL string. */
export function tokenize(text: string): Token[] {
  const out: Token[] = [];
  TOKEN_RE.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = TOKEN_RE.exec(text))) {
    const t = m[0];
    const isNum = /^\p{Nd}/u.test(t);
    const isWord = !isNum && /^[\p{L}\p{M}]/u.test(t);
    out.push({
      text: t,
      norm: normalizeWord(t).replace(/,/g, "."),
      start: m.index,
      end: m.index + t.length,
      script: isNum ? "other" : scriptOf(t),
      kind: isNum ? "num" : isWord ? "word" : "punct",
    });
  }
  return out;
}

// ---------------------------------------------------------------------------
// Transliteration (loose, for matching only, not a scholarly scheme)
// ---------------------------------------------------------------------------

interface TranslitTable {
  cons: Record<string, string>;
  signs: Record<string, string>;
  indep: Record<string, string>;
  virama: string;
  nasal: string[];
  skip: string[];
}

const DEVA: TranslitTable = {
  cons: {
    क: "k", ख: "kh", ग: "g", घ: "gh", ङ: "n", च: "ch", छ: "chh", ज: "j", झ: "jh", ञ: "n",
    ट: "t", ठ: "th", ड: "d", ढ: "dh", ण: "n", त: "t", थ: "th", द: "d", ध: "dh", न: "n",
    प: "p", फ: "ph", ब: "b", भ: "bh", म: "m", य: "y", र: "r", ल: "l", ळ: "l", व: "v",
    श: "sh", ष: "sh", स: "s", ह: "h", क़: "k", ख़: "kh", ग़: "g", ज़: "z", ड़: "r", ढ़: "rh", फ़: "f", य़: "y",
  },
  signs: {
    "ा": "aa", "ि": "i", "ी": "ii", "ु": "u", "ू": "uu", "ृ": "ri", "े": "e", "ै": "ai",
    "ो": "o", "ौ": "au", "ॅ": "e", "ॉ": "o",
  },
  indep: {
    अ: "a", आ: "aa", इ: "i", ई: "ii", उ: "u", ऊ: "uu", ऋ: "ri", ए: "e", ऐ: "ai", ओ: "o", औ: "au", ऑ: "o", ऍ: "e",
  },
  virama: "्",
  nasal: ["ं", "ँ"],
  skip: ["़", "ः", "ऽ"],
};

const TAMIL: TranslitTable = {
  cons: {
    க: "k", ங: "n", ச: "s", ஞ: "n", ட: "t", ண: "n", த: "t", ந: "n", ப: "p", ம: "m", ய: "y",
    ர: "r", ல: "l", வ: "v", ழ: "l", ள: "l", ற: "r", ன: "n", ஜ: "j", ஷ: "sh", ஸ: "s", ஹ: "h",
  },
  signs: {
    "ா": "aa", "ி": "i", "ீ": "ii", "ு": "u", "ூ": "uu", "ெ": "e", "ே": "ee", "ை": "ai",
    "ொ": "o", "ோ": "oo", "ௌ": "au",
  },
  indep: {
    அ: "a", ஆ: "aa", இ: "i", ஈ: "ii", உ: "u", ஊ: "uu", எ: "e", ஏ: "ee", ஐ: "ai", ஒ: "o", ஓ: "oo", ஔ: "au",
  },
  virama: "்",
  nasal: [],
  skip: ["ஃ", "ௗ"],
};

const TELUGU: TranslitTable = {
  cons: {
    క: "k", ఖ: "kh", గ: "g", ఘ: "gh", ఙ: "n", చ: "ch", ఛ: "chh", జ: "j", ఝ: "jh", ఞ: "n",
    ట: "t", ఠ: "th", డ: "d", ఢ: "dh", ణ: "n", త: "t", థ: "th", ద: "d", ధ: "dh", న: "n",
    ప: "p", ఫ: "ph", బ: "b", భ: "bh", మ: "m", య: "y", ర: "r", ఱ: "r", ల: "l", ళ: "l",
    వ: "v", శ: "sh", ష: "sh", స: "s", హ: "h",
  },
  signs: {
    "ా": "aa", "ి": "i", "ీ": "ii", "ు": "u", "ూ": "uu", "ృ": "ru", "ె": "e", "ే": "ee",
    "ై": "ai", "ొ": "o", "ో": "oo", "ౌ": "au",
  },
  indep: {
    అ: "a", ఆ: "aa", ఇ: "i", ఈ: "ii", ఉ: "u", ఊ: "uu", ఋ: "ru", ఎ: "e", ఏ: "ee", ఐ: "ai", ఒ: "o", ఓ: "oo", ఔ: "au",
  },
  virama: "్",
  nasal: ["ం", "ఁ"],
  skip: ["ః"],
};

function tableFor(s: Script): TranslitTable | null {
  if (s === "devanagari") return DEVA;
  if (s === "tamil") return TAMIL;
  if (s === "telugu") return TELUGU;
  return null;
}

/** Rule-based transliteration of one word/phrase to loose lowercase Latin. */
export function transliterate(text: string): string {
  const src = text.normalize("NFC");
  let out = "";
  let pending = false; // inherent vowel pending after a consonant
  const flush = () => {
    if (pending) out += "a";
    pending = false;
  };
  const chars = Array.from(src);
  for (let i = 0; i < chars.length; i++) {
    let ch = chars[i];
    const t = tableFor(scriptOfChar(ch));
    if (!t) {
      flush();
      out += ch.toLowerCase();
      continue;
    }
    // Devanagari nukta consonants may arrive decomposed.
    if (chars[i + 1] === "़" && t.cons[ch + "़"]) {
      ch = ch + "़";
      i++;
    }
    if (t.cons[ch] !== undefined) {
      flush();
      out += t.cons[ch];
      pending = true;
    } else if (t.signs[ch] !== undefined) {
      pending = false;
      out += t.signs[ch];
    } else if (ch === t.virama) {
      pending = false;
    } else if (t.nasal.includes(ch)) {
      flush();
      out += "n";
    } else if (t.indep[ch] !== undefined) {
      flush();
      out += t.indep[ch];
    } else if (t.skip.includes(ch)) {
      continue;
    } else {
      flush();
      out += ch;
    }
  }
  flush();
  return out;
}

/**
 * Loose phonetic key: transliterate native scripts, then collapse vowel length,
 * aspirates (bh to b, th to t and so on), v/w, sh/s, z/j, doubled letters and a trailing 'a'.
 */
export function phoneticKey(text: string): string {
  let s = transliterate(text).toLowerCase();
  s = s.replace(/[^a-z]/g, "");
  s = s
    .replace(/chh/g, "ch")
    .replace(/kh/g, "k")
    .replace(/gh/g, "g")
    .replace(/jh/g, "j")
    .replace(/th/g, "t")
    .replace(/dh/g, "d")
    .replace(/ph/g, "p")
    .replace(/bh/g, "b")
    .replace(/rh/g, "r")
    .replace(/sh/g, "s")
    .replace(/w/g, "v")
    .replace(/z/g, "j")
    .replace(/q/g, "k")
    .replace(/x/g, "ks")
    .replace(/aa/g, "a")
    .replace(/ee/g, "i")
    .replace(/ii/g, "i")
    .replace(/oo/g, "u")
    .replace(/uu/g, "u")
    .replace(/chch/g, "ch")
    .replace(/(.)\1+/g, "$1");
  if (s.length > 2) s = s.replace(/h$/, "");
  if (s.length > 2) s = s.replace(/a$/, "");
  return s;
}

/** Levenshtein edit distance. */
export function editDistance(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[b.length];
}

/** 0..1 similarity of two phonetic keys. */
export function keySimilarity(a: string, b: string): number {
  if (!a || !b) return 0;
  if (a === b) return 1;
  return 1 - editDistance(a, b) / Math.max(a.length, b.length);
}
