/**
 * The voice flow: ask → listen → extract → validate → clarify → read back → confirm → save.
 * Independent of React so it can be driven by tests with a fake speaker and the sample provider.
 *
 * Three record types share this one flow: the daily centre record, a home visit, and
 * registering a new person ("Add person").
 */
import { t } from '../i18n';
import { computeVisitFlags, lastVisitFor } from '../extract/flags';
import { bareNumber, parseCorrection, parseYesNo, type Correction } from '../extract/intents';
import { BENEFICIARY } from '../extract/languages';
import {
  ambiguitiesFromAlternatives, extractDaily, extractPerson, extractVisit, isEmptyExtraction, type KnownBeneficiary,
} from '../extract/rules';
import { findHits, tokenize, wordCount } from '../extract/text';
import { validateDaily, validatePerson, validateVisit, type Issue } from '../extract/validator';
import type { SpeechError, SpeechProvider } from '../speech/SpeechProvider';
import type { Speaker } from '../speech/Speaker';
import { SAMPLE_HISTORY, SAMPLE_SCRIPTS, SampleProvider } from '../speech/SampleProvider';
import type { RecordStore } from '../store/RecordStore';
import {
  DAILY_GUIDED, PERSON_GUIDED, VISIT_GUIDED, emptyDaily, emptyPerson, emptyVisit, shiftDays, todayISO,
  type Ambiguity, type AnyExtraction, type AnyField, type AnyFields, type BeneficiaryType, type CentreProfile,
  type DailyExtraction, type DailyFields, type Evidence, type Flag, type Lang, type PersonFields, type RecordType,
  type StoredRecord, type Transcript, type VisitExtraction, type VisitFields,
} from '../types';
import { issueQuestion, readBack } from './summary';

export const LOW_CONFIDENCE = 0.45;
export const MIN_WORDS = 3;
export const SILENCE_MS = 10_000;
export const MAX_FAILURES = 2;

export type Phase = 'idle' | 'speaking' | 'listening' | 'processing' | 'confirm' | 'saved' | 'waiting';

export type Pending =
  | { kind: 'none' }
  | { kind: 'initial' }
  | { kind: 'confirm' }
  | { kind: 'issue'; issue: Issue }
  | { kind: 'guided'; field: AnyField }
  | { kind: 'which' };

export interface Draft {
  type: RecordType;
  fields: AnyFields;
  flags: Flag[];
  issues: Issue[];
  ambiguities: Ambiguity[];
  uncertain: string[];
  changed: string[];
  /** What she first said, the cleaned sentence and which words produced which field. */
  transcript: string | null;
  cleaned: string | null;
  evidence: Evidence[];
}

export interface Banner { kind: 'info' | 'warn' | 'error'; text: string }

export interface FlowState {
  mode: RecordType;
  lang: Lang;
  phase: Phase;
  pending: Pending;
  prompt: string;
  promptSpoken: boolean;
  interim: string;
  heard: string;
  draft: Draft | null;
  failures: number;
  guided: boolean;
  banner: Banner | null;
  saved: StoredRecord | null;
  source: 'rules' | 'llm' | null;
  inputKind: SpeechProvider['kind'];
  sampleRunning: boolean;
  micProblem: SpeechError | null;
}

export type LlmExtract = (
  text: string, mode: 'daily' | 'visit', lang: Lang, today: string, known: KnownBeneficiary[],
) => Promise<DailyExtraction | VisitExtraction | null>;

export interface FlowDeps {
  speaker: Speaker;
  store: RecordStore;
  today?: () => string;
  llm?: LlmExtract | null;
  silenceMs?: number;
  /** Sample provider factory; tests pass an instant one. */
  sampleProvider?: (utterances: string[]) => SampleProvider;
  /** How long Play sample keeps the "Saved on phone" card up before the next stage. */
  sampleDwellMs?: number;
  /** The phone's centre profile, stamped on saved records. */
  profile?: () => CentreProfile | null;
}

export const SAMPLE_DWELL_MS = 2500;

