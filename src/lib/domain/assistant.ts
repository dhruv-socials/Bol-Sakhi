/**
 * Sakhi's assistant layer: what a language model may ask the app to do.
 *
 * The deterministic grammar (commands.ts) answers first. When it cannot place a
 * request ("let's finish today's visits", "how many children have I registered?",
 * "make the voice slower… no, put it in Tamil"), the model reads the request
 * plus a small set of facts about the worker's day and picks ONE action from a
 * closed list. This module is the contract both sides trust:
 *
 *  - ASSIST_ACTIONS is the complete list. There is no free-form action, no
 *    delete, no approval, no task assignment: a worker's account cannot do those,
 *    so Sakhi cannot either (the server also refuses non-worker accounts).
 *  - verifyAssistAction() re-checks everything the model returned: unknown
 *    actions become "unclear", targets must be valid for the action, and a spoken
 *    answer may only quote numbers that appear in the facts it was given.
 *  - Nothing here saves data. Record actions open the talk screen, where the
 *    worker still hears the read-back and confirms.
 */
import type { DraftKind, Lang } from "./types";
import type { NavTarget } from "./commands";

export const ASSIST_ACTIONS = [
  "navigate",          // target: home | tasks | followups | beneficiaries | records | settings
  "open_person",       // target: the person's name as said
  "start_daily_record",
  "start_home_visit",  // target: person's name or null
  "start_registration",// target: new person's name or null
  "continue_draft",
  "pick_item",         // target: 1-based position on the current screen
  "back",
  "briefing",
  "who_to_visit",
  "describe",
  "repeat",
  "help",
  "sleep",
  "set_language",      // target: en | hi | ta | te
  "quiet_on",
  "quiet_off",
  "noisy_on",
  "noisy_off",
  "voice_mode_off",
  "answer",            // reply: an answer grounded in the facts
  "not_allowed",       // reply: why the worker's account cannot do this
  "unclear",           // reply: a short question asking what they meant
] as const;

export type AssistActionKind = (typeof ASSIST_ACTIONS)[number];

export interface AssistAction {
  action: AssistActionKind;
  target: string | null;
  reply: string;
}

/** What the model is told about the worker's day. Small, and never another person's data. */
export interface AssistFacts {
  today: string;
  screen: string;
  screenItems: string[];
  visitsDue: number;
  dueNames: string[];
  followUps: number;
  overdue: number;
  dailyRecordDone: boolean;
  peopleRegistered: number;
  children: number;
  pregnant: number;
  lactating: number;
  recordsWaitingToSync: number;
  draftInProgress: boolean;
  quietMode: boolean;
  noisyMode: boolean;
  language: Lang;
}

export const NAV_TARGETS: NavTarget[] = ["home", "tasks", "followups", "beneficiaries", "records", "settings"];
const LANG_CODES: Lang[] = ["en", "hi", "ta", "te"];

/** OpenAI strict-mode schema: every key required, nullable via type arrays. */
export const ASSIST_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["action", "target", "reply"],
  properties: {
    action: { type: "string", enum: [...ASSIST_ACTIONS] },
    target: { type: ["string", "null"] },
    reply: { type: "string" },
  },
} as const;

/** Every number in a text, in any of the four scripts' digits. */
function numbersIn(text: string): string[] {
  const ascii = text.replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 0x0966))
    .replace(/[௦-௯]/g, (d) => String(d.charCodeAt(0) - 0x0be6))
    .replace(/[౦-౯]/g, (d) => String(d.charCodeAt(0) - 0x0c66));
  return ascii.match(/\d+/g) ?? [];
}

const unclear = (reply = ""): AssistAction => ({ action: "unclear", target: null, reply });

/**
 * Accepts only a well-formed action the worker's account may take.
 * `facts` grounds spoken answers: every number in an answer must come from them.
 */
export function verifyAssistAction(raw: unknown, facts: AssistFacts): AssistAction {
  if (!raw || typeof raw !== "object") return unclear();
  const r = raw as Record<string, unknown>;
  const action = typeof r.action === "string" ? r.action.trim() as AssistActionKind : null;
  if (!action || !(ASSIST_ACTIONS as readonly string[]).includes(action)) return unclear();
  const target = typeof r.target === "string" && r.target.trim() ? r.target.trim().slice(0, 80) : null;
  const reply = typeof r.reply === "string" ? r.reply.trim().slice(0, 280) : "";

  switch (action) {
    case "navigate":
      return target && (NAV_TARGETS as string[]).includes(target) ? { action, target, reply: "" } : unclear(reply);
    case "open_person":
      return target ? { action, target, reply: "" } : unclear(reply);
    case "start_home_visit":
    case "start_registration":
      return { action, target, reply: "" };
    case "pick_item": {
      const n = Number(target);
      return Number.isInteger(n) && n >= 1 && n <= Math.max(1, facts.screenItems.length) ? { action, target: String(n), reply: "" } : unclear(reply);
    }
    case "set_language":
      return target && (LANG_CODES as string[]).includes(target) ? { action, target, reply: "" } : unclear(reply);
    case "answer": {
      if (!reply) return unclear();
      // Grounding: an answer may not state a number the facts do not contain.
      const known = new Set(numbersIn(JSON.stringify(facts)));
      if (numbersIn(reply).some((n) => !known.has(n))) return unclear();
      return { action, target: null, reply };
    }
    case "not_allowed":
    case "unclear":
      return { action, target: null, reply };
    default:
      return { action, target: null, reply: "" };
  }
}

/** The talk-screen kind for a record action. */
export const ASSIST_DRAFT: Partial<Record<AssistActionKind, DraftKind>> = {
  start_daily_record: "daily_record",
  start_home_visit: "home_visit",
  start_registration: "register_beneficiary",
};
