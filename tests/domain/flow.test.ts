import { describe, expect, it } from "vitest";
import { extract, initialContext, renderPrompt, step, type DraftKind, type FlowContext, type FlowDeps, type Lang } from "@/lib/domain";
import { makeDeps, TODAY } from "./helpers";

function say(ctx: FlowContext, text: string, deps: FlowDeps, lang: Lang = "en") {
  const kind: DraftKind | undefined = ctx.draft?.kind;
  const ex = extract(text, { lang, today: TODAY, draftKind: kind, expecting: ctx.pendingField });
  return step(ctx, { type: "UTTERANCE", extraction: ex }, deps);
}

const spoken = (r: ReturnType<typeof step>, lang: Lang = "en") =>
  r.effects.flatMap((e) => (e.type === "speak" ? [renderPrompt(lang, e.prompt)] : [])).join(" ");

const values = (ctx: FlowContext) => Object.fromEntries(Object.entries(ctx.draft?.fields ?? {}).map(([k, f]) => [k, f.value]));

describe("ask everything once, then only what is missing", () => {
  it("opens a daily record with one question for all three numbers, THR included", () => {
    const deps = makeDeps();
    const r = step(initialContext("en"), { type: "START", kind: "daily_record" }, deps);
    expect(r.effects.find((e) => e.type === "speak")).toMatchObject({ prompt: { key: "ask_all", params: { kind: "daily_record" } } });
    expect(spoken(r)).toMatch(/ration/);
  });

  it("asks the still-missing daily fields together, then reads back", () => {
    const deps = makeDeps();
    let r = step(initialContext("en"), { type: "START", kind: "daily_record" }, deps);
    r = say(r.ctx, "28 children came today", deps);
    expect(r.ctx.state).toBe("clarifying");
    expect(spoken(r)).toBe("I still need the hot meals and take-home ration packets.");
    r = say(r.ctx, "25 got hot meals and 30 ration packets", deps);
    expect(r.ctx.state).toBe("awaiting_confirmation");
    expect(spoken(r)).toBe("Today: attendance 28, hot meals 25, take-home ration 30 packets. Is this correct?");
  });

  it("refuses a second daily record for a day that is already saved", () => {
    const deps = { ...makeDeps(), existingDailyDates: [TODAY] };
    let r = step(initialContext("en"), { type: "START", kind: "daily_record" }, deps);
    r = say(r.ctx, "28 came, 25 hot meals, 30 ration", deps);
    expect(r.ctx.state).toBe("clarifying");
    expect(spoken(r)).toMatch(/already saved/);
    expect(r.effects.some((e) => e.type === "save")).toBe(false);
  });
});

describe("registration collects the basic identity", () => {
  it("takes name, sex, age and mother's name from one sentence", () => {
    const deps = makeDeps();
    let r = step(initialContext("hi"), { type: "START", kind: "register_beneficiary" }, deps);
    r = say(r.ctx, "Ravi, 2 saal ka ladka, maa ka naam Kamla", deps, "hi");
    expect(values(r.ctx)).toMatchObject({ name: "Ravi", category: "child", sex: "male", ageMonths: 24, guardianName: "Kamla" });
    expect(r.ctx.state).toBe("awaiting_confirmation");
  });

  it("asks for what is missing together, and a bare name then fills the guardian", () => {
    const deps = makeDeps();
    let r = step(initialContext("en"), { type: "START", kind: "register_beneficiary" }, deps);
    r = say(r.ctx, "new registration Meera, a pregnant woman, 24 years", deps);
    expect(values(r.ctx)).toMatchObject({ name: "Meera", category: "pregnant", ageMonths: 288 });
    expect(r.ctx.pendingField).toBe("guardianName");
    r = say(r.ctx, "Suresh", deps);
    expect(values(r.ctx)).toMatchObject({ name: "Meera", guardianName: "Suresh" });
    expect(r.ctx.state).toBe("awaiting_confirmation");
  });

  it("asks a child's sex", () => {
    const deps = makeDeps();
    let r = step(initialContext("en"), { type: "START", kind: "register_beneficiary" }, deps);
    r = say(r.ctx, "Asha, child, 3 years, mother Geeta", deps);
    expect(r.ctx.pendingField).toBe("sex");
    r = say(r.ctx, "girl", deps);
    expect(values(r.ctx)).toMatchObject({ sex: "female" });
    expect(r.ctx.state).toBe("awaiting_confirmation");
  });
});

describe("home visits ask about the visit before the read-back", () => {
  it("a visit opened for a known person asks for weight and observations first", () => {
    const deps = makeDeps();
    let r = step(initialContext("en"), { type: "START", kind: "home_visit" }, deps);
    r = step(r.ctx, { type: "SELECT_CANDIDATE", beneficiaryId: "b-ka" }, deps);
    expect(r.ctx.state).toBe("clarifying");
    expect(spoken(r)).toMatch(/Tell me about the visit to Kavitha/);
    r = say(r.ctx, "weight 9.5 kilo, she has a cough", deps);
    expect(r.ctx.state).toBe("awaiting_confirmation");
    expect(values(r.ctx)).toMatchObject({ weightKg: 9.5 });
  });

  it("'nothing else' goes straight to the read-back", () => {
    const deps = makeDeps();
    let r = step(initialContext("en"), { type: "START", kind: "home_visit" }, deps);
    r = step(r.ctx, { type: "SELECT_CANDIDATE", beneficiaryId: "b-la" }, deps);
    r = say(r.ctx, "nothing else", deps);
    expect(r.ctx.state).toBe("awaiting_confirmation");
  });
});

describe("a visit without a known name offers the visits due", () => {
  it("'let's do the visit today' does not treat 'let' as a name", () => {
    const deps = makeDeps();
    const ex = extract("let's do the visit today", { lang: "en", today: TODAY });
    expect(ex.fields.beneficiaryName?.value).toBeUndefined();
    const due = deps.candidates.slice(0, 2);
    const r = step(initialContext("en"), { type: "UTTERANCE", extraction: ex }, { ...deps, dueCandidates: due });
    expect(spoken(r)).not.toMatch(/let/i);
    expect(r.ctx.state).toBe("disambiguating");
  });
});