const GUIDED_ORDER: Record<RecordType, AnyField[]> = { daily: DAILY_GUIDED, visit: VISIT_GUIDED, person: PERSON_GUIDED };

export class FlowController {
  private s: FlowState;
  private listeners = new Set<() => void>();
  private input: SpeechProvider | null = null;
  private userInput: SpeechProvider | null = null;
  private gen = 0;
  private silenceTimer: ReturnType<typeof setTimeout> | null = null;
  private repeatedForSilence = false;
  private guidedAsked = new Set<string>();
  private sampleStage = -1;
  private llmEnabled = false;
  /** A visit started from a person's page already knows who it is for. */
  private prefill: { name: string; beneficiaryType: BeneficiaryType | null } | null = null;

  constructor(private deps: FlowDeps, lang: Lang = 'ta') {
    this.s = {
      mode: 'daily', lang, phase: 'idle', pending: { kind: 'none' }, prompt: t(lang).initial.daily, promptSpoken: true,
      interim: '', heard: '', draft: null, failures: 0, guided: false, banner: null, saved: null, source: null,
      inputKind: 'voice', sampleRunning: false, micProblem: null,
    };
  }

  // ── subscription ──────────────────────────────────────────────────────────────
  get state(): FlowState { return this.s; }
  subscribe = (fn: () => void) => { this.listeners.add(fn); return () => { this.listeners.delete(fn); }; };
  getSnapshot = () => this.s;
  private set(patch: Partial<FlowState>) {
    this.s = { ...this.s, ...patch };
    this.listeners.forEach((f) => f());
  }

  private get str() { return t(this.s.lang); }
  private today() { return this.deps.today?.() ?? todayISO(); }
  private initialPrompt() {
    return this.prefill && this.s.mode === 'visit' ? this.str.initialFor(this.prefill.name) : this.str.initial[this.s.mode];
  }

  // ── configuration ─────────────────────────────────────────────────────────────
  setLlmEnabled(on: boolean) { this.llmEnabled = on; }

  /** The worker's own input (Web Speech or dictation). Sample runs temporarily replace it. */
  setInput(p: SpeechProvider) {
    this.userInput = p;
    if (!this.s.sampleRunning) this.attach(p);
  }

  private attach(p: SpeechProvider) {
    this.input?.stop();
    if (this.input) { this.input.onTranscript = null; this.input.onInterim = null; this.input.onError = null; }
    this.input = p;
    p.onTranscript = (tr) => { void this.handleTranscript(tr); };
    p.onInterim = (text) => this.set({ interim: text });
    p.onError = (e) => this.handleError(e);
    this.set({ inputKind: p.kind });
  }

  setLang(lang: Lang) {
    this.set({ lang });
    if (this.s.phase === 'idle' || this.s.phase === 'saved') this.set({ prompt: this.initialPrompt() });
  }

  setMode(mode: RecordType) {
    this.prefill = null;
    this.reset();
    this.set({ mode, prompt: this.str.initial[mode] });
  }

  /** "Visit now" from a person's page or the Visits list: a visit with the name already known. */
  startVisitFor(name: string, beneficiaryType: BeneficiaryType | null) {
    this.setMode('visit');
    this.prefill = { name, beneficiaryType };
    this.begin();
  }

  reset() {
    this.gen++;
    this.clearSilence();
    this.input?.stop();
    this.deps.speaker.cancel();
    this.guidedAsked.clear();
    this.set({
      phase: 'idle', pending: { kind: 'none' }, interim: '', heard: '', draft: null, failures: 0, guided: false,
      banner: null, saved: null, source: null, prompt: this.initialPrompt(), promptSpoken: true,
    });
  }

  /** Clear the sticky microphone problem (for example after she switches input). */
  clearMicProblem() {
    if (this.s.micProblem) this.set({ micProblem: null });
  }

  // ── user actions ──────────────────────────────────────────────────────────────
  /** Big microphone button. */
  mic() {
    if (this.s.phase === 'listening') { this.input?.stop(); this.clearSilence(); this.set({ phase: 'waiting' }); return; }
    if (this.s.pending.kind === 'none') { this.begin(); return; }
    this.repeatedForSilence = false;
    this.listen();
  }

