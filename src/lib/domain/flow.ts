/**
 * Deterministic conversation FlowController: a pure reducer `step(ctx, event, deps)`.
 * No IO — side effects are returned as `effects` for the shell to execute.
 *
 * Safety invariants:
 *  - A `save` effect is ONLY produced from awaiting_confirmation (or recovering) on an
 *    explicit confirmation (spoken "yes" classified as confirm, or the CONFIRM button),
 *    and only when validation has no errors.
 *  - Silence, unclear replies, STT failures and injection-like text never save.
 *  - Only extracted fields that carry evidence are merged into the draft.
 *  - Every draft mutation emits `persist_draft`.
 */
import type {
  BeneficiaryCandidate,
  Draft,
  DraftKind,
  ExtractedField,
  ExtractionResult,
  FieldKey,
  FlowContext,
  FlowDeps,
  FlowEffect,
  FlowEvent,
  FlowStepResult,
  Lang,
  Observation,
  Prompt,
  ValidationIssue,
} from "./types";
import { classifyConfirmation } from "./confirm";
import { matchBeneficiary, resolveDisambiguation } from "./match";
import { disambiguationOptions, readbackDaily, readbackRegistration, readbackVisit } from "./prompts";
import { plainValues, validate } from "./validate";

export const KIND_FIELDS: Record<DraftKind, FieldKey[]> = {
  daily_record: ["date", "attendance", "hotMeals", "thrDistributed"],
  home_visit: ["beneficiaryName", "beneficiaryId", "visitDate", "weightKg", "observations", "notes"],
  register_beneficiary: ["name", "category", "sex", "ageMonths", "guardianName", "expectedDeliveryDate"],
};
const NUMERIC_FIELDS: FieldKey[] = ["attendance", "hotMeals", "thrDistributed", "weightKg", "ageMonths"];

