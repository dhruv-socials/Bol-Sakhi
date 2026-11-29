/**
 * Rule-based extractor (the default; needs no key).
 *
 * Speech recognisers rarely return punctuation, so instead of splitting into clauses we
 * find "anchors" (field keywords) and numbers, then pair them by token distance with a
 * small penalty when the number sits on the unusual side of the keyword
 * ("18 bachche aaye" → number before the verb; "attendance 18" → number after the noun).
 */
import {
  emptyDaily, emptyPerson, emptyVisit, shiftDays,
  type Ambiguity, type AnyExtraction, type AnyField, type AnyFields, type BeneficiaryType, type DailyExtraction, type DailyField,
  type Evidence, type Lang, type PersonExtraction, type VisitExtraction, type VisitFields, DAILY_NUMERIC, PERSON_REQUIRED,
} from '../types';
import { clean } from './cleaner';
import {
  ATTENDANCE, BENEFICIARY, CONCERNS, GROUP_CHILD, GROUP_LACTATING, GROUP_MOTHERS, GROUP_PREGNANT, HOT_MEALS,
  NAME_STOPWORDS, NEGATION_AFTER, NEGATION_BEFORE, THR, WEIGHT, YESTERDAY_WORDS, type Kw, type Side,
} from './languages';
import { parseNumbers, type NumTok } from './numbers';
import { findHits, normaliseText, spanOf, tokenize, type Hit, type Token } from './text';

export interface KnownBeneficiary {
  name: string;
  beneficiaryType: BeneficiaryType | null;
}

interface Anchor {
  field: string;
  start: number;
  end: number;
  side: Side;
  uncertain?: boolean;
  /** The individual keyword hits (token index pairs) merged into this anchor, for evidence. */
  hits: [number, number][];
}

/** Collects "which words produced which field" as character spans into the cleaned text. */
class EvidenceBuilder {
  private map = new Map<string, [number, number][]>();
  constructor(private tokens: Token[]) {}
  add(field: string, i: number, j: number = i) {
    const list = this.map.get(field) ?? [];
    list.push(spanOf(this.tokens, i, j));
    this.map.set(field, list);
  }
  list(): Evidence[] {
    return [...this.map.entries()].map(([field, spans]) => ({ field, spans: spans.sort((a, b) => a[0] - b[0]) }));
  }
}

// ── Pairing ─────────────────────────────────────────────────────────────────────

/** Link words that should not push a number away from its keyword ("bachchon KO 12", "20 PER"). */
const LINK_WORDS = new Set([
  'ko', 'को', 'ne', 'ने', 'ka', 'ki', 'ke', 'का', 'की', 'के', 'for', 'to', 'of', 'the', 'are', 'were', 'is', 'was', 'had',
  'mahilaon', 'mahila', 'mahilayen', 'women', 'ladies', 'महिलाओं', 'महिलाएं', 'महिलाएँ', 'maon', 'माताओं',
  'பேர்', 'பேருக்கு', 'மந்தி', 'మంది', 'mandi', 'manthi', 'peru', 'log', 'लोग', 'logon', 'लोगों',
]);

function cost(n: NumTok, a: Anchor, anchors: Anchor[], nums: NumTok[], tokens: Token[]): number {
  let dir: Side;
  if (n.start >= a.start && n.end <= a.end) return 0;
  let from: number;
  let to: number;
  if (n.end < a.start) { from = n.end + 1; to = a.start; dir = 'before'; } else { from = a.end + 1; to = n.start; dir = 'after'; }
  let d = 1;
  let punct = false;
  for (let i = from; i < to; i++) {
    if (tokens[i].punct) punct = punct || tokens[i].text !== ':';
    else if (!LINK_WORDS.has(tokens[i].text)) d++;
  }
  if (d > 6) return Infinity;
  let c = d + (a.side === 'either' || a.side === dir ? 0 : 1.5) + (punct ? 2.5 : 0);
  const lo = Math.min(n.end, a.end);
  const hi = Math.max(n.start, a.start);
  if (anchors.some((o) => o !== a && o.start > lo && o.end < hi)) c += 3; // another field sits in between
  if (nums.some((o) => o !== n && o.start > lo && o.end < hi)) c += 2; // a closer number sits in between
  return c;
}