  begin() {
    this.reset();
    void this.ask(this.initialPrompt(), { kind: 'initial' });
  }

  confirmYes() {
    if (this.s.draft && !this.s.draft.issues.length) this.save();
  }

  changeByVoice() {
    if (this.s.draft) void this.ask(this.str.whichField, { kind: 'which' });
  }

  cancel() {
    if (this.s.sampleRunning) this.endSample();
    this.prefill = null;
    this.reset();
  }

  /** Text from the dictation field. */
  submitText(text: string) {
    if (this.s.pending.kind === 'none') {
      this.reset();
      this.set({ pending: { kind: 'initial' } });
    }
    void this.handleTranscript({ text });
  }

  // ── asking and listening ──────────────────────────────────────────────────────
  private async ask(text: string, pending: Pending, opts: { silenceRepeat?: boolean } = {}) {
    const my = ++this.gen;
    this.clearSilence();
    this.input?.stop();
    if (!opts.silenceRepeat) this.repeatedForSilence = false;
    const phase: Phase = pending.kind === 'confirm' ? 'confirm' : 'speaking';
    this.set({ prompt: text, pending, phase, interim: '' });
    const { spoken } = await this.deps.speaker.speak(text, this.s.lang);
    if (my !== this.gen) return;
    this.set({ promptSpoken: spoken });
    this.listen();
  }

  private listen() {
    if (!this.input) return;
    if (this.s.micProblem && this.input.kind === 'voice') { this.set({ phase: 'waiting' }); return; }
    this.set({ phase: this.s.pending.kind === 'confirm' ? 'confirm' : 'listening', interim: '' });
    this.input.start(this.s.lang);
    if (this.input.kind === 'voice') this.armSilence();
  }

  private armSilence() {
    this.clearSilence();
    const my = this.gen;
    this.silenceTimer = setTimeout(() => {
      if (my !== this.gen) return;
      if (!this.repeatedForSilence) {
        this.repeatedForSilence = true; // repeat the question once…
        void this.ask(this.s.prompt, this.s.pending, { silenceRepeat: true });
      } else {
        this.input?.stop(); // …then wait quietly.
        this.set({ phase: 'waiting', banner: { kind: 'info', text: this.str.waiting } });
      }
    }, this.deps.silenceMs ?? SILENCE_MS);
  }

  private clearSilence() {
    if (this.silenceTimer) clearTimeout(this.silenceTimer);
    this.silenceTimer = null;
  }

  private handleError(e: SpeechError) {
    if (e.code === 'no-speech' || e.code === 'ended') {
      if (this.input?.kind === 'sample') { this.endSample(); return; }
      // Browser gave up early; keep listening until our own 10-second silence rule fires.
      if (this.silenceTimer && this.s.phase !== 'waiting') this.input?.start(this.s.lang);
      return;
    }
    this.clearSilence();
    this.input?.stop();
    this.set({ micProblem: e, phase: 'waiting' });
  }

