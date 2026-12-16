/**
 * TEXT-only benchmark for the deterministic extractor over synthetic fixtures.
 * Measures how accurately it turns a transcript into fields. It does NOT measure
 * speech recognition accuracy. Real-world accuracy also depends on the STT layer.
 */
import { NUMERIC_FIELDS, type DraftKind, type FieldKey, type Intent, type Lang } from "./types";
import { extract, addDaysISO } from "./extract";
import { phoneticKey, keySimilarity } from "./script";

export interface BenchFixture {
  id: string;
  lang: Lang;
  category: string;
  text: string;
  synthetic?: boolean;
  context?: { expecting?: FieldKey; draftKind?: DraftKind };
  expected: {
    intent: Intent;
    /**
     * Expected field values. Dates may be "@today" | "@yesterday" | "@daybefore" or ISO.
     * `observations` is a list like ["fever", "!cough"] ("!" means negated).
     */
    fields: Record<string, string | number | string[]>;
  };
}

export interface CategoryScore {
  n: number;
  intentAccuracy: number;
  numericExact: number;
  fieldAccuracy: number;
  completeRecord: number;
  spuriousNumericFields: number;
}

export interface BenchResult {
  today: string;
  overall: CategoryScore;
  byCategory: Record<string, CategoryScore>;
  failures: { id: string; text: string; expected: unknown; got: unknown }[];
}

const NUMERIC: readonly string[] = NUMERIC_FIELDS;

function resolveExpected(v: unknown, today: string): unknown {
  if (v === "@today") return today;
  if (v === "@yesterday") return addDaysISO(today, -1);
  if (v === "@daybefore") return addDaysISO(today, -2);
  return v;
}

function fieldOk(key: string, exp: unknown, got: unknown): boolean {
  if (got === undefined) return false;
  if (typeof exp === "number") return typeof got === "number" && Math.abs(got - exp) < 1e-9;
  if (key === "beneficiaryName" || key === "name" || key === "guardianName") {
    return keySimilarity(phoneticKey(String(exp)), phoneticKey(String(got))) >= 0.75;
  }
  return String(exp) === String(got);
}

export function runTextBenchmark(fixtures: BenchFixture[], opts: { today?: string } = {}): BenchResult {
  const today = opts.today ?? "2026-12-13";
  type Acc = { n: number; intent: number; numTot: number; numOk: number; fTot: number; fOk: number; complete: number; spurious: number };
  const blank = (): Acc => ({ n: 0, intent: 0, numTot: 0, numOk: 0, fTot: 0, fOk: 0, complete: 0, spurious: 0 });
  const cats: Record<string, Acc> = {};
  const all = blank();
  const failures: BenchResult["failures"] = [];

  for (const fx of fixtures) {
    const r = extract(fx.text, { lang: fx.lang, today, expecting: fx.context?.expecting, draftKind: fx.context?.draftKind });
    const got: Record<string, unknown> = {};
    for (const [k, f] of Object.entries(r.fields)) got[k] = f?.value;
    got.observations = r.observations.map((o) => (o.negated ? "!" : "") + o.code);

    const accs = [all, (cats[fx.category] ??= blank())];
    let allOk = true;
    const intentOk = r.intent === fx.expected.intent;
    if (!intentOk) allOk = false;
    let fTot = 0, fOk = 0, numTot = 0, numOk = 0;
    for (const [k, raw] of Object.entries(fx.expected.fields)) {
      const exp = resolveExpected(raw, today);
      let ok: boolean;
      if (k === "observations") {
        const e = [...(exp as string[])].sort().join("|");
        ok = e === [...(got.observations as string[])].sort().join("|");
      } else ok = fieldOk(k, exp, got[k]);
      fTot++;
      if (ok) fOk++;
      else allOk = false;
      if (NUMERIC.includes(k)) {
        numTot++;
        if (ok) numOk++;
      }
    }
    const spurious = NUMERIC.filter((k) => got[k] !== undefined && !(k in fx.expected.fields)).length;
    if (spurious) allOk = false;
    for (const a of accs) {
      a.n++;
      a.intent += intentOk ? 1 : 0;
      a.fTot += fTot;
      a.fOk += fOk;
      a.numTot += numTot;
      a.numOk += numOk;
      a.complete += allOk ? 1 : 0;
      a.spurious += spurious;
    }
    if (!allOk) failures.push({ id: fx.id, text: fx.text, expected: fx.expected, got: { intent: r.intent, ...got } });
  }
  const score = (a: Acc): CategoryScore => ({
    n: a.n,
    intentAccuracy: a.n ? a.intent / a.n : 0,
    numericExact: a.numTot ? a.numOk / a.numTot : 1,
    fieldAccuracy: a.fTot ? a.fOk / a.fTot : 1,
    completeRecord: a.n ? a.complete / a.n : 0,
    spuriousNumericFields: a.spurious,
  });
  return {
    today,
    overall: score(all),
    byCategory: Object.fromEntries(Object.entries(cats).map(([k, v]) => [k, score(v)])),
    failures,
  };
}

/** Plain-text table for logs. */
export function formatBenchmark(r: BenchResult): string {
  const pct = (x: number) => `${(x * 100).toFixed(1)}%`;
  const rows = [["category", "n", "intent", "numeric", "fields", "complete"]];
  for (const [k, s] of [...Object.entries(r.byCategory), ["OVERALL", r.overall] as [string, CategoryScore]]) {
    rows.push([k, String(s.n), pct(s.intentAccuracy), pct(s.numericExact), pct(s.fieldAccuracy), pct(s.completeRecord)]);
  }
  const w = rows[0].map((_, i) => Math.max(...rows.map((r) => r[i].length)));
  return rows.map((r) => r.map((c, i) => c.padEnd(w[i])).join("  ")).join("\n");
}