export function initialContext(lang: Lang, mode: FlowContext["mode"] = "conversational"): FlowContext {
  return { state: "idle", lang, draft: null, issues: [], failedAttempts: 0, silenceCount: 0, mode };
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

type Out = FlowStepResult;

function say(ctx: FlowContext, prompts: Prompt[], extra: FlowEffect[] = [], listen = true): Out {
  const effects: FlowEffect[] = [...extra, ...prompts.map((p) => ({ type: "speak", prompt: p }) as FlowEffect)];
  if (listen) effects.push({ type: "listen" });
  return { ctx: { ...ctx, lastPrompt: prompts.length ? prompts[prompts.length - 1] : ctx.lastPrompt }, effects };
}

function newDraft(kind: DraftKind, deps: FlowDeps): Draft {
  const now = deps.now();
  return { id: deps.newId(), kind, fields: {}, turns: [], createdAt: now, updatedAt: now };
}

function cloneDraft(d: Draft, deps: FlowDeps): Draft {
  return { ...d, fields: { ...d.fields }, turns: [...d.turns], updatedAt: deps.now() };
}

function candidateFor(draft: Draft, ctx: FlowContext, deps: FlowDeps): BeneficiaryCandidate | undefined {
  const id = draft.fields.beneficiaryId?.value;
  if (!id) return undefined;
  return deps.candidates.find((c) => c.id === id) ?? ctx.pendingCandidates?.find((c) => c.id === id);
}

/** Merge extracted fields (evidence-backed only) into a draft copy. Returns changed field keys. */
function mergeExtraction(draft: Draft, ex: ExtractionResult, ctx: FlowContext): FieldKey[] {
  const allowed = KIND_FIELDS[draft.kind];
  const changed: FieldKey[] = [];
  let entries = (Object.entries(ex.fields) as [FieldKey, ExtractedField<unknown> | undefined][]).filter(
    ([k, f]) => f && allowed.includes(k) && f.evidence.length > 0 && k !== "beneficiaryId",
  );
  // Clarification answer the extractor could not associate ("26" while asking for hotMeals)
  const pf = ctx.pendingField;
  if (pf && NUMERIC_FIELDS.includes(pf) && allowed.includes(pf) && !ex.fields[pf] && ex.unassignedNumbers.length) {
    const n = ex.unassignedNumbers[ex.unassignedNumbers.length - 1];
    entries.push([pf, { value: n.value, evidence: [n.evidence], method: ex.method, confidence: 0.7 }]);
  }
  // Guided mode: only accept the field that was asked for (when it was provided)
  if (ctx.mode === "guided" && pf && entries.some(([k]) => k === pf)) entries = entries.filter(([k]) => k === pf);

  for (const [k, f] of entries) {
    const prev = draft.fields[k];
    if (prev && JSON.stringify(prev.value) === JSON.stringify(f!.value)) continue;
    draft.fields[k] = f!;
    changed.push(k);
    if (k === "beneficiaryName") delete draft.fields.beneficiaryId;
  }
  if (draft.kind === "home_visit" && ex.observations.length) {
    const prev = (draft.fields.observations?.value as Observation[] | undefined) ?? [];
    const merged = [...prev.filter((o) => !ex.observations.some((n) => n.code === o.code)), ...ex.observations];
    draft.fields.observations = {
      value: merged,
      evidence: merged.map((o) => o.evidence),
      method: ex.method,
      confidence: 0.85,
    };
    changed.push("observations");
  }
  return changed;
}

function promptForIssue(iss: ValidationIssue, draft: Draft, today?: string): { prompt: Prompt; field: FieldKey } {
  const v = plainValues(draft.fields);
  switch (iss.code) {
    case "duplicate_record":
      return { prompt: { key: "duplicate_daily", params: { date: String(v.date ?? ""), today: today ?? "" } }, field: "date" };
    case "meals_exceed_attendance":
      return { prompt: { key: "conflict_meals_attendance", params: { attendance: Number(v.attendance), hotMeals: Number(v.hotMeals) } }, field: "hotMeals" };
    case "missing_required":
      return { prompt: { key: "ask_field", params: { field: iss.field } }, field: iss.field };
    case "unknown_beneficiary":
      return { prompt: { key: "no_beneficiary_match", params: { name: String(v.beneficiaryName ?? "") } }, field: "beneficiaryName" };
    default: {
      const value = v[iss.field];
      return {
        prompt: { key: "invalid_value", params: { field: iss.field, value: value === undefined ? "" : (value as string | number) } },
        field: iss.field,
      };
    }
  }
}

function readbackFor(ctx: FlowContext, draft: Draft, deps: FlowDeps): Prompt {
  const v = plainValues(draft.fields) as Record<string, never>;
  const lang = deps.responseLang ?? ctx.lang;
  if (draft.kind === "daily_record") return readbackDaily(lang, v, deps.today);
  if (draft.kind === "home_visit") return readbackVisit(lang, v, candidateFor(draft, ctx, deps), deps.today);
  return readbackRegistration(lang, v);
}

/**
 * Re-evaluate the draft: resolve beneficiary, fill safe defaults, validate and
 * decide the single next question — or read back for confirmation.
 */
function advance(ctx: FlowContext, draftIn: Draft, deps: FlowDeps, pre: FlowEffect[] = [], prePrompts: Prompt[] = []): Out {
  const draft = draftIn;
  const persist: FlowEffect = { type: "persist_draft", draft };
  let c: FlowContext = { ...ctx, draft, pendingCandidates: undefined, pendingField: undefined };

  // Safe defaults: the date defaults to today (always read back before saving).
  const dateKey: FieldKey | undefined = draft.kind === "daily_record" ? "date" : draft.kind === "home_visit" ? "visitDate" : undefined;
  if (dateKey && !draft.fields[dateKey]) {
    draft.fields[dateKey] = { value: deps.today, evidence: [], method: "deterministic", confidence: 0.5 };
  }

  // Beneficiary resolution (home visits)
  if (draft.kind === "home_visit" && draft.fields.beneficiaryName && !draft.fields.beneficiaryId) {
    const spoken = String(draft.fields.beneficiaryName.value);
    const m = matchBeneficiary(spoken, deps.candidates);
    if (m.kind === "ambiguous") {
      c = { ...c, state: "disambiguating", pendingCandidates: m.candidates, pendingField: "beneficiaryId", issues: [{ code: "ambiguous_beneficiary", field: "beneficiaryId", severity: "error", params: { name: spoken } }] };
      return say(c, [...prePrompts, { key: "disambiguate", params: { name: spoken, options: disambiguationOptions(deps.responseLang ?? ctx.lang, m.candidates), count: m.candidates.length } }], [...pre, persist]);
    }
    if (m.kind === "unique") {
      draft.fields.beneficiaryId = {
        value: m.candidate.id,
        evidence: draft.fields.beneficiaryName.evidence,
        method: draft.fields.beneficiaryName.method,
        confidence: Math.min(draft.fields.beneficiaryName.confidence, m.score),
      };
    } else if (deps.dueCandidates?.length) {
      // Not a name in the list: offer today's visits instead of a dead end.
      delete draft.fields.beneficiaryName;
      const due = deps.dueCandidates.slice(0, 5);
      c = { ...c, state: "disambiguating", pendingCandidates: due, pendingField: "beneficiaryId", issues: [] };
      return say(c, [...prePrompts, { key: "choose_due", params: { name: spoken, options: disambiguationOptions(deps.responseLang ?? ctx.lang, due), count: due.length } }], [...pre, persist]);
    } else {
      delete draft.fields.beneficiaryName;
      c = { ...c, state: "clarifying", pendingField: "beneficiaryName", issues: [{ code: "unknown_beneficiary", field: "beneficiaryName", severity: "error", params: { name: spoken } }] };
      return say(c, [...prePrompts, { key: "no_beneficiary_match", params: { name: spoken } }], [...pre, persist]);
    }
  }

  // Adults' ages are spoken in years ("25"): store months like children's.
  const age = draft.fields.ageMonths;
  if (draft.kind === "register_beneficiary" && age && draft.fields.category && draft.fields.category.value !== "child") {
    const n = Number(age.value);
    if (Number.isFinite(n) && n >= 10 && n <= 60) draft.fields.ageMonths = { ...age, value: n * 12 };
  }

  // "Let's do today's visit" (no name): offer the visits that are due.
  if (draft.kind === "home_visit" && !draft.fields.beneficiaryName && !draft.fields.beneficiaryId && deps.dueCandidates?.length) {
    const due = deps.dueCandidates.slice(0, 5);
    c = { ...c, state: "disambiguating", pendingCandidates: due, pendingField: "beneficiaryId" };
    return say(c, [...prePrompts, { key: "choose_due", params: { name: "", options: disambiguationOptions(deps.responseLang ?? ctx.lang, due), count: due.length } }], [...pre, persist]);
  }

  const cand = candidateFor(draft, c, deps);
  const issues = validate(draft.kind, draft.fields, { limits: deps.limits, today: deps.today, beneficiaryCategory: cand?.category, existing: deps.existingDailyDates });
  c = { ...c, issues };
  const errors = issues.filter((i) => i.severity === "error");
  const firstError = errors[0];
  if (firstError) {
    // Missing fields are asked together, the way a worker would say them: one open
    // question for an empty record, then everything still missing in one sentence.
    if (firstError.code === "missing_required" && c.mode === "conversational") {
      const missing = errors.filter((i) => i.code === "missing_required").map((i) => i.field);
      c = { ...c, state: "clarifying", pendingField: missing[0] };
      const empty = !Object.entries(draft.fields).some(([k, f]) => f.evidence.length > 0 || (f.method === "manual" && k !== "beneficiaryId"));
      if (empty && draft.kind !== "home_visit") return say(c, [...prePrompts, { key: "ask_all", params: { kind: draft.kind } }], [...pre, persist]);
      if (missing.length > 1) return say(c, [...prePrompts, { key: "ask_missing", params: { fields: missing.join(",") } }], [...pre, persist]);
    }
    const { prompt, field } = promptForIssue(firstError, draft, deps.today);
    c = { ...c, state: "clarifying", pendingField: field };
    return say(c, [...prePrompts, prompt], [...pre, persist]);
  }

  // A visit is more than a name: ask once, openly, about weight and what was seen,
  // before reading back (also when the visit was opened from a task).
  if (draft.kind === "home_visit" && !c.detailsAsked && !draft.fields.weightKg && !draft.fields.observations && !draft.fields.notes) {
    c = { ...c, state: "clarifying", pendingField: "weightKg", detailsAsked: true };
    return say(c, [...prePrompts, { key: "ask_all", params: { kind: draft.kind, name: cand?.name ?? String(draft.fields.beneficiaryName?.value ?? "") } }], [...pre, persist]);
  }
  c = { ...c, state: "awaiting_confirmation" };
  return say(c, [...prePrompts, readbackFor(c, draft, deps)], [...pre, persist]);
}

function cancel(ctx: FlowContext): Out {
  const effects: FlowEffect[] = [];
  if (ctx.draft) effects.push({ type: "clear_draft", draftId: ctx.draft.id });
  effects.push({ type: "haptic", pattern: "warning" });
  const c: FlowContext = { ...ctx, state: "cancelled", draft: null, pendingField: undefined, pendingCandidates: undefined, issues: [], failedAttempts: 0, silenceCount: 0 };
  return say(c, [{ key: "cancelled" }], effects, false);
}

function save(ctx: FlowContext, deps: FlowDeps): Out {
  const draft = ctx.draft!;
  const cand = candidateFor(draft, ctx, deps);
  const issues = validate(draft.kind, draft.fields, { limits: deps.limits, today: deps.today, beneficiaryCategory: cand?.category });
  if (issues.some((i) => i.severity === "error")) return advance(ctx, cloneDraft(draft, deps), deps);
  return {
    ctx: { ...ctx, state: "saving", issues, failedAttempts: 0, silenceCount: 0 },
    effects: [{ type: "haptic", pattern: "tick" }, { type: "save", draft }],
  };
}

function repeatLast(ctx: FlowContext): Out {
  return say(ctx, [ctx.lastPrompt ?? { key: "ask_intent" }]);
}

function notUnderstood(ctx: FlowContext, deps: FlowDeps): Out {
  const failed = ctx.failedAttempts + 1;
  let c: FlowContext = { ...ctx, failedAttempts: failed };
  if (failed >= 2 && ctx.mode === "conversational") {
    c = { ...c, mode: "guided" };
    if (c.draft) return advance(c, cloneDraft(c.draft, deps), deps, [], [{ key: "offer_guided" }]);
    return say(c, [{ key: "offer_guided" }, { key: "ask_intent" }]);
  }
  const again = ctx.lastPrompt ?? { key: "ask_intent" as const };
  return say(c, [{ key: "repeat_please" }, again]);
}

function addTurn(draft: Draft, ex: ExtractionResult, deps: FlowDeps) {
  draft.turns.push({ transcript: ex.transcript, at: deps.now(), method: ex.method });
}

// ---------------------------------------------------------------------------
// Reducer
// ---------------------------------------------------------------------------

export function step(ctx: FlowContext, event: FlowEvent, deps: FlowDeps): FlowStepResult {
  switch (event.type) {
    case "RESET":
      return { ctx: initialContext(ctx.lang, ctx.mode), effects: [] };

    case "CANCEL":
      return cancel(ctx);

    case "START": {
      const base: FlowContext = { ...ctx, failedAttempts: 0, silenceCount: 0, issues: [], detailsAsked: false };
      if (!event.kind) return say({ ...base, state: "listening", draft: null }, [{ key: "ask_intent" }]);
      return advance(base, newDraft(event.kind, deps), deps);
    }

    case "SILENCE": {
      if (ctx.state === "saving" || ctx.state === "saved" || ctx.state === "cancelled" || ctx.state === "paused") return { ctx, effects: [] };
      const n = ctx.silenceCount + 1;
      if (n <= 1) return say({ ...ctx, silenceCount: n }, [ctx.lastPrompt ?? { key: "still_there" }]);
      const effects: FlowEffect[] = ctx.draft ? [{ type: "persist_draft", draft: ctx.draft }] : [];
      return say({ ...ctx, silenceCount: n, state: "paused" }, [{ key: "paused" }], effects, false);
    }

    case "STT_FAILED":
      return notUnderstood(ctx, deps);

    case "SAVE_OK": {
      const effects: FlowEffect[] = [];
      if (ctx.draft) effects.push({ type: "clear_draft", draftId: ctx.draft.id });
      effects.push({ type: "haptic", pattern: "success" });
      const c: FlowContext = { ...ctx, state: "saved", draft: null, issues: [], pendingField: undefined, pendingCandidates: undefined, failedAttempts: 0, silenceCount: 0 };
      return say(c, [{ key: event.offline ? "saved_offline" : "saved" }], effects, false);
    }

    case "SAVE_FAILED": {
      const effects: FlowEffect[] = [{ type: "haptic", pattern: "warning" }];
      if (ctx.draft) effects.push({ type: "persist_draft", draft: ctx.draft });
      return say({ ...ctx, state: "recovering" }, [{ key: "paused" }], effects, false);
    }

    case "RESUME": {
      const c: FlowContext = { ...ctx, failedAttempts: 0, silenceCount: 0 };
      return advance(c, cloneDraft(event.draft, deps), deps);
    }

    case "CONFIRM": {
      // The confirm button also works on a paused draft; save() re-validates first.
      if ((ctx.state === "awaiting_confirmation" || ctx.state === "recovering" || ctx.state === "paused") && ctx.draft) return save(ctx, deps);
      return { ctx, effects: [] };
    }

    case "SELECT_CANDIDATE": {
      if (!ctx.draft) return { ctx, effects: [] };
      const cand = ctx.pendingCandidates?.find((c) => c.id === event.beneficiaryId) ?? deps.candidates.find((c) => c.id === event.beneficiaryId);
      if (!cand) return say(ctx, [ctx.lastPrompt ?? { key: "not_understood" }]);
      const d = cloneDraft(ctx.draft, deps);
      d.fields.beneficiaryId = { value: cand.id, evidence: [], method: "manual", confidence: 1 };
      d.fields.beneficiaryName = { value: cand.name, evidence: [], method: "manual", confidence: 1 };
      return advance({ ...ctx, failedAttempts: 0, silenceCount: 0 }, d, deps);
    }

    case "MANUAL_EDIT": {
      if (!ctx.draft || !KIND_FIELDS[ctx.draft.kind].includes(event.field)) return { ctx, effects: [] };
      const d = cloneDraft(ctx.draft, deps);
      if (event.value === undefined) delete d.fields[event.field];
      else d.fields[event.field] = { value: event.value, evidence: [], method: "manual", confidence: 1 };
      if (event.field === "beneficiaryName") delete d.fields.beneficiaryId;
      if (event.field === "beneficiaryId") {
        const cand = deps.candidates.find((c) => c.id === event.value);
        if (cand) d.fields.beneficiaryName = { value: cand.name, evidence: [], method: "manual", confidence: 1 };
      }
      d.turns.push({ transcript: `[manual] ${event.field}`, at: deps.now(), method: "manual" });
      return advance({ ...ctx, failedAttempts: 0, silenceCount: 0 }, d, deps);
    }

    case "UTTERANCE":
      return onUtterance({ ...ctx, silenceCount: 0 }, event.extraction, deps);
  }
  return { ctx, effects: [] };
}

function onUtterance(ctx: FlowContext, ex: ExtractionResult, deps: FlowDeps): Out {
  if (ctx.state === "saving") return { ctx, effects: [] };
  const transcript = ex.transcript ?? "";
  if (!transcript.trim()) return notUnderstood(ctx, deps);
  if (ex.intent === "stop") {
    const effects: FlowEffect[] = ctx.draft ? [{ type: "persist_draft", draft: ctx.draft }] : [];
    return say({ ...ctx, state: "paused" }, [{ key: "paused" }], effects, false);
  }

  // --- Confirmation stage -------------------------------------------------
  if ((ctx.state === "awaiting_confirmation" || ctx.state === "recovering") && ctx.draft) {
    const cls = ctx.draft.kind === "home_visit" && ex.observations.length ? "correction"
      : classifyConfirmation(transcript, ctx.lang);
    switch (cls) {
      case "confirm":
        return save(ctx, deps);
      case "cancel":
        return cancel(ctx);
      case "repeat":
        return repeatLast(ctx);
      case "deny":
        return say({ ...ctx, state: "clarifying", pendingField: undefined }, [{ key: "ask_field", params: { field: "change" } }]);
      case "correction": {
        const d = cloneDraft(ctx.draft, deps);
        const changed = mergeExtraction(d, ex, ctx);
        if (!changed.length) return say(ctx, [{ key: "confirm_ambiguous" }]);
        addTurn(d, ex, deps);
        const first = changed[0];
        const val = d.fields[first]?.value;
        const applied: Prompt = { key: "correction_applied", params: { field: first, value: typeof val === "number" || typeof val === "string" ? val : "" } };
        return advance({ ...ctx, failedAttempts: 0 }, d, deps, [{ type: "haptic", pattern: "tick" }], [applied]);
      }
      default:
        return say(ctx, [{ key: "confirm_ambiguous" }]);
    }
  }

  // --- Global control intents --------------------------------------------
  if (ex.intent === "cancel") return cancel(ctx);
  if (ex.intent === "repeat") return repeatLast(ctx);

  // --- Disambiguation -----------------------------------------------------
  if (ctx.state === "disambiguating" && ctx.draft && ctx.pendingCandidates?.length) {
    const r = resolveDisambiguation(transcript, ctx.pendingCandidates);
    if (r.kind === "unique") {
      const d = cloneDraft(ctx.draft, deps);
      const spokenEv = { start: 0, end: transcript.length, text: transcript };
      d.fields.beneficiaryId = { value: r.candidate.id, evidence: [spokenEv], method: ex.method, confidence: r.score };
      const { beneficiaryName: _ignored, ...rest } = ex.fields;
      void _ignored;
      mergeExtraction(d, { ...ex, fields: rest }, { ...ctx, pendingField: undefined });
      addTurn(d, ex, deps);
      return advance({ ...ctx, failedAttempts: 0 }, d, deps);
    }
    if (r.kind === "ambiguous" && r.candidates.length < ctx.pendingCandidates.length) {
      const name = String(ctx.draft.fields.beneficiaryName?.value ?? "");
      return say({ ...ctx, pendingCandidates: r.candidates }, [{ key: "disambiguate", params: { name, options: disambiguationOptions(deps.responseLang ?? ctx.lang, r.candidates), count: r.candidates.length } }]);
    }
    // A new name entirely? ("no, Sunita")
    if (ex.fields.beneficiaryName && ex.fields.beneficiaryName.evidence.length) {
      const d = cloneDraft(ctx.draft, deps);
      mergeExtraction(d, ex, ctx);
      addTurn(d, ex, deps);
      return advance(ctx, d, deps);
    }
    const failed = ctx.failedAttempts + 1;
    return say({ ...ctx, failedAttempts: failed }, [ctx.lastPrompt ?? { key: "not_understood" }]);
  }

  // --- No draft yet: route the intent ------------------------------------
  if (!ctx.draft) {
    switch (ex.intent) {
      case "daily_record":
      case "home_visit":
      case "register_beneficiary": {
        const d = newDraft(ex.intent, deps);
        mergeExtraction(d, ex, ctx);
        addTurn(d, ex, deps);
        return advance({ ...ctx, failedAttempts: 0, detailsAsked: false }, d, deps);
      }
      case "briefing":
        return { ctx: { ...ctx, state: "idle", failedAttempts: 0 }, effects: [{ type: "navigate", to: "briefing" }] };
      case "show_tasks":
        return { ctx: { ...ctx, state: "idle", failedAttempts: 0 }, effects: [{ type: "navigate", to: "tasks" }] };
      case "show_followups":
        return { ctx: { ...ctx, state: "idle", failedAttempts: 0 }, effects: [{ type: "navigate", to: "followups" }] };
      case "resume":
        return say({ ...ctx, state: "listening" }, [{ key: "ask_intent" }]);
      default:
        return notUnderstood({ ...ctx, state: "listening", lastPrompt: ctx.lastPrompt ?? { key: "ask_intent" } }, deps);
    }
  }

  // --- Draft in progress (clarifying / listening / paused / saved-with-draft) ---
  if (ex.intent === "resume" && ctx.state === "paused") return advance(ctx, cloneDraft(ctx.draft, deps), deps);
  const d = cloneDraft(ctx.draft, deps);
  // Registration: once the person's name is known, another bare name is the guardian's.
  if (d.kind === "register_beneficiary" && d.fields.name && !d.fields.guardianName && ex.fields.name && !ex.fields.guardianName && ctx.pendingField !== "name") {
    const { name: guardian, ...rest } = ex.fields;
    ex = { ...ex, fields: { ...rest, guardianName: guardian } };
  }
  const changed = mergeExtraction(d, ex, ctx);
  // "Nothing else" after the open visit question: go on to the read-back.
  if (!changed.length && d.kind === "home_visit" && ctx.lastPrompt?.key === "ask_all") return advance(ctx, d, deps);
  if (!changed.length) {
    // "no" / "nahi" while being asked what to change → ask again, never save
    return notUnderstood(ctx, deps);
  }
  addTurn(d, ex, deps);
  return advance({ ...ctx, failedAttempts: 0 }, d, deps);
}