  // ── understanding replies ─────────────────────────────────────────────────────
  async handleTranscript(tr: Transcript) {
    const my = ++this.gen;
    this.clearSilence();
    this.input?.stop();
    const text = tr.text.trim();
    this.set({ heard: text, interim: '', phase: 'processing', banner: null });
    const low = tr.confidence !== undefined && tr.confidence > 0 && tr.confidence < LOW_CONFIDENCE;
    const p = this.s.pending;

    if (p.kind === 'initial' || p.kind === 'none') {
      // A pre-filled visit ("Visit for Kavitha") may get a short answer like "9.8 kilo".
      const minWords = this.prefill ? 1 : MIN_WORDS;
      if (low || wordCount(text) < minWords) return this.fail();
      const x = await this.extract(text, tr);
      if (my !== this.gen) return;
      this.applyPrefill(x);
      if (isEmptyExtraction(x)) return this.fail();
      this.set({ failures: 0, source: x.source });
      this.setDraft(x.fields, x.ambiguities, x.uncertain_fields, { transcript: text, cleaned: x.cleaned ?? null, evidence: x.evidence ?? [] });
      return this.next();
    }
    if (low) return this.ask(`${this.str.couldntHear} ${this.s.prompt}`, p);

    if (p.kind === 'confirm') {
      const yn = parseYesNo(text);
      if (yn === 'yes') {
        if (this.s.draft && !this.s.draft.issues.length) return this.save();
        return this.next();
      }
      if (yn === 'no') return this.ask(this.str.whichField, { kind: 'which' });
      const c = this.correction(text);
      if (c) { this.apply(c); return this.next(); }
      return this.ask(this.str.sayYesOrChange, { kind: 'confirm' });
    }

    if (p.kind === 'which') {
      const c = this.correction(text);
      if (c) { this.apply(c); return this.next(); }
      return this.ask(this.str.whichField, p);
    }

    if (p.kind === 'guided') {
      const v = this.answerFor(p.field, text);
      if (v === null) return this.ask(`${this.str.couldntHear} ${this.s.prompt}`, p);
      this.apply({ [p.field]: v } as Correction);
      return this.next();
    }

    if (p.kind === 'issue') {
      const issue = p.issue;
      const c = this.correction(text);
      if (c) { this.apply(c); return this.next(); }
      const n = bareNumber(text, this.s.lang);
      if (n !== null && issue.code !== 'hot_gt_att') {
        this.apply({ [issue.field]: n } as Correction);
        return this.next();
      }
      if (issue.code === 'missing') {
        const v = this.answerFor(issue.field, text);
        if (v !== null) { this.apply({ [issue.field]: v } as Correction); return this.next(); }
      }
      return this.ask(issueQuestion(issue, this.s.lang), p);
    }
  }

  /** Fill the name/type of a pre-filled visit when she didn't say them. */
  private applyPrefill(x: AnyExtraction) {
    if (!this.prefill || this.s.mode !== 'visit') return;
    const f = x.fields as VisitFields;
    if (!f.name) {
      f.name = this.prefill.name;
      x.uncertain_fields = x.uncertain_fields.filter((u) => u !== 'name');
    }
    if (!f.beneficiaryType && this.prefill.beneficiaryType) f.beneficiaryType = this.prefill.beneficiaryType;
  }

  private correction(text: string): Correction | null {
    return parseCorrection(text, this.s.mode, this.s.lang, this.today());
  }

  /** The value for one guided question. Never guesses: returns null when unclear. */
  private answerFor(field: AnyField, text: string): unknown {
    if (field === 'name') {
      const words = text.replace(/[.,!?।]/g, '').trim().split(/\s+/).filter(Boolean);
      if (!words.length || words.length > 3) return null;
      const name = words.join(' ');
      return /^[a-z]/.test(name) ? name[0].toUpperCase() + name.slice(1) : name;
    }
    if (field === 'beneficiaryType') {
      const tokens = tokenize(text);
      for (const [type, words] of Object.entries(BENEFICIARY) as [BeneficiaryType, string[]][]) {
        if (findHits(tokens, words.map((w) => ({ text: w, side: 'either' as const }))).length) return type;
      }
      return null;
    }
    return bareNumber(text, this.s.lang);
  }

  private extractRules(text: string, known: KnownBeneficiary[]): AnyExtraction {
    const today = this.today();
    if (this.s.mode === 'daily') return extractDaily(text, this.s.lang, today);
    if (this.s.mode === 'person') return extractPerson(text, this.s.lang, today, known);
    return extractVisit(text, this.s.lang, today, known);
  }

  private async extract(text: string, tr: Transcript): Promise<AnyExtraction> {
    const known = this.knownBeneficiaries();
    const mode = this.s.mode;
    const rules = this.extractRules(text, known);
    if (tr.alternatives?.length && tr.confidence !== undefined && tr.confidence > 0 && tr.confidence < 0.8) {
      const more = ambiguitiesFromAlternatives(rules.fields, tr.alternatives, (alt) => this.extractRules(alt, known).fields);
      for (const a of more) if (!rules.ambiguities.some((b) => b.field === a.field)) rules.ambiguities.push(a);
    }
    // Registration is simple enough for the rules; the AI is only used for daily records and visits.
    if (mode === 'person' || !this.llmEnabled || !this.deps.llm) return rules;
    const llm = await this.deps.llm(text, mode, this.s.lang, this.today(), known).catch(() => null);
    if (!llm || isEmptyExtraction(llm)) return rules;
    // The AI result is already guarded server-side; keep the rule-based ambiguity checks.
    return { ...llm, ambiguities: rules.ambiguities, uncertain_fields: [...new Set([...llm.uncertain_fields, ...rules.uncertain_fields])] };
  }