function pair(nums: NumTok[], anchors: Anchor[], tokens: Token[]) {
  const pairs: { n: NumTok; a: Anchor; c: number }[] = [];
  for (const n of nums) for (const a of anchors) {
    const c = cost(n, a, anchors, nums, tokens);
    if (Number.isFinite(c)) pairs.push({ n, a, c });
  }
  pairs.sort((x, y) => x.c - y.c || x.n.start - y.n.start);
  const usedN = new Set<NumTok>();
  const usedField = new Set<string>();
  const out: { n: NumTok; a: Anchor; c: number }[] = [];
  for (const p of pairs) {
    if (usedN.has(p.n) || usedField.has(p.a.field)) continue;
    usedN.add(p.n);
    usedField.add(p.a.field);
    out.push(p);
  }
  return out;
}

function toAnchors(hits: Hit[], field: string): Anchor[] {
  return hits.map((h) => ({ field, start: h.start, end: h.end, side: h.kw.side, hits: [[h.start, h.end]] }));
}

/** Merge nearby anchors of the same field ("garam khana 20 bachchon ne khaya"). */
function mergeAnchors(anchors: Anchor[], nums: NumTok[]): Anchor[] {
  anchors.sort((a, b) => a.start - b.start);
  const out: Anchor[] = [];
  for (const a of anchors) {
    const prev = [...out].reverse().find((o) => o.field === a.field);
    const between = prev ? nums.filter((n) => n.start > prev.end && n.end < a.start).length : 0;
    const otherBetween = prev ? out.some((o) => o.field !== a.field && o.start > prev.end && o.end < a.start) : true;
    if (prev && a.start - prev.end <= 6 && between <= 1 && !otherBetween) {
      prev.end = Math.max(prev.end, a.end);
      if (prev.side !== a.side) prev.side = 'either';
      prev.uncertain = prev.uncertain || a.uncertain;
      prev.hits.push(...a.hits);
    } else out.push({ ...a, hits: [...a.hits] });
  }
  return out;
}

const asKw = (words: string[]): Kw[] => words.map((text) => ({ text, side: 'either' as const }));

/** "yesterday / kal / நேற்று" → the date shifts back one day; returns the hit for evidence. */
function yesterdayHit(tokens: Token[]): Hit | undefined {
  return findHits(tokens, asKw(YESTERDAY_WORDS))[0];
}

function isRealNumberField(v: number) {
  return Number.isFinite(v) && v >= 0;
}

// ── Daily ───────────────────────────────────────────────────────────────────────

