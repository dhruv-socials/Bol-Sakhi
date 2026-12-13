/**
 * Deterministic multilingual extractor: transcript → ExtractionResult.
 *
 * Numbers are associated with field keywords by proximity, direction, clause
 * boundaries and grammatical cues (recipient markers "ko"/-க்கு/-కి, "got/received"),
 * never by position alone. Every field carries evidence spans into the ORIGINAL
 * transcript. Self-corrections ("25... nahi, 26") are detected and recorded.
 */
import type {
  BeneficiaryCategory,
  DraftKind,
  Evidence,
  ExtractedField,
  ExtractionResult,
  FieldKey,
  Intent,
  Lang,
  Observation,
  ObservationCode,
} from "./types";
import { detectScripts, tokenize, type Token } from "./script";
import { parseNumbersInTokens, parseNumberWord, type NumberSpan } from "./numbers";
import {
  CANCEL_WORDS,
  CATEGORY_KEYWORDS,
  CLAUSE_BREAKS,
  CONFIRM_WORDS,
  CORRECTION_CUES,
  COUNT_NOUNS,
  DATE_WORDS,
  DENY_WORDS,
  FIELD_KEYWORDS,
  GUARDIAN_CUES,
  INTENT_KEYWORDS,
  MONTHS,
  MONTH_AGE_WORDS,
  NAME_CUES,
  NEGATION_POST,
  NEGATION_PRE,
  NON_NAME_WORDS,
  OBSERVATION_KEYWORDS,
  RECIPIENT_WORDS,
  REPEAT_WORDS,
  SEX_KEYWORDS,
  STOP_WORDS,
  YEAR_WORDS,
  findPhrases,
  tokenIs,
  type CountField,
  type PhraseHit,
} from "./lexicon";

export interface ExtractContext {
  lang: Lang;
  /** Field being asked about (clarification answer). */
  expecting?: FieldKey;
  draftKind?: DraftKind;
  /** ISO yyyy-mm-dd, injected for determinism. */
  today: string;
}

const FILLERS = [
  "hai", "hain", "tha", "the", "thi", "thay", "is", "was", "were", "are", "a", "of", "total", "sirf", "only", "about",
  "around", "approx", "approximately", "lagbhag", "kul", "to", "toh", "ji", "um", "uh", "hmm", "please", "it", "its",
  "it's", "that", "be", "should", "abhi", "bhi", "ne", "mein", "me", "today", "aaj",
  "है", "था", "थे", "थी", "हैं", "कुल", "लगभग", "सिर्फ", "तो", "जी",
  "ஆச்சு", "தான்", "மொத்தம்", "சுமார்",
  "ఉంది", "ఉన్నారు", "మొత్తం", "సుమారు",
];

const PUNCT_BREAK = /^[,;.!?|।॥…]$/;

// ---------------------------------------------------------------------------
// Date helpers (pure, UTC-based on ISO dates)
// ---------------------------------------------------------------------------