  private knownBeneficiaries(): KnownBeneficiary[] {
    const seen = new Map<string, KnownBeneficiary>();
    for (const r of this.deps.store.list()) {
      if (r.type === 'daily') continue;
      const f = r.fields as VisitFields | PersonFields;
      if (f.name && !seen.has(f.name)) seen.set(f.name, { name: f.name, beneficiaryType: f.beneficiaryType });
    }
    return [...seen.values()];
  }

  private emptyFields(): AnyFields {
    const today = this.today();
    if (this.s.mode === 'daily') return emptyDaily(today);
    if (this.s.mode === 'person') return emptyPerson(today);
    const v = emptyVisit(today);
    if (this.prefill) { v.name = this.prefill.name; v.beneficiaryType = this.prefill.beneficiaryType; }
    return v;
  }

  private fail() {
    const failures = this.s.failures + 1;
    this.set({ failures });
    if (failures >= MAX_FAILURES) {
      // Guided mode: one field at a time.
      this.guidedAsked.clear();
      this.set({ guided: true, source: 'rules' });
      this.setDraft(this.emptyFields(), [], [], { transcript: null, cleaned: null, evidence: [] });
      const fields = this.s.draft!.fields as unknown as Record<string, unknown>;
      const first = GUIDED_ORDER[this.s.mode].find((k) => fields[k] === null) ?? GUIDED_ORDER[this.s.mode][0];
      this.guidedAsked.add(first);
      return this.ask(`${this.str.guidedIntro} ${this.str.ask[first]}`, { kind: 'guided', field: first });
    }
    return this.ask(this.str.couldntHear, { kind: 'initial' });
  }

  // ── draft handling ────────────────────────────────────────────────────────────
  private setDraft(
    fields: AnyFields, ambiguities: Ambiguity[], uncertain: string[],
    said: { transcript: string | null; cleaned: string | null; evidence: Evidence[] },
  ) {
    this.set({ draft: { type: this.s.mode, fields, flags: [], issues: [], ambiguities, uncertain, changed: [], ...said } });
    this.recompute();
  }

  /** Applies only the named fields; every other field stays as it was. */
  private apply(c: Correction) {
    const d = this.s.draft;
    if (!d) return;
    const fields = { ...d.fields } as unknown as Record<string, unknown>;
    const changed: string[] = [];
    for (const [k, v] of Object.entries(c)) {
      if (k === 'concerns' && Array.isArray(v)) fields.concerns = [...new Set([...(fields.concerns as string[]), ...v])];
      else fields[k] = v;
      changed.push(k);
    }
    this.set({
      draft: {
        ...d,
        fields: fields as unknown as AnyFields,
        ambiguities: d.ambiguities.filter((a) => !changed.includes(a.field)),
        uncertain: d.uncertain.filter((u) => !changed.includes(u)),
        // Words in the first sentence no longer explain a field she has since corrected.
        evidence: d.evidence.filter((e) => !changed.includes(e.field)),
        changed,
      },
    });
    this.recompute();
  }

  private recompute() {
    const d = this.s.draft;
    if (!d) return;
    let flags: Flag[] = [];
    let issues: Issue[];
    if (d.type === 'visit') {
      const f = d.fields as VisitFields;
      flags = computeVisitFlags(f, lastVisitFor(this.deps.store.list(), f.name));
      issues = validateVisit(f, d.ambiguities);
    } else if (d.type === 'person') {
      issues = validatePerson(d.fields as PersonFields);
    } else {
      issues = validateDaily(d.fields as DailyFields, d.ambiguities);
    }
    this.set({ draft: { ...d, flags, issues } });
  }

