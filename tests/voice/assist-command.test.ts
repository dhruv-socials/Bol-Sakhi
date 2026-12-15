import { describe, expect, it } from "vitest";
import { assistToCommand, type AssistCommandContext } from "@/lib/domain/assist-command";
import type { AssistAction } from "@/lib/domain/assistant";
import type { BeneficiaryCandidate } from "@/lib/domain/types";

const candidates: BeneficiaryCandidate[] = [
  { id: "b1", displayId: "BS-1", name: "Sunita Devi", category: "pregnant" },
  { id: "b2", displayId: "BS-2", name: "Ravi Kumar", category: "child", ageMonths: 20 },
];
const ctx: AssistCommandContext = { said: "let's do today's register", candidates, notFound: (name) => `not found: ${name}` };
const act = (action: AssistAction["action"], target: string | null = null, reply = ""): AssistAction => ({ action, target, reply });

describe("assistToCommand", () => {
  it("starts a record seeded with the worker's words", () => {
    expect(assistToCommand(act("start_daily_record"), ctx)).toEqual({ kind: "start", draft: "daily_record", seed: ctx.said });
    expect(assistToCommand(act("start_home_visit"), ctx)).toEqual({ kind: "start", draft: "home_visit", seed: ctx.said });
    expect(assistToCommand(act("start_registration"), ctx)).toEqual({ kind: "start", draft: "register_beneficiary", seed: ctx.said });
  });

  it("navigates to a target screen", () => {
    expect(assistToCommand(act("navigate", "tasks"), ctx)).toEqual({ kind: "go", to: "tasks" });
  });

  it("opens a known person and replies when the person is unknown", () => {
    const found = assistToCommand(act("open_person", "Sunita Devi"), ctx);
    expect(found).toMatchObject({ kind: "open_beneficiary", match: { kind: "unique", candidate: { id: "b1" } } });
    expect(assistToCommand(act("open_person", "Zzyzx Qwerty"), ctx)).toEqual({ say: "not found: Zzyzx Qwerty" });
    expect(assistToCommand(act("open_person", null), ctx)).toEqual({ say: "not found: " });
  });

  it("maps a 1-based list pick to a 0-based index", () => {
    expect(assistToCommand(act("pick_item", "2"), ctx)).toEqual({ pick: 1 });
  });

  it("maps simple, language and toggle actions", () => {
    expect(assistToCommand(act("continue_draft"), ctx)).toEqual({ kind: "resume" });
    expect(assistToCommand(act("briefing"), ctx)).toEqual({ kind: "briefing" });
    expect(assistToCommand(act("sleep"), ctx)).toEqual({ kind: "sleep" });
    expect(assistToCommand(act("set_language", "ta"), ctx)).toEqual({ kind: "set_language", lang: "ta" });
    expect(assistToCommand(act("quiet_on"), ctx)).toEqual({ kind: "quiet", on: true });
    expect(assistToCommand(act("quiet_off"), ctx)).toEqual({ kind: "quiet", on: false });
    expect(assistToCommand(act("noisy_on"), ctx)).toEqual({ kind: "noisy", on: true });
    expect(assistToCommand(act("voice_mode_off"), ctx)).toEqual({ kind: "voice_mode", on: false });
  });

  it("falls back to the assistant's reply", () => {
    expect(assistToCommand(act("answer", null, "You have 3 visits today."), ctx)).toEqual({ say: "You have 3 visits today." });
  });
});
