/**
 * The voice system end to end at the language level: wake, sleep, navigation,
 * records and "Sakhi + request", in English, Hindi, Tamil and Telugu (native
 * script and romanised). Each phrase is what a recogniser typically writes down.
 */
import { describe, expect, it } from "vitest";
import { findWake, parseCommand, type Lang } from "@/lib/domain";
import { CANDIDATES } from "./helpers";

const ctx = (lang: Lang) => ({ lang, today: "2026-12-13", candidates: CANDIDATES });
const kind = (said: string, lang: Lang) => parseCommand(said, ctx(lang)).kind;

const WAKE: Record<Lang, string[]> = {
  en: ["Sakhi", "Hey Sakhi", "hi saki", "OK Sakhi", "hey sachi", "Sakhi ji"],
  hi: ["सखी", "हे सखी", "अरे सखी", "सखी जी", "सकी", "ओ साखी"],
  ta: ["சகி", "ஹே சகி", "சக்கி"],
  te: ["సఖి", "హే సఖి", "సఖీ"],
};
const SLEEP: Record<Lang, string[]> = {
  en: ["go to sleep", "thank you", "ok bye", "that's all", "good night Sakhi", "I'm done"],
  hi: ["बस", "बस करो", "सो जाओ", "धन्यवाद", "bas karo", "so jao"],
  ta: ["போதும்", "நன்றி", "தூங்கு"],
  te: ["చాలు", "ధన్యవాదాలు", "నిద్రపో"],
};
const NAV: Record<Lang, [string, string][]> = {
  en: [["show my tasks", "tasks"], ["go to profile", "settings"], ["open records", "records"], ["go home", "home"]],
  hi: [["काम दिखाओ", "tasks"], ["प्रोफ़ाइल खोलो", "settings"], ["पुराने रिकॉर्ड", "records"], ["kaam dikhao", "tasks"]],
  ta: [["பதிவுகள்", "records"], ["முகப்பு", "home"]],
  te: [["రికార్డులు", "records"], ["హోమ్", "home"]],
};

describe.each(["en", "hi", "ta", "te"] as Lang[])("voice in %s", (lang) => {
  it.each(WAKE[lang])("'%s' wakes Sakhi", (said) => {
    expect(findWake(said)).not.toBeNull();
    expect(kind(said, lang)).toBe("wake");
  });
  it.each(SLEEP[lang])("'%s' puts Sakhi to sleep", (said) => expect(kind(said, lang)).toBe("sleep"));
  it.each(NAV[lang])("'%s' opens %s", (said, to) => expect(parseCommand(said, ctx(lang))).toMatchObject({ kind: "go", to }));
  it.each(NAV[lang])("'Sakhi, %s' does the same after her name", (said, to) => {
    const name = WAKE[lang][0];
    expect(parseCommand(`${name} ${said}`, ctx(lang))).toMatchObject({ kind: "go", to });
  });
});

describe("records by voice", () => {
  it.each<[string, Lang, string]>([
    ["today's daily record", "en", "daily_record"],
    ["new registration", "en", "register_beneficiary"],
    ["aaj ka record", "hi", "daily_record"],
    ["naya registration", "hi", "register_beneficiary"],
    ["नया व्यक्ति जोड़ो", "hi", "register_beneficiary"],
  ])("'%s' (%s) starts %s", (said, lang, draft) => {
    expect(parseCommand(said, ctx(lang))).toMatchObject({ kind: "start", draft });
  });
});

describe("everyday talk does not wake her", () => {
  it.each(["sahi hai", "for god's sake", "सच्ची बात है", "aaj 25 bachche aaye", "सब ठीक है"])("'%s'", (said) => expect(findWake(said)).toBeNull());
});