export function extractDaily(raw: string, lang: Lang, today: string): DailyExtraction {
  const cleaned = normaliseText(clean(raw));
  const tokens = tokenize(cleaned);
  const ev = new EvidenceBuilder(tokens);
  const nums = parseNumbers(tokens, lang).filter((n) => !n.isDate && isRealNumberField(n.value));
  const yHit = yesterdayHit(tokens);
  const fields = emptyDaily(yHit ? shiftDays(today, -1) : today);
  if (yHit) ev.add('date', yHit.start, yHit.end);

  const primary = [
    ...findHits(tokens, ATTENDANCE).map((h) => ({ ...h, group: 'attendance' })),
    ...findHits(tokens, HOT_MEALS).map((h) => ({ ...h, group: 'hotMeals' })),
    ...findHits(tokens, THR).map((h) => ({ ...h, group: 'thr' })),
  ].sort((a, b) => a.start - b.start);

  // Group words ("bachchon", "garbhvati") only count as take-home-ration rows when the
  // most recent field keyword before them was a ration keyword.
  const groupDefs: [Kw[], DailyField][] = [
    [GROUP_CHILD, 'thrChildren'], [GROUP_PREGNANT, 'thrPregnant'], [GROUP_LACTATING, 'thrLactating'], [GROUP_MOTHERS, 'thrLactating'],
  ];
  const groupAnchors: Anchor[] = [];
  for (const [list, field] of groupDefs) {
    for (const h of findHits(tokens, list)) {
      const before = primary.filter((p) => p.end < h.start || (p.start <= h.start && p.end >= h.end));
      const last = before[before.length - 1];
      if (last?.group === 'thr' && !primary.some((p) => p.group !== 'thr' && p.start <= h.start && p.end >= h.end)) {
        groupAnchors.push({ field, start: h.start, end: h.end, side: 'after', hits: [[h.start, h.end]] });
      }
    }
  }

  const anchors: Anchor[] = [
    ...toAnchors(primary.filter((p) => p.group === 'attendance'), 'attendance'),
    ...toAnchors(primary.filter((p) => p.group === 'hotMeals'), 'hotMeals'),
    ...groupAnchors,
  ];
  // A ration keyword with no group word right after it stands for children's ration (uncertain).
  for (const t of primary.filter((p) => p.group === 'thr')) {
    const headed = groupAnchors.some((g) => g.start > t.end && g.start - t.end <= 3);
    if (!headed) anchors.push({ field: 'thrChildren', start: t.start, end: t.end, side: 'either', uncertain: true, hits: [[t.start, t.end]] });
  }
  const thrHeads = primary.filter((p) => p.group === 'thr');

  const merged = mergeAnchors(anchors, nums);
  const uncertain = new Set<string>();
  const ambiguities: Ambiguity[] = [];
  const paired = pair(nums, merged, tokens);
  for (const { n, a, c } of paired) {
    const field = a.field as DailyField;
    (fields[field] as number) = n.value;
    if (a.uncertain || c >= 3 || !Number.isInteger(n.value)) uncertain.add(field);
    if (n.alt !== undefined) ambiguities.push({ field, options: [n.value, n.alt] });
    for (const [s, e] of a.hits) ev.add(field, s, e);
    ev.add(field, n.start, n.end);
  }
  // A ration heading ("take home ration bachchon ko 12, garbhvati …") is shown as evidence for
  // the first ration row it introduces (a word can only carry one colour).
  for (const head of thrHeads) {
    const first = paired
      .filter((p) => p.a.field.startsWith('thr') && p.a.start > head.end && !p.a.hits.some(([s]) => s === head.start))
      .sort((x, y) => x.a.start - y.a.start)[0];
    if (first) ev.add(first.a.field, head.start, head.end);
  }

  return {
    fields,
    missing_fields: DAILY_NUMERIC.filter((f) => fields[f] === null),
    uncertain_fields: [...uncertain],
    ambiguities,
    source: 'rules',
    cleaned,
    evidence: ev.list(),
  };
}

// ── Visit ───────────────────────────────────────────────────────────────────────

const HOME_WORDS = ['ghar', 'ghr', 'घर', 'வீட்', 'வீடு', 'ఇంటి', 'ఇల్లు', 'house', 'home'];
const POSSESSIVE = ['ke', 'ki', 'ka', 'के', 'की', 'का', 'gaari', 'gari', 'గారి', 'garu', 'గారు'];
const NAME_WORDS = ['name', 'naam', 'नाम', 'பெயர்', 'பேரு', 'పేరు', 'peru'];
const NAME_LINK = ['is', 'hai', 'है', 'to', 'was'];
const VISIT_VERBS = ['visited', 'met', 'visit to', 'checked', 'saw'];
/** "add Meena", "register Sunita", "naya naam …": the next word is the name. */
const REGISTER_VERBS = ['add', 'register', 'enrol', 'enroll', 'jodo', 'jodiye', 'जोड़ो', 'जोड़िए'];
/** Tamil / Telugu put the name before the verb: "மீனாவை சேர்", "మీనాను జోడించు". */
const REGISTER_VERBS_AFTER = ['சேர்', 'சேர்க்க', 'சேர்த்து', 'serththu', 'జోడించు', 'జోడించండి'];
const TA_SUFFIXES = ['வுக்கு', 'க்கு', 'வின்', 'யின்', 'வோட', 'யோட'];
/** Object-case endings, stripped only right before a register verb (a name like రజని ends in ని). */
const ACCUSATIVE_SUFFIXES = ['வை', 'யை', 'ను', 'ని'];

