/**
 * Recognising "Sakhi" in what a speech recogniser wrote down.
 *
 * Recognisers rarely spell an Indian name the same way twice: an English one
 * hears "Sakhi" as "Saki", "Sachi", "Sucky", "Socky", "Sake he" or "Shakey"; a
 * Hindi one writes सखी, सकी, साखी or सच्ची. Close spellings count on their own.
 * Looser ones (that are also everyday words) count only after a call such as
 * "hey", "hi", "ok", "suno", "अरे" or "ஏய்", so ordinary talk does not wake her.
 */

/** Spellings that only ever mean her name. */
const STRONG = /^(?:s+h?a+(?:k+h?|ck|q|ch)(?:i+|ee|y|ie|ey|iji)|sakhiji|sakhi-ji|सखी|सखि|साखी|सकी|सक्खी|सक्की|शखी|सख़ी|सख़ि|सखीजी|சகி|சக்கி|சாகி|சகீ|సఖి|సఖీ|సకి|సఖీజీ)$/u;

/** Spellings that also mean something else: these need a call word before them. */
const LOOSE = /^(?:s[aouh]+(?:k+|kh|ck|ch|c|x)(?:i|ee|y|ey|e|ie|ay)|sake|sakshi|sakti|shakti|sathi|saathi|sexy|sockey|soccer|psyche|sachi|sacchi|sachhi|सच्ची|सच्चि|साकी|सखा|सक्षी|साक्षी|सखे|शक्ति|சக்தி|சாக்கி|సాకి|సక్కి)$/u;

/** Words that call someone: "hey", "hi", "ok", "listen", "arre", "suno", "ஏய்". */
const CALLS = new Set([
  "hey", "hei", "hay", "he", "hi", "hai", "hello", "hallo", "ok", "okay", "o", "oh", "ae", "ay", "ey", "a", "arre", "are", "suno", "listen",
  "हे", "हाय", "हेलो", "हैलो", "अरे", "ओ", "ऐ", "सुनो", "ओके",
  "ஏய்", "ஹே", "ஹாய்", "ஏ", "ஓ", "கேளு",
  "హే", "హాయ్", "ఓ", "ఏయ్", "ఏ", "వినండి",
]);

/** The words of a transcript, lower-cased, without punctuation. */
function words(text: string): string[] {
  return (text ?? "")
    .toLowerCase()
    .replace(/[“”"'’‘.,!?;:()।॥\-–—]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
}

export interface WakeMatch {
  /** What was said after her name ("go to profile"); empty when only the name was said. */
  rest: string;
  /** What was said before her name, without a call word ("thank you" in "thank you Sakhi"). */
  before: string;
}

/** Finds "Sakhi" (or "hey Sakhi") in a transcript; null when she was not called. */
export function findWake(text: string): WakeMatch | null {
  const ws = words(text);
  for (let i = 0; i < ws.length; i++) {
    const w = ws[i]!;
    const called = i > 0 && CALLS.has(ws[i - 1]!);
    // "sake he" / "sa key" / "सख ी": a name split into two pieces by the recogniser.
    const joined = i + 1 < ws.length ? w + ws[i + 1] : "";
    let used = 0;
    if (STRONG.test(w) || (called && LOOSE.test(w))) used = 1;
    else if (joined && (STRONG.test(joined) || (called && LOOSE.test(joined)))) used = 2;
    if (!used) continue;
    // Drop a polite "ji" after the name.
    let next = i + used;
    if (ws[next] === "ji" || ws[next] === "जी") next++;
    return { rest: ws.slice(next).join(" "), before: ws.slice(0, called ? i - 1 : i).join(" ") };
  }
  return null;
}

/** True when a transcript calls her by name. */
export function hasWakeWord(text: string): boolean {
  return findWake(text) !== null;
}