  private next() {
    const d = this.s.draft;
    if (!d) return;
    if (d.issues.length) {
      const issue = d.issues[0];
      if (issue.code === 'missing') return this.ask(issueQuestion(issue, this.s.lang), { kind: 'guided', field: issue.field });
      return this.ask(issueQuestion(issue, this.s.lang), { kind: 'issue', issue });
    }
    if (this.s.guided) {
      const f = d.fields as unknown as Record<string, unknown>;
      const nextField = GUIDED_ORDER[d.type].find((k) => f[k] === null && !this.guidedAsked.has(k));
      if (nextField) {
        this.guidedAsked.add(nextField);
        return this.ask(this.str.ask[nextField] ?? '', { kind: 'guided', field: nextField });
      }
    }
    return this.ask(readBack(d.type, d.fields, d.flags, this.s.lang), { kind: 'confirm' });
  }

  private save() {
    const d = this.s.draft;
    if (!d) return;
    this.gen++;
    this.clearSilence();
    this.input?.stop();
    const profile = this.deps.profile?.() ?? null;
    const rec = this.deps.store.add({
      type: d.type,
      fields: d.fields,
      flags: d.flags,
      ...(d.transcript ? { transcript: d.transcript } : {}),
      ...(d.cleaned ? { cleaned: d.cleaned, evidence: d.evidence } : {}),
      ...(this.s.source ? { source: this.s.source } : {}),
      ...(profile ? { centreId: profile.centreId, centreName: profile.centreName } : {}),
    });
    this.prefill = null;
    const text = d.flags.length ? `${this.str.saved} ${this.str.flagged}` : this.str.saved;
    this.set({ saved: rec, phase: 'saved', pending: { kind: 'none' }, prompt: text, interim: '' });
    const my = this.gen;
    const dwell = this.s.sampleRunning ? (this.deps.sampleDwellMs ?? SAMPLE_DWELL_MS) : 0;
    void Promise.all([
      this.deps.speaker.speak(text, this.s.lang),
      new Promise((r) => setTimeout(r, dwell)),
    ]).then(() => {
      if (my === this.gen && this.s.sampleRunning) this.runSampleStage(this.sampleStage + 1);
    });
  }

  // ── Play sample ───────────────────────────────────────────────────────────────
  playSample() {
    this.seedSampleHistory();
    this.set({ sampleRunning: true });
    this.runSampleStage(0);
  }

  /** Stop the sample and go back to the worker's own input. */
  stopSample() {
    this.cancel();
  }

  private seedSampleHistory() {
    const exists = this.deps.store.list().some((r) => r.type === 'visit' && (r.fields as VisitFields).name === SAMPLE_HISTORY.name);
    if (exists) return;
    const date = shiftDays(this.today(), -SAMPLE_HISTORY.daysAgo);
    const profile = this.deps.profile?.() ?? null;
    this.deps.store.add({
      type: 'visit',
      sample: true,
      createdAt: new Date(Date.parse(date)).toISOString(),
      flags: [],
      fields: { ...emptyVisit(date), name: SAMPLE_HISTORY.name, beneficiaryType: SAMPLE_HISTORY.beneficiaryType, weightKg: SAMPLE_HISTORY.weightKg },
      ...(profile ? { centreId: profile.centreId, centreName: profile.centreName } : {}),
    });
  }

  private runSampleStage(i: number) {
    const script = SAMPLE_SCRIPTS[i];
    if (!script) { this.endSample(); return; }
    this.sampleStage = i;
    const provider = this.deps.sampleProvider ? this.deps.sampleProvider(script.utterances) : new SampleProvider(script.utterances);
    this.attach(provider);
    this.set({ lang: script.lang, sampleRunning: true });
    this.setMode(script.mode);
    this.set({ sampleRunning: true });
    this.begin();
  }

  private endSample() {
    this.sampleStage = -1;
    this.set({ sampleRunning: false });
    if (this.userInput) this.attach(this.userInput);
  }
}
