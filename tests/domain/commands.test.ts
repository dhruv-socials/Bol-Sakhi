import { describe, expect, it } from "vitest";
import { parseCommand, type Command } from "@/lib/domain/commands";
import type { Lang } from "@/lib/domain/types";
import { CANDIDATES, TODAY } from "./helpers";

const run = (text: string, lang: Lang = "en") => parseCommand(text, { lang, today: TODAY, candidates: CANDIDATES });
const kind = (c: Command) => c.kind;

describe("parseCommand: navigation", () => {
  it.each([
    ["show my tasks", "en", "tasks"],
    ["tasks", "en", "tasks"],
    ["kaam dikhao", "hi", "tasks"],
    ["काम दिखाओ", "hi", "tasks"],
    ["பணிகள்", "ta", "tasks"],
    ["పనులు", "te", "tasks"],
    ["open follow ups", "en", "followups"],
    ["फॉलो अप दिखाओ", "hi", "followups"],
    ["show my records", "en", "records"],
    ["purane record dikhao", "hi", "records"],
    ["பழைய பதிவுகள்", "ta", "records"],
    ["beneficiary list", "en", "beneficiaries"],
    ["लाभार्थी दिखाओ", "hi", "beneficiaries"],
    ["open settings", "en", "settings"],
    ["సెట్టింగ్స్", "te", "settings"],
    ["go home", "en", "home"],
    ["home screen", "en", "home"],
  ] as const)("%s -> go %s", (text, lang, to) => {
    expect(run(text, lang)).toEqual({ kind: "go", to });
  });
});

describe("parseCommand: questions and settings", () => {
  it.each([
    ["Who do I need to visit?", "en", "who_to_visit"],
    ["aaj kiske ghar jana hai", "hi", "who_to_visit"],
    ["किसके घर जाना है", "hi", "who_to_visit"],
    ["யாரை பார்க்கணும்", "ta", "who_to_visit"],
    ["ఎవరిని చూడాలి", "te", "who_to_visit"],
    ["what do I need to do today", "en", "briefing"],
    ["aaj kya karna hai", "hi", "briefing"],
    ["help", "en", "help"],
    ["madad karo", "hi", "help"],
    ["read that again", "en", "repeat"],
    ["resume my unfinished record", "en", "resume"],
    ["jari rakho", "hi", "resume"],
  ] as const)("%s -> %s", (text, lang, expected) => {
    expect(kind(run(text, lang))).toBe(expected);
  });

  it.each([
    ["speak in Tamil", "en", "ta"],
    ["Tamil", "en", "ta"],
    ["hindi mein bolo", "hi", "hi"],
    ["तमिल में बोलो", "hi", "ta"],
    ["தமிழ்", "ta", "ta"],
    ["తెలుగులో మాట్లాడు", "te", "te"],
    ["english", "hi", "en"],
  ] as const)("%s -> language %s", (text, lang, target) => {
    expect(run(text, lang)).toEqual({ kind: "set_language", lang: target });
  });

  it("toggles quiet mode both ways", () => {
    expect(run("quiet mode")).toEqual({ kind: "quiet", on: true });
    expect(run("awaaz band karo", "hi")).toEqual({ kind: "quiet", on: true });
    expect(run("sound on")).toEqual({ kind: "quiet", on: false });
  });
});

describe("parseCommand: people", () => {
  it("opens a uniquely named beneficiary", () => {
    const c = run("open Anjali");
    expect(c.kind).toBe("open_beneficiary");
    expect(c.kind === "open_beneficiary" && c.match.kind === "unique" && c.match.candidate.id).toBe("b-an");
  });

  it("opens by native-script alias", () => {
    const c = run("लक्ष्मी दिखाओ", "hi");
    expect(c.kind === "open_beneficiary" && c.match.kind === "unique" && c.match.candidate.id).toBe("b-la");
  });

  it("treats a bare name as opening that person", () => {
    expect(kind(run("Kavitha"))).toBe("open_beneficiary");
  });

  it("never merges same-name people: two Priyas are ambiguous", () => {
    const c = run("show Priya");
    expect(c.kind === "open_beneficiary" && c.match.kind).toBe("ambiguous");
    expect(c.kind === "open_beneficiary" && c.match.kind === "ambiguous" && c.match.candidates.map((x) => x.id).sort()).toEqual(["b-pr", "b-ps"]);
  });
});

describe("parseCommand: starting records (hands the words to the flow)", () => {
  it.each([
    ["28 children came today", "en", "daily_record"],
    ["aaj 28 bachche aaye 26 ko khana mila", "hi", "daily_record"],
    ["record attendance", "en", "daily_record"],
    ["Priya ke ghar gayi", "hi", "home_visit"],
    ["start a home visit for Anjali", "en", "home_visit"],
    ["new child registration", "en", "register_beneficiary"],
    ["naya bachcha register karo", "hi", "register_beneficiary"],
  ] as const)("%s -> start %s", (text, lang, draft) => {
    const c = run(text, lang);
    expect(c).toEqual({ kind: "start", draft, seed: text });
  });

  it("does not turn record data into navigation", () => {
    expect(kind(run("2 follow up visits done and 28 children came"))).toBe("start");
  });
});

describe("parseCommand: refusal", () => {
  it.each(["", "   ", "tell me a joke", "delete all records", "transfer money"])("%j is unknown", (text) => {
    expect(kind(run(text))).toBe("unknown");
  });
});
