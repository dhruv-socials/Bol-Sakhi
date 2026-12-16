/**
 * Turns the assistant layer's verified action into what the voice dock does next:
 * a command, a pick from the current screen's list, or a spoken reply. Pure.
 */
import { ASSIST_DRAFT, type AssistAction } from "./assistant";
import type { Command, NavTarget } from "./commands";
import { matchBeneficiary } from "./match";
import type { BeneficiaryCandidate, Lang } from "./types";

export type AssistOutcome = Command | { say: string } | { pick: number };

export interface AssistCommandContext {
  /** The worker's words, copied into the record it starts. */
  said: string;
  candidates: BeneficiaryCandidate[];
  /** Reply when the named person is not on the worker's list. */
  notFound: (name: string) => string;
}

export function assistToCommand(a: AssistAction, ctx: AssistCommandContext): AssistOutcome {
  const draft = ASSIST_DRAFT[a.action];
  if (draft) return { kind: "start", draft, seed: ctx.said };
  switch (a.action) {
    case "navigate": return { kind: "go", to: a.target as NavTarget };
    case "open_person": {
      const match = matchBeneficiary(a.target ?? "", ctx.candidates);
      return match.kind === "none" ? { say: ctx.notFound(a.target ?? "") } : { kind: "open_beneficiary", match };
    }
    case "continue_draft": return { kind: "resume" };
    case "pick_item": return { pick: Number(a.target) - 1 };
    case "back": case "briefing": case "who_to_visit": case "describe": case "repeat": case "help": case "sleep":
      return { kind: a.action };
    case "set_language": return { kind: "set_language", lang: a.target as Lang };
    case "quiet_on": case "quiet_off": return { kind: "quiet", on: a.action === "quiet_on" };
    case "noisy_on": case "noisy_off": return { kind: "noisy", on: a.action === "noisy_on" };
    case "voice_mode_off": return { kind: "voice_mode", on: false };
    default: return { say: a.reply };
  }
}