export function addDaysISO(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function isValidISODate(iso: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  const d = new Date(`${iso}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === iso;
}

function isoFrom(y: number, m: number, d: number): string {
  return `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

interface DateHit {
  value: string;
  first: number;
  last: number;
  confidence: number;
}

function monthOf(tok: Token | undefined): number | undefined {
  if (!tok || tok.kind !== "word") return undefined;
  for (const [m, words] of Object.entries(MONTHS)) {
    if (words.some((w) => w.normalize("NFC") === tok.norm)) return Number(m);
  }
  return undefined;
}

function resolveYear(today: string, m: number, d: number, y?: number): string {
  const ty = Number(today.slice(0, 4));
  if (y !== undefined) return isoFrom(y < 100 ? 2000 + y : y, m, d);
  let iso = isoFrom(ty, m, d);
  // A spoken day-month without year that would be in the future refers to last year.
  if (isValidISODate(iso) && iso > today) iso = isoFrom(ty - 1, m, d);
  return iso;
}

function findDates(toks: Token[], today: string, lang: Lang): DateHit[] {
  const out: DateHit[] = [];
  const rel: [keyof typeof DATE_WORDS, number][] = [["dayBefore", -2], ["yesterday", -1], ["today", 0]];
  const used = new Set<number>();
  for (const [k, delta] of rel) {
    for (const h of findPhrases(toks, DATE_WORDS[k], { skip: used })) {
      for (let i = h.first; i <= h.last; i++) used.add(i);
      out.push({ value: addDaysISO(today, delta), first: h.first, last: h.last, confidence: k === "yesterday" ? 0.85 : 0.95 });
    }
  }
  for (let i = 0; i < toks.length; i++) {
    const t = toks[i];
    if (used.has(i)) continue;
    // yyyy-mm-dd
    if (t.kind === "num" && /^\d{4}$/.test(t.norm) && toks[i + 1]?.text === "-" && toks[i + 2]?.kind === "num" && toks[i + 3]?.text === "-" && toks[i + 4]?.kind === "num") {
      out.push({ value: isoFrom(Number(t.norm), Number(toks[i + 2].norm), Number(toks[i + 4].norm)), first: i, last: i + 4, confidence: 0.95 });
      i += 4;
      continue;
    }
    // dd/mm(/yyyy) or dd-mm
    if (t.kind === "num" && /^\d{1,2}$/.test(t.norm) && (toks[i + 1]?.text === "/" || toks[i + 1]?.text === "-") && toks[i + 2]?.kind === "num" && /^\d{1,2}$/.test(toks[i + 2].norm) && toks[i + 1].end === toks[i + 2].start && t.end === toks[i + 1].start) {
      const d = Number(t.norm);
      const m = Number(toks[i + 2].norm);
      let last = i + 2;
      let y: number | undefined;
      if (toks[i + 3]?.text === toks[i + 1].text && toks[i + 4]?.kind === "num" && /^\d{2,4}$/.test(toks[i + 4].norm)) {
        y = Number(toks[i + 4].norm);
        last = i + 4;
      }
      out.push({ value: resolveYear(today, m, d, y), first: i, last, confidence: 0.9 });
      i = last;
      continue;
    }
    // "12 December (2026)" / "बारह दिसंबर" / "twelfth"? (cardinal only)
    const m1 = monthOf(toks[i + 1]);
    if (m1 && (t.kind === "num" || t.kind === "word")) {
      const d = t.kind === "num" ? Number(t.norm) : parseNumberWord(t.norm, lang);
      if (d !== undefined && Number.isInteger(d) && d >= 1 && d <= 31) {
        let last = i + 1;
        let y: number | undefined;
        if (toks[i + 2]?.kind === "num" && /^\d{4}$/.test(toks[i + 2].norm)) {
          y = Number(toks[i + 2].norm);
          last = i + 2;
        }
        out.push({ value: resolveYear(today, m1, d, y), first: i, last, confidence: 0.9 });
        i = last;
        continue;
      }
    }
    // "December 12"
    const m2 = monthOf(t);
    if (m2 && toks[i + 1]?.kind === "num" && /^\d{1,2}$/.test(toks[i + 1].norm)) {
      const d = Number(toks[i + 1].norm);
      if (d >= 1 && d <= 31) {
        out.push({ value: resolveYear(today, m2, d), first: i, last: i + 1, confidence: 0.9 });
        i += 1;
      }
    }
  }
  return out.sort((a, b) => a.first - b.first);
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function ev(transcript: string, toks: Token[], first: number, last: number): Evidence {
  const start = toks[first].start;
  const end = toks[last].end;
  return { start, end, text: transcript.slice(start, end) };
}

function evSpan(transcript: string, start: number, end: number): Evidence {
  return { start, end, text: transcript.slice(start, end) };
}

function field<T>(value: T, evidence: Evidence[], confidence: number): ExtractedField<T> {
  return { value, evidence, method: "deterministic", confidence: Math.max(0, Math.min(1, Number(confidence.toFixed(2)))) };
}

function isBreak(t: Token): boolean {
  return (t.kind === "punct" && PUNCT_BREAK.test(t.text)) || tokenIs(t, CLAUSE_BREAKS);
}

function isDative(t: Token | undefined): boolean {
  if (!t || t.kind !== "word") return false;
  if (tokenIs(t, RECIPIENT_WORDS)) return true;
  // Tamil dative -க்கு, Telugu dative -కి / -కు
  return /(க்கு|க்கி|కి|కు)$/.test(t.norm);
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

const COUNT_FIELDS: CountField[] = ["attendance", "hotMeals", "thrDistributed", "weightKg"];
const NUMERIC_EXPECT: FieldKey[] = ["attendance", "hotMeals", "thrDistributed", "weightKg", "ageMonths"];

interface NumInfo extends NumberSpan {
  supersedes?: NumInfo;
  supersededBy?: NumInfo;
}

export function extract(transcript: string, ctx: ExtractContext): ExtractionResult {
  const toks = tokenize(transcript ?? "");
  const normalized = toks.map((t) => t.norm).join(" ");
  const scripts = detectScripts(transcript ?? "");
  const fields: ExtractionResult["fields"] = {};
  const selfCorrected: FieldKey[] = [];
  const consumed = new Set<number>();

  const base: ExtractionResult = {
    transcript,
    normalized,
    scripts,
    intent: "unknown",
    intentConfidence: 0,
    fields,
    observations: [],
    selfCorrected,
    unassignedNumbers: [],
    method: "deterministic",
  };
  if (!toks.some((t) => t.kind !== "punct")) return base;

  // 1. Observations (consume their tokens so "khana nahi kha raha" isn't a meal keyword)
  const observations: Observation[] = [];
  const obsHits: { code: ObservationCode; hit: PhraseHit }[] = [];
  for (const [code, list] of Object.entries(OBSERVATION_KEYWORDS) as [ObservationCode, string[]][]) {
    for (const h of findPhrases(toks, list, { skip: consumed })) {
      obsHits.push({ code, hit: h });
      for (let i = h.first; i <= h.last; i++) consumed.add(i);
    }
  }
  obsHits.sort((a, b) => a.hit.first - b.hit.first);
  const obsTokenSet = new Set<number>();
  obsHits.forEach(({ hit }) => {
    for (let i = hit.first; i <= hit.last; i++) obsTokenSet.add(i);
  });
  for (const { code, hit } of obsHits) {
    let negated = false;
    let negEnd = hit.end;
    let negStart = hit.start;
    // post-negation (hi/ta/te + "fever no")
    for (let j = hit.last + 1, n = 0; j < toks.length && n < 3; j++) {
      const t = toks[j];
      if (obsTokenSet.has(j) || isBreak(t)) break;
      if (t.kind === "punct") continue;
      n++;
      if (tokenIs(t, NEGATION_POST) || /(இல்லை|லேదు)$/.test(t.norm)) {
        negated = true;
        negEnd = t.end;
        break;
      }
    }
    // pre-negation ("no fever", "not eating" handled as its own phrase)
    if (!negated) {
      for (let j = hit.first - 1, n = 0; j >= 0 && n < 3; j--) {
        const t = toks[j];
        if (obsTokenSet.has(j) || isBreak(t)) break;
        if (t.kind === "punct") continue;
        n++;
        if (tokenIs(t, NEGATION_PRE) || ["no", "not", "without", "bina", "बिना"].includes(t.norm)) {
          negated = true;
          negStart = t.start;
          break;
        }
      }
    }
    // Tamil fused negation e.g. "காய்ச்சலில்லை"
    if (!negated && /இல்லை$/.test(toks[hit.last].norm) && code !== "not_eating") negated = true;
    observations.push({ code, negated, evidence: evSpan(transcript, negStart, negEnd) });
  }
  base.observations = observations;

  // 2. Dates
  const dates = findDates(toks, ctx.today, ctx.lang);
  for (const d of dates) for (let i = d.first; i <= d.last; i++) consumed.add(i);

  // 3. Ages ("3 saal", "18 mahine") — consumed so they never become counts/weights
  const numsAll = parseNumbersInTokens(toks, { lang: ctx.lang, skip: consumed }).map((n) => ({
    ...n,
    text: transcript.slice(n.start, n.end),
  })) as NumInfo[];
  const ageNums: { months: number; n: NumInfo; last: number }[] = [];
  const nums: NumInfo[] = [];
  for (const n of numsAll) {
    const next = toks[n.tokenRange[1] + 1];
    if (!n.unit && next && tokenIs(next, YEAR_WORDS)) {
      ageNums.push({ months: Math.round(n.value * 12), n, last: n.tokenRange[1] + 1 });
    } else if (!n.unit && next && tokenIs(next, MONTH_AGE_WORDS)) {
      ageNums.push({ months: Math.round(n.value), n, last: n.tokenRange[1] + 1 });
    } else nums.push(n);
  }

  // 4. Self-corrections between consecutive numbers: "25... nahi, 26" / "32, sorry 26"
  const cueHits = findPhrases(toks, CORRECTION_CUES);
  const cueAt = new Set<number>();
  cueHits.forEach((h) => {
    for (let i = h.first; i <= h.last; i++) cueAt.add(i);
  });
  for (let i = 1; i < nums.length; i++) {
    const prev = nums[i - 1];
    const cur = nums[i];
    if (!!prev.unit !== !!cur.unit && !(prev.unit && cur.unit)) {
      // allow "10 kilo... nahi 11" (unit only on first) — same kind if one is unit-less weight-ish decimal
      if (!(prev.unit && !cur.unit)) continue;
    }
    let sawCue = false;
    let ok = true;
    let words = 0;
    for (let j = prev.tokenRange[1] + 1; j < cur.tokenRange[0]; j++) {
      const t = toks[j];
      if (t.kind === "punct") continue;
      words++;
      if (cueAt.has(j)) sawCue = true;
      else if (!tokenIs(t, FILLERS) && !tokenIs(t, COUNT_NOUNS)) ok = false;
    }
    if (ok && sawCue && words <= 4) {
      prev.supersededBy = cur;
      cur.supersedes = prev;
      if (prev.unit && !cur.unit) {
        cur.unit = prev.unit;
        cur.kg = prev.unit === "g" ? cur.value / 1000 : cur.value;
      }
    }
  }
  // Chain heads: the first number of a correction chain carries the association.
  const heads = nums.filter((n) => !n.supersedes);
  const finalOf = (n: NumInfo): NumInfo => (n.supersededBy ? finalOf(n.supersededBy) : n);

  // 5. Field keyword hits (skip consumed observation/date tokens)
  const kwHits: { field: CountField; hit: PhraseHit }[] = [];
  const kwUsed = new Set<number>(consumed);
  // weight & THR first (more specific), then meals, then attendance
  for (const f of ["weightKg", "thrDistributed", "hotMeals", "attendance"] as CountField[]) {
    for (const h of findPhrases(toks, FIELD_KEYWORDS[f], { skip: kwUsed })) {
      kwHits.push({ field: f, hit: h });
      for (let i = h.first; i <= h.last; i++) kwUsed.add(i);
    }
  }
  const numTokenOwner = new Map<number, NumInfo>();
  for (const n of nums) for (let i = n.tokenRange[0]; i <= n.tokenRange[1]; i++) numTokenOwner.set(i, n);

  const contextKind: DraftKind | undefined = ctx.draftKind;

  // 6. Score (number, field) pairs
  type Pair = { n: NumInfo; field: CountField; score: number; hit?: PhraseHit };
  const pairs: Pair[] = [];
  for (const n of heads) {
    const fin = finalOf(n);
    if (n.unit || fin.unit) {
      pairs.push({ n, field: "weightKg", score: 1, hit: kwHits.find((k) => k.field === "weightKg")?.hit });
      continue;
    }
    // recipient cue right after the (final) number, skipping count nouns: "26 bachchon ko", "26 பேருக்கு", "26 మందికి"
    let recipient = false;
    for (let j = fin.tokenRange[1] + 1, c = 0; j < toks.length && c < 3; j++) {
      const t = toks[j];
      if (t.kind === "punct") break;
      c++;
      if (isDative(t)) {
        recipient = true;
        break;
      }
      if (!tokenIs(t, COUNT_NOUNS) && !tokenIs(t, FILLERS)) break;
    }
    for (const { field: f, hit } of kwHits) {
      const before = hit.last < n.tokenRange[0];
      const lo = before ? hit.last + 1 : fin.tokenRange[1] + 1;
      const hi = before ? n.tokenRange[0] - 1 : hit.first - 1;
      let dist = 0;
      let crossing = false;
      let blocked = false;
      for (let j = lo; j <= hi; j++) {
        const t = toks[j];
        if (isBreak(t)) crossing = true;
        if (t.kind === "punct") continue;
        const owner = numTokenOwner.get(j);
        if (owner && owner !== n && finalOf(owner) !== fin && owner.supersedes !== n && !isInChain(owner, n)) blocked = true;
        if (owner) continue;
        if (tokenIs(t, COUNT_NOUNS) || tokenIs(t, FILLERS)) {
          dist += 0.3;
          continue;
        }
        dist += 1;
      }
      if (blocked) continue;
      if (f === "weightKg" && !n.isDecimal && fin.value > 200) continue;
      let score = 1 - 0.12 * dist - (crossing ? 0.45 : 0);
      if (before && dist < 0.5) score += 0.05;
      if (recipient) score += f === "attendance" ? -0.35 : 0.1;
      if (fin.isDecimal && f !== "weightKg") score -= 0.2;
      if (f === "weightKg" && contextKind === "daily_record") score -= 0.3;
      if (f !== "weightKg" && contextKind === "home_visit") score -= 0.3;
      if (score >= 0.35) pairs.push({ n, field: f, score, hit });
    }
  }
  pairs.sort((a, b) => b.score - a.score || a.n.start - b.n.start);
  const assignedNum = new Set<NumInfo>();
  const assignedField = new Set<string>();
  for (const p of pairs) {
    if (assignedNum.has(p.n) || assignedField.has(p.field)) continue;
    assignedNum.add(p.n);
    assignedField.add(p.field);
    const fin = finalOf(p.n);
    const value = p.field === "weightKg" ? (fin.kg ?? fin.value) : fin.value;
    const evidence: Evidence[] = [evSpan(transcript, fin.start, fin.end)];
    if (p.hit) evidence.push(evSpan(transcript, p.hit.start, p.hit.end));
    fields[p.field] = field(value, evidence, 0.55 + 0.4 * Math.min(1, p.score));
    if (fin !== p.n) selfCorrected.push(p.field);
  }

  // 7. Expecting: a bare number answers the pending question
  let leftovers = heads.filter((n) => !assignedNum.has(n));
  const cuePresent = cueHits.length > 0;
  if (ctx.expecting && NUMERIC_EXPECT.includes(ctx.expecting) && !fields[ctx.expecting]) {
    const pool = ctx.expecting === "weightKg" ? [...leftovers.filter((n) => finalOf(n).unit), ...leftovers] : leftovers;
    const ageCand = ctx.expecting === "ageMonths" ? ageNums[ageNums.length - 1] : undefined;
    if (ageCand) {
      fields.ageMonths = field(ageCand.months, [ev(transcript, toks, ageCand.n.tokenRange[0], ageCand.last)], 0.9);
    } else if (pool.length) {
      const pick = pool[pool.length - 1];
      const fin = finalOf(pick);
      const value = ctx.expecting === "weightKg" ? (fin.kg ?? fin.value) : fin.value;
      fields[ctx.expecting] = field(value, [evSpan(transcript, fin.start, fin.end)], pool.length === 1 ? 0.9 : 0.7);
      assignedNum.add(pick);
      if (fin !== pick || cuePresent) selfCorrected.push(ctx.expecting);
      leftovers = leftovers.filter((n) => n !== pick);
    }
  }
  // Home visit: a lone decimal / unit-less plausible weight with no keyword → weight (lower confidence)
  if (!fields.weightKg && (contextKind === "home_visit") && leftovers.length === 1 && finalOf(leftovers[0]).isDecimal) {
    const fin = finalOf(leftovers[0]);
    fields.weightKg = field(fin.value, [evSpan(transcript, fin.start, fin.end)], 0.6);
    leftovers = [];
  }
  base.unassignedNumbers = leftovers.map((n) => {
    const fin = finalOf(n);
    return { value: fin.kg ?? fin.value, evidence: evSpan(transcript, fin.start, fin.end) };
  });

  // 8. Ages
  if (ageNums.length && !fields.ageMonths) {
    const a = ageNums[0];
    fields.ageMonths = field(a.months, [ev(transcript, toks, a.n.tokenRange[0], a.last)], 0.85);
  }

  // 9. Category (registration)
  for (const [cat, list] of Object.entries(CATEGORY_KEYWORDS) as [BeneficiaryCategory, string[]][]) {
    const h = findPhrases(toks, list, { skip: consumed })[0];
    if (h && !fields.category) {
      // "pregnant"/"lactating" beat a generic "child"
      fields.category = field(cat, [evSpan(transcript, h.start, h.end)], 0.85);
    } else if (h && fields.category && fields.category.value === "child" && cat !== "child") {
      fields.category = field(cat, [evSpan(transcript, h.start, h.end)], 0.85);
    }
  }

  // 9b. Sex (registration of a child: "ladka", "girl", "பையன்")
  for (const [sex, list] of Object.entries(SEX_KEYWORDS) as ["male" | "female", string[]][]) {
    const h = findPhrases(toks, list)[0];
    if (h && !fields.sex) fields.sex = field(sex, [evSpan(transcript, h.start, h.end)], 0.85);
  }

  // 10. Names: the guardian ("maa ka naam Kamla") first, then the person, from the remaining words
  const guardian = extractGuardian(transcript, toks);
  const nameToks = guardian ? toks.filter((_, i) => !guardian.used.has(i)) : toks;
  let name = extractName(transcript, nameToks, ctx);
  // 11. Intent
  const { intent, confidence } = detectIntent(toks, ctx, fields, observations, name !== undefined || guardian !== undefined);
  base.intent = intent;
  base.intentConfidence = confidence;

  const kind: DraftKind | undefined =
    ctx.draftKind ?? (intent === "daily_record" || intent === "home_visit" || intent === "register_beneficiary" ? intent : undefined);

  // Registration said in one breath ("Ravi, 2 saal ka ladka"): the first plausible name is the person.
  if (!name && kind === "register_beneficiary" && ctx.expecting !== "guardianName") {
    const skip = new Set<number>();
    for (const list of [...Object.values(INTENT_KEYWORDS), ...Object.values(CATEGORY_KEYWORDS)]) {
      for (const h of findPhrases(nameToks, list)) for (let i = h.first; i <= h.last; i++) skip.add(i);
    }
    for (let i = 0; i < nameToks.length && !name; i++) if (!skip.has(i)) name = nameSpan(transcript, nameToks, i, true, 0.7);
  }
  if (guardian && (kind === "register_beneficiary" || ctx.expecting === "guardianName")) {
    fields.guardianName = field(guardian.hit.value, [guardian.hit.evidence], guardian.hit.confidence);
  }
  if (name) {
    if (ctx.expecting === "guardianName" && !fields.guardianName) fields.guardianName = field(name.value, [name.evidence], name.confidence);
    else if (kind === "register_beneficiary" || ctx.expecting === "name") fields.name = field(name.value, [name.evidence], name.confidence);
    else fields.beneficiaryName = field(name.value, [name.evidence], name.confidence);
  }
  if (dates.length) {
    const d = dates[dates.length - 1];
    const key: FieldKey = kind === "home_visit" ? "visitDate" : kind === "register_beneficiary" ? "expectedDeliveryDate" : "date";
    if (kind !== "register_beneficiary" || ctx.expecting === "expectedDeliveryDate" || fields.category?.value === "pregnant") {
      fields[ctx.expecting === "visitDate" || ctx.expecting === "date" || ctx.expecting === "expectedDeliveryDate" ? ctx.expecting : key] =
        field(d.value, [ev(transcript, toks, d.first, d.last)], d.confidence);
    }
  }
  // Drop fields that don't belong to the active kind
  if (kind !== "register_beneficiary") delete fields.sex;
  if (kind === "daily_record") {
    delete fields.beneficiaryName;
    delete fields.weightKg;
    delete fields.ageMonths;
    delete fields.category;
  }
  if (kind === "home_visit") {
    delete fields.attendance;
    delete fields.hotMeals;
    delete fields.thrDistributed;
    delete fields.category;
    delete fields.ageMonths;
  }
  if (kind === "register_beneficiary") {
    delete fields.attendance;
    delete fields.hotMeals;
    delete fields.thrDistributed;
  }
  base.selfCorrected = selfCorrected.filter((f, i, a) => a.indexOf(f) === i && fields[f] !== undefined);
  return base;
}

function isInChain(a: NumInfo, b: NumInfo): boolean {
  let x: NumInfo | undefined = b;
  while (x) {
    if (x === a) return true;
    x = x.supersededBy;
  }
  return false;
}

// ---------------------------------------------------------------------------
// Names
// ---------------------------------------------------------------------------

interface NameHit {
  value: string;
  evidence: Evidence;
  confidence: number;
}

const LEX_ALL: string[][] = [
  ...Object.values(FIELD_KEYWORDS),
  ...Object.values(INTENT_KEYWORDS),
  ...Object.values(DATE_WORDS),
  ...(Object.values(OBSERVATION_KEYWORDS) as string[][]),
  COUNT_NOUNS,
  CONFIRM_WORDS,
  DENY_WORDS,
  CANCEL_WORDS,
  FILLERS,
];

function isNameToken(t: Token | undefined): boolean {
  if (!t || t.kind !== "word") return false;
  const n = t.norm.replace(/'s$/, "");
  if (NON_NAME_WORDS.has(n)) return false;
  if (n.length < 2 && t.script === "latin") return false;
  if (parseNumberWord(n) !== undefined && t.script !== "latin") return false;
  if (t.script === "latin" && parseNumberWord(n, "en") !== undefined) return false;
  if (LEX_ALL.some((l) => tokenIs(t, l))) return false;
  if (tokenIs(t, YEAR_WORDS) || tokenIs(t, MONTH_AGE_WORDS)) return false;
  return true;
}

function nameSpan(transcript: string, toks: Token[], i: number, allowSecond: boolean, conf: number): NameHit | undefined {
  const t = toks[i];
  if (!isNameToken(t)) return undefined;
  let last = i;
  const n2 = toks[i + 1];
  // "Priya R" / "Priya Sharma": second Latin token that is capitalized or a single initial
  if (allowSecond && t.script === "latin" && !/'s$/i.test(t.text) && n2 && n2.kind === "word" && n2.script === "latin" && n2.start === t.end + 1) {
    const cap = /^[A-Z]/.test(n2.text);
    if ((cap || n2.text.length === 1) && isNameToken(n2) || (n2.text.length === 1 && /^[A-Za-z]$/.test(n2.text))) last = i + 1;
  }
  let end = toks[last].end;
  let text = transcript.slice(t.start, end);
  if (/'s$/i.test(text)) {
    end -= 2;
    text = text.slice(0, -2);
  }
  // Trailing "." after an initial ("Priya R.")
  if (toks[last + 1]?.text === "." && toks[last].text.length === 1) {
    end = toks[last + 1].end;
    text = transcript.slice(t.start, end);
  }
  return { value: text.replace(/\.$/, "").trim(), evidence: evSpan(transcript, t.start, end), confidence: conf };
}

const NAME_AFTER_CUES = ["visited", "visit to", "visit", "went to", "saw", "met", "checked on", "checked", "for", "of"];
const NAME_BEFORE_CUES = [
  "ke ghar", "ki ghar", "ke yahan", "ke yaha", "ke yahaan", "ka ghar", "ka vajan", "ka wajan", "ki vajan", "ka weight", "ki weight",
  "ke ghr", "ka bachcha", "ki bachchi", "ka beta", "ki beti",
  "के घर", "के यहाँ", "के यहां", "का वजन", "का वज़न", "की बेटी", "का बेटा",
  "வீட்டுக்கு", "வீட்டுக்குப்", "வீட்டுல", "வீட்டில்", "வீட்டுக்கு", "ஓட", "எடை*",
  "ఇంటికి", "ఇంట్లో", "వాళ్ళ ఇంటికి", "వాళ్ల ఇంటికి", "బరువు*",
  "house", "home", "'s house", "'s home",
];

const GUARDIAN_GLUE = ["ka", "ki", "ke", "naam", "name", "is", "hai", "ji", "का", "की", "के", "नाम", "है", "जी", "பெயர்", "పేరు"];

/** "maa ka naam Kamla", "mother Selvi", "அம்மா பெயர் செல்வி": the guardian's name and the words it used. */
function extractGuardian(transcript: string, toks: Token[]): { hit: NameHit; used: Set<number> } | undefined {
  const category = new Set<number>();
  for (const list of Object.values(CATEGORY_KEYWORDS)) for (const h of findPhrases(toks, list)) for (let i = h.first; i <= h.last; i++) category.add(i);
  for (const h of findPhrases(toks, GUARDIAN_CUES)) {
    // "lactating mother", "धात्री माँ" describe the person, not a guardian.
    if (category.has(h.first) || category.has(h.first - 1)) continue;
    const used = new Set<number>();
    for (let i = h.first; i <= h.last; i++) used.add(i);
    let j = h.last + 1;
    while (toks[j] && (toks[j].kind === "punct" || GUARDIAN_GLUE.includes(toks[j].norm))) used.add(j++);
    const hit = nameSpan(transcript, toks, j, true, 0.8);
    if (!hit) continue;
    for (let i = j; i < toks.length && toks[i].start < hit.evidence.end; i++) used.add(i);
    return { hit, used };
  }
  return undefined;
}

function extractName(transcript: string, toks: Token[], ctx: ExtractContext): NameHit | undefined {
  // a) explicit name cue: "naam Priya hai", "name is Priya", "பெயர் பிரியா", "పేరు ప్రియ"
  for (const h of findPhrases(toks, NAME_CUES)) {
    let j = h.last + 1;
    while (toks[j] && (toks[j].kind === "punct" || ["is", "hai", "he", "ka", "ki", "nu"].includes(toks[j].norm))) j++;
    const after = nameSpan(transcript, toks, j, true, 0.85);
    if (after) return after;
    // "Priya naam hai"
    const before = nameSpan(transcript, toks, h.first - 1, false, 0.8);
    if (before) return before;
  }
  // b) "<Name> ke ghar", "<Name>'s house", "பிரியா வீட்டுக்கு", "ప్రియ ఇంటికి"
  for (const h of findPhrases(toks, NAME_BEFORE_CUES)) {
    const i = h.first - 1;
    if (toks[i]?.kind === "punct") continue;
    // allow "Priya R ke ghar"
    if (toks[i] && toks[i].script === "latin" && toks[i].text.length === 1 && isNameToken(toks[i - 1])) {
      return nameSpan(transcript, toks, i - 1, true, 0.85);
    }
    // Telugu "ప్రియ వాళ్ళ ఇంటికి" handled by the phrase; Tamil possessive "பிரியாவோட"
    const nh = nameSpan(transcript, toks, i, false, 0.85);
    if (nh) return nh;
  }
  // possessive anywhere: "Priya's"
  for (let i = 0; i < toks.length; i++) {
    // "Priya's" is a name; "Let's", "It's", "What's" are not.
    if (/'s$/i.test(toks[i].text) && /^[A-Z]/.test(toks[i].text) && !NON_NAME_WORDS.has(toks[i].norm) && !NON_NAME_WORDS.has(toks[i].norm.replace(/'s$/, ""))) {
      const nh = nameSpan(transcript, toks, i, false, 0.8);
      if (nh) return nh;
    }
  }
  // c) "visited Priya", "went to Priya", "met Sunita"
  for (const h of findPhrases(toks, NAME_AFTER_CUES)) {
    const nh = nameSpan(transcript, toks, h.last + 1, true, 0.85);
    if (nh && (toks[h.last + 1].script !== "latin" || /^[A-Z]/.test(toks[h.last + 1].text) || h.pattern !== "for")) {
      if (h.pattern === "for" || h.pattern === "of") {
        if (/^[A-Z]/.test(toks[h.last + 1].text)) return nh;
        continue;
      }
      return nh;
    }
  }
  // d) expecting a name: take the first plausible name token(s)
  if (ctx.expecting === "beneficiaryName" || ctx.expecting === "name" || ctx.expecting === "guardianName") {
    const intentWords = new Set<number>();
    for (const list of Object.values(INTENT_KEYWORDS)) for (const h of findPhrases(toks, list)) for (let i = h.first; i <= h.last; i++) intentWords.add(i);
    for (let i = 0; i < toks.length; i++) {
      if (intentWords.has(i)) continue;
      const nh = nameSpan(transcript, toks, i, true, 0.75);
      if (nh) return nh;
    }
  }
  return undefined;
}

// ---------------------------------------------------------------------------
// Intent
// ---------------------------------------------------------------------------

function wordsOnly(toks: Token[]) {
  return toks.filter((t) => t.kind !== "punct");
}

function onlyFrom(toks: Token[], lists: readonly (readonly string[])[]): boolean {
  const ws = wordsOnly(toks);
  if (!ws.length) return false;
  const covered = new Set<number>();
  for (const l of lists) for (const h of findPhrases(toks, l)) for (let i = h.first; i <= h.last; i++) covered.add(i);
  return toks.every((t, i) => t.kind === "punct" || covered.has(i));
}

function detectIntent(
  toks: Token[],
  ctx: ExtractContext,
  fields: ExtractionResult["fields"],
  observations: Observation[],
  hasName: boolean,
): { intent: Intent; confidence: number } {
  const ws = wordsOnly(toks);
  const has = (l: readonly string[]) => findPhrases(toks, l).length > 0;
  const dataFields = (["attendance", "hotMeals", "thrDistributed", "weightKg", "ageMonths", "category"] as FieldKey[]).filter((f) => fields[f]);

  if (has(CANCEL_WORDS) && dataFields.length === 0) return { intent: "cancel", confidence: 0.9 };
  if (ws.length <= 3 && has(STOP_WORDS) && dataFields.length === 0) return { intent: "stop", confidence: 0.85 };

  if (dataFields.length === 0 && !hasName) {
    if (has(INTENT_KEYWORDS.briefing)) return { intent: "briefing", confidence: 0.9 };
    if (has(INTENT_KEYWORDS.show_followups)) return { intent: "show_followups", confidence: 0.9 };
    if (has(INTENT_KEYWORDS.show_tasks) && ws.length <= 5) return { intent: "show_tasks", confidence: 0.85 };
    if (has(INTENT_KEYWORDS.resume) && ws.length <= 4) return { intent: "resume", confidence: 0.85 };
  }

  // Short conversational control utterances
  if (dataFields.length === 0 && !hasName && ws.length <= 6) {
    if (onlyFrom(toks, [CONFIRM_WORDS, FILLERS])) return { intent: "confirm", confidence: 0.8 };
    if (onlyFrom(toks, [DENY_WORDS, FILLERS])) return { intent: "deny", confidence: 0.8 };
    if (onlyFrom(toks, [REPEAT_WORDS, FILLERS])) return { intent: "repeat", confidence: 0.8 };
  }

  const score = { daily_record: 0, home_visit: 0, register_beneficiary: 0 };
  for (const k of Object.keys(score) as (keyof typeof score)[]) score[k] += findPhrases(toks, INTENT_KEYWORDS[k]).length;
  if (fields.attendance) score.daily_record += 2;
  if (fields.hotMeals) score.daily_record += 2;
  if (fields.thrDistributed) score.daily_record += 2;
  if (fields.weightKg) score.home_visit += 2;
  if (observations.length) score.home_visit += 2;
  if (hasName) score.home_visit += 1;
  if (fields.category) score.register_beneficiary += 1.5;
  if (fields.ageMonths) score.register_beneficiary += 1;
  if (ctx.draftKind) score[ctx.draftKind] += 1.5;
  const best = (Object.entries(score) as [keyof typeof score, number][]).sort((a, b) => b[1] - a[1])[0];
  if (best[1] > 0) {
    if (ctx.draftKind && (dataFields.length || hasName || observations.length)) return { intent: ctx.draftKind, confidence: 0.85 };
    return { intent: best[0], confidence: Math.min(0.95, 0.5 + best[1] * 0.1) };
  }
  if (ctx.draftKind && (fields.date || fields.visitDate)) return { intent: ctx.draftKind, confidence: 0.6 };
  return { intent: "unknown", confidence: 0.2 };
}