function isNameCandidate(t: Token | undefined): t is Token {
  if (!t || t.punct || t.digit) return false;
  if (NAME_STOPWORDS.has(t.text) || t.text.length < 2) return false;
  const kwLists = [ATTENDANCE, HOT_MEALS, THR, WEIGHT, GROUP_CHILD, GROUP_PREGNANT, GROUP_LACTATING];
  return !kwLists.some((l) => findHits([t], l).length);
}

function tidyName(orig: string): string {
  let s = orig.replace(/'s$/i, '');
  for (const suf of TA_SUFFIXES) if (s.endsWith(suf) && s.length > suf.length + 1) { s = s.slice(0, -suf.length); break; }
  return /^[a-z]/.test(s) ? s[0].toUpperCase() + s.slice(1) : s;
}

export interface NameMatch {
  name: string;
  known: boolean;
  /** Token index range of the name in the sentence. */
  at: [number, number];
}

export function extractName(tokens: Token[], known: KnownBeneficiary[]): NameMatch | null {
  // 1. A name already in her records.
  const sortedKnown = [...known].sort((a, b) => b.name.length - a.name.length);
  for (const k of sortedKnown) {
    const hit = findHits(tokens, [{ text: k.name.toLowerCase(), side: 'either' }])[0];
    if (hit) return { name: k.name, known: true, at: [hit.start, hit.end] };
  }
  const found = (j: number): NameMatch => ({ name: tidyName(tokens[j].orig), known: false, at: [j, j] });
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    // 2. "name is Priya", "naam Priya hai", "பெயர் கவிதா"
    if (NAME_WORDS.includes(t.text)) {
      let j = i + 1;
      if (NAME_LINK.includes(tokens[j]?.text)) j++;
      if (isNameCandidate(tokens[j])) return found(j);
    }
    // 3. "visited Priya", "met Priya", "add Meena", "register Sunita"
    if ((VISIT_VERBS.includes(t.text) || REGISTER_VERBS.includes(t.text)) && isNameCandidate(tokens[i + 1])) return found(i + 1);
    // 3b. "மீனாவை சேர்", "మీనాను జోడించు"
    if (REGISTER_VERBS_AFTER.some((v) => t.text.startsWith(v)) && isNameCandidate(tokens[i - 1])) {
      const m = found(i - 1);
      const suf = ACCUSATIVE_SUFFIXES.find((s) => m.name.endsWith(s) && m.name.length > s.length + 1);
      return suf ? { ...m, name: m.name.slice(0, -suf.length) } : m;
    }
    // 4. "Priya ke ghar", "கவிதா வீட்டுக்கு", "లక్ష్మి ఇంటికి", "Priya's house"
    if (HOME_WORDS.some((h) => t.text === h || (!/^[a-z]/.test(h) && t.text.startsWith(h)))) {
      let j = i - 1;
      if (POSSESSIVE.includes(tokens[j]?.text)) j--;
      if (isNameCandidate(tokens[j])) return found(j);
    }
    // 5. "Priya ka wazan", "கவிதாவுக்கு எடை"
    if (findHits([t], WEIGHT).length) {
      let j = i - 1;
      if (POSSESSIVE.includes(tokens[j]?.text)) j--;
      const c = tokens[j];
      if (isNameCandidate(c) && (j < i - 1 || /'s$/.test(c.text) || TA_SUFFIXES.some((s) => c.text.endsWith(s)))) return found(j);
    }
  }
  return null;
}

export function extractConcerns(tokens: Token[]): { labels: string[]; spans: [number, number][] } {
  const labels: string[] = [];
  const spans: [number, number][] = [];
  for (const [label, phrases] of Object.entries(CONCERNS)) {
    const hits = findHits(tokens, phrases.map((text) => ({ text, side: 'either' as const })));
    for (const h of hits) {
      const after = tokens[h.end + 1]?.text ?? '';
      const after2 = tokens[h.end + 2]?.text ?? '';
      const before = tokens[h.start - 1]?.text ?? '';
      const negated = NEGATION_AFTER.includes(after) || (['hai', 'है', 'is'].includes(after) && NEGATION_AFTER.includes(after2)) || NEGATION_BEFORE.includes(before);
      if (negated) continue;
      if (!labels.includes(label)) labels.push(label);
      spans.push([h.start, h.end]);
    }
  }
  return { labels, spans };
}

/** The words she actually said around each concern, kept as the note. */
function noteFromSpans(tokens: Token[], spans: [number, number][]): string | null {
  if (!spans.length) return null;
  const parts: string[] = [];
  for (const [s, e] of spans.sort((a, b) => a[0] - b[0])) {
    let a = s;
    let b = e;
    while (a > 0 && !tokens[a - 1].punct && s - a < 4) a--;
    while (b < tokens.length - 1 && !tokens[b + 1].punct && b - e < 3) b++;
    const piece = tokens.slice(a, b + 1).filter((t) => !t.punct).map((t) => t.orig).join(' ');
    if (!parts.some((p) => p.includes(piece))) parts.push(piece);
  }
  return parts.join('; ');
}

function extractType(tokens: Token[], nearIndex: number | null): { type: BeneficiaryType | null; uncertain: boolean; at?: [number, number] } {
  const found: { type: BeneficiaryType; at: number; end: number }[] = [];
  for (const [type, words] of Object.entries(BENEFICIARY) as [BeneficiaryType, string[]][]) {
    for (const h of findHits(tokens, asKw(words))) found.push({ type, at: h.start, end: h.end });
  }
  const kinds = new Set(found.map((f) => f.type));
  if (kinds.size === 0) return { type: null, uncertain: false };
  if (kinds.size === 1) return { type: found[0].type, uncertain: false, at: [found[0].at, found[0].end] };
  const ref = nearIndex ?? 0;
  found.sort((a, b) => Math.abs(a.at - ref) - Math.abs(b.at - ref));
  return { type: found[0].type, uncertain: true, at: [found[0].at, found[0].end] };
}

export function extractVisit(raw: string, lang: Lang, today: string, known: KnownBeneficiary[] = []): VisitExtraction {
  const cleaned = normaliseText(clean(raw));
  const tokens = tokenize(cleaned);
  const ev = new EvidenceBuilder(tokens);
  const nums = parseNumbers(tokens, lang).filter((n) => !n.isDate && n.value > 0);
  const yHit = yesterdayHit(tokens);
  const fields: VisitFields = emptyVisit(yHit ? shiftDays(today, -1) : today);
  if (yHit) ev.add('visitDate', yHit.start, yHit.end);
  const uncertain = new Set<string>();
  const ambiguities: Ambiguity[] = [];

  const weightAnchors = mergeAnchors(toAnchors(findHits(tokens, WEIGHT), 'weightKg'), nums);
  const best = pair(nums, weightAnchors, tokens)[0];
  let weightAt: number | null = null;
  if (best) {
    fields.weightKg = best.n.value;
    weightAt = best.n.start;
    if (best.c >= 3) uncertain.add('weightKg');
    if (best.n.alt !== undefined) ambiguities.push({ field: 'weightKg', options: [best.n.value, best.n.alt] });
    for (const [s, e] of best.a.hits) ev.add('weightKg', s, e);
    ev.add('weightKg', best.n.start, best.n.end);
  } else if (nums.length === 1 && nums[0].value <= 150) {
    fields.weightKg = nums[0].value;
    weightAt = nums[0].start;
    uncertain.add('weightKg');
    if (nums[0].alt !== undefined) ambiguities.push({ field: 'weightKg', options: [nums[0].value, nums[0].alt] });
    ev.add('weightKg', nums[0].start, nums[0].end);
  }

  const name = extractName(tokens, known);
  if (name) {
    fields.name = name.name;
    if (!name.known) uncertain.add('name');
    ev.add('name', name.at[0], name.at[1]);
  }

  const type = extractType(tokens, weightAt);
  fields.beneficiaryType = type.type;
  if (type.uncertain) uncertain.add('beneficiaryType');
  if (type.at) ev.add('beneficiaryType', type.at[0], type.at[1]);
  if (!fields.beneficiaryType && name?.known) {
    const k = known.find((x) => x.name === name.name);
    if (k?.beneficiaryType) {
      fields.beneficiaryType = k.beneficiaryType;
      uncertain.add('beneficiaryType');
    }
  }

  const concerns = extractConcerns(tokens);
  fields.concerns = concerns.labels;
  fields.note = noteFromSpans(tokens, concerns.spans);
  for (const [s, e] of concerns.spans) ev.add('concerns', s, e);

  const missing = (['name', 'beneficiaryType', 'weightKg'] as const).filter((f) => fields[f] === null);
  return {
    fields, missing_fields: [...missing], uncertain_fields: [...uncertain], ambiguities, source: 'rules', cleaned, evidence: ev.list(),
  };
}

/** Registering a beneficiary: the visit extractor's name and type, without weight. */
export function extractPerson(raw: string, lang: Lang, today: string, known: KnownBeneficiary[] = []): PersonExtraction {
  const v = extractVisit(raw, lang, today, known);
  const fields = { ...emptyPerson(today), name: v.fields.name, beneficiaryType: v.fields.beneficiaryType };
  const keep = (f: string) => f === 'name' || f === 'beneficiaryType';
  return {
    fields,
    missing_fields: PERSON_REQUIRED.filter((f) => fields[f] === null),
    uncertain_fields: v.uncertain_fields.filter(keep),
    ambiguities: [],
    source: 'rules',
    cleaned: v.cleaned,
    evidence: (v.evidence ?? []).filter((e) => keep(e.field)),
  };
}

/** True when nothing useful came out (counts as a failed attempt). */
export function isEmptyExtraction(x: AnyExtraction): boolean {
  const f = x.fields as unknown as Record<string, unknown>;
  if ('attendance' in f) return DAILY_NUMERIC.every((k) => f[k] === null);
  if ('registeredOn' in f) return f.name === null && f.beneficiaryType === null;
  return f.name === null && f.weightKg === null && f.beneficiaryType === null && (f.concerns as string[]).length === 0;
}

/** Ambiguity from recogniser alternatives: if a lower hypothesis heard a different number. */
export function ambiguitiesFromAlternatives(
  main: AnyFields, alternatives: string[], extract: (t: string) => AnyFields,
): Ambiguity[] {
  const out: Ambiguity[] = [];
  const numericKeys: readonly string[] = 'attendance' in main ? DAILY_NUMERIC : 'weightKg' in main ? ['weightKg'] : [];
  for (const alt of alternatives.slice(0, 3)) {
    const other = extract(alt) as unknown as Record<string, number | null>;
    for (const k of numericKeys) {
      const a = (main as unknown as Record<string, number | null>)[k];
      const b = other[k];
      if (a !== null && b !== null && a !== b && !out.some((o) => o.field === k)) out.push({ field: k as AnyField, options: [a, b] });
    }
  }
  return out;
}
