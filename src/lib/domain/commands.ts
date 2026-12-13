/**
 * Bounded voice commands for moving around the app (spec §17 "Voice navigation").
 *
 * Deterministic and multilingual (English, Hindi, Tamil, Telugu and code-mixed
 * romanised speech). Reuses the extractor's phrase matcher and the beneficiary
 * name matcher. A command never saves anything: record-starting commands hand the
 * transcript to the conversation flow, which keeps read-back and confirmation.
 * Anything outside this grammar is `unknown`; there are no open-ended actions.
 */
import { findWake } from "./wake";
import type { BeneficiaryCandidate, DraftKind, Lang, MatchResult } from "./types";
import { extract } from "./extract";
import { matchBeneficiary } from "./match";
import { findPhrases, REPEAT_WORDS, type PhraseHit } from "./lexicon";
import { tokenize, type Token } from "./script";

export type NavTarget = "home" | "tasks" | "followups" | "beneficiaries" | "records" | "settings";

export type Command =
  | { kind: "go"; to: NavTarget }
  | { kind: "open_beneficiary"; match: Exclude<MatchResult, { kind: "none" }> }
  | { kind: "start"; draft: DraftKind; seed: string }
  | { kind: "resume" }
  | { kind: "briefing" }
  | { kind: "who_to_visit" }
  | { kind: "repeat" }
  | { kind: "set_language"; lang: Lang }
  | { kind: "quiet"; on: boolean }
  | { kind: "help" }
  | { kind: "back" }
  | { kind: "voice_mode"; on: boolean }
  | { kind: "noisy"; on: boolean }
  | { kind: "describe" }
  | { kind: "sleep" }
  | { kind: "wake" }
  | { kind: "unknown" };

export interface CommandContext {
  lang: Lang;
  /** ISO yyyy-mm-dd, injected for determinism. */
  today: string;
  candidates: BeneficiaryCandidate[];
}

// ---------------------------------------------------------------------------
// Vocabulary
// ---------------------------------------------------------------------------

const NAV: Record<Exclude<NavTarget, "tasks" | "followups">, string[]> = {
  home: [
    "go home", "home screen", "home page", "main screen", "main page", "start screen", "go back home", "back to home",
    "home", "होम", "मुख्य पेज", "मुख्य स्क्रीन", "शुरुआत", "முகப்பு*", "ముఖ్య పేజీ", "హోమ్*",
  ],
  records: [
    "records", "my records", "record history", "history", "old records", "past records", "saved records",
    "purane record", "record dikhao", "records dikhao", "pichhle record",
    "रिकॉर्ड्स", "पुराने रिकॉर्ड", "रिकॉर्ड दिखाओ", "पिछले रिकॉर्ड", "इतिहास",
    "பதிவுகள்", "பழைய பதிவு*", "வரலாறு", "రికార్డులు", "పాత రికార్డు*", "చరిత్ర",
  ],
  beneficiaries: [
    "beneficiaries", "beneficiary list", "my beneficiaries", "all beneficiaries", "children list", "list of children",
    "labharthi", "bachchon ki list", "sab bachche",
    "लाभार्थी", "लाभार्थियों", "बच्चों की सूची", "सभी बच्चे",
    "பயனாளி*", "குழந்தைகள் பட்டியல்", "లబ్ధిదారు*", "పిల్లల జాబితా",
  ],
  settings: [
    "settings", "setting", "preferences", "options",
    "सेटिंग*", "सेटिंग्स", "அமைப்பு*", "செட்டிங்*", "సెట్టింగ్*", "అమరిక*",
  ],
};

const TASK_WORDS = [
  "tasks", "my tasks", "task list", "show tasks", "to do", "todo", "work list",
  "kaam dikhao", "kaam ki list", "kaam batao", "mera kaam",
  "काम दिखाओ", "काम की सूची", "मेरा काम", "कार्य",
  "பணிகள்", "வேலைகள்", "வேலை பட்டியல்", "పనులు", "పని జాబితా",
];

const FOLLOWUP_WORDS = [
  "follow up", "follow ups", "follow-up", "follow-ups", "followup", "followups", "pending follow",
  "फॉलो अप", "फॉलोअप", "फ़ॉलो-अप", "ఫాలో అప్", "ఫాలోఅప్", "பாலோ அப்", "பின்தொடர்*",
];

const BRIEFING_WORDS = [
  "what do i need to do today", "what should i do today", "what do i do today", "todays plan", "today's plan", "plan for today",
  "briefing", "brief me", "daily briefing", "summary", "what's pending", "whats pending", "read my day",
  "aaj kya karna hai", "kya karna hai", "aaj ka kaam", "aaj kya kaam hai", "aaj ka plan",
  "आज क्या करना है", "क्या करना है", "आज का काम", "आज की जानकारी",
  "இன்னைக்கு என்ன செய்ய*", "என்ன செய்யணும்", "இன்றைய வேலை",
  "ఈరోజు ఏమి చేయాలి", "ఏం చేయాలి", "ఏమి చేయాలి", "ఈరోజు పని",
];

const WHO_TO_VISIT = [
  "who do i need to visit", "who do i visit", "who should i visit", "who to visit", "whom to visit", "who is due",
  "visits today", "today's visits", "todays visits", "visit list",
  "kiske ghar jana hai", "kiske ghar", "kisko dekhna hai", "kis se milna hai", "kisse milna hai", "kaun kaun",
  "किसके घर", "किसके घर जाना है", "किससे मिलना है", "कौन कौन", "किसको देखना है",
  "யாரை பார்க்க*", "யார் வீட்டுக்கு*", "யாரை சந்திக்க*",
  "ఎవరిని చూడాలి", "ఎవరి ఇంటికి*", "ఎవరిని కలవాలి",
];

const RESUME_WORDS = [
  "resume", "continue", "carry on", "where was i", "unfinished", "unfinished record", "finish my record",
  "jari rakho", "jaari rakho", "aage badho", "wahi se", "adhoora", "adhura",
  "जारी रखो", "आगे बढ़ो", "वहीं से", "अधूरा", "अधूरा काम",
  "தொடர்*", "தொடரு*", "பாதியில்*", "కొనసాగించు*", "కొనసాగు*", "అసంపూర్తి*",
];

const LANG_NAMES: Record<Lang, string[]> = {
  en: ["english", "angrezi", "angreji", "अंग्रेज़ी", "अंग्रेजी", "इंग्लिश", "ஆங்கில*", "இங்கிலீஷ்*", "ఇంగ్లీష్*", "ఆంగ్ల*"],
  hi: ["hindi", "हिंदी", "हिन्दी", "இந்தி*", "హిందీ*"],
  ta: ["tamil", "तमिल", "தமிழ்*", "తమిళ*"],
  te: ["telugu", "तेलुगु", "तेलगु", "தெலுங்கு*", "తెలుగు*"],
};

const LANG_CUES = [
  "language", "speak in", "talk in", "switch to", "change to", "change language", "bhasha", "mein bolo", "me bolo", "mein baat",
  "भाषा", "में बोलो", "में बात", "मे बोलो", "மொழி*", "பேசு*", "భాష*", "మాట్లాడు*",
];

const QUIET_ON = [
  "quiet mode", "silent mode", "be quiet", "mute", "stop speaking", "don't speak", "dont speak", "no sound", "sound off",
  "chup", "chup raho", "awaaz band", "awaz band", "bolna band",
  "आवाज़ बंद", "आवाज बंद", "चुप", "चुप रहो", "बोलना बंद",
  "சத்தம் வேண்டாம்", "அமைதி*", "பேசாதே", "నిశ్శబ్ద*", "మాట్లాడకు", "శబ్దం ఆపు",
];

const QUIET_OFF = [
  "sound on", "unmute", "speak aloud", "talk to me", "read aloud", "turn on sound",
  "awaaz chalu", "awaz chalu", "awaaz on", "bol ke batao",
  "आवाज़ चालू", "आवाज चालू", "बोलकर बताओ",
  "சத்தம் போடு", "சத்தமாக*", "శబ్దం ఆన్", "గట్టిగా చదువు",
];

const HELP_WORDS = [
  "help", "what can you do", "what can i say", "how does this work", "madad", "madad karo", "kya kar sakti ho", "kya bol sakti",
  "मदद", "सहायता", "क्या कर सकती", "क्या बोल सकती",
  "உதவி*", "என்ன செய்ய முடியும்", "సహాయం*", "ఏమి చేయగలవు",
];

const OPEN_CUES = [
  "open", "show", "show me", "details", "profile", "see", "find", "search",
  "kholo", "dikhao", "batao", "jaankari", "dhundo",
  "खोलो", "दिखाओ", "बताओ", "जानकारी", "ढूंढो", "का पेज",
  "திற*", "காட்டு*", "விவரம்*", "தேடு*", "తెరువు*", "చూపించు*", "వివరాలు", "వెతుకు*",
];

/** "Profile" / "meri jankari": the worker's own page (settings live there too). */
const PROFILE_WORDS = [
  "profile", "my profile", "my details", "my account", "account", "about me",
  "meri jankari", "meri jaankari", "mera profile", "profile kholo", "प्रोफ़ाइल", "प्रोफाइल", "मेरी जानकारी", "मेरा प्रोफ़ाइल",
  "சுயவிவர*", "என் விவர*", "ప్రొఫైల్*", "నా వివరాలు",
];

/** "What is on this screen?" / "yahan kya hai" / "read this". */
const DESCRIBE_WORDS = [
  "what is here", "what's here", "whats here", "what is on this screen", "what is on the screen", "read this", "read the screen", "where am i",
  "yahan kya hai", "yaha kya hai", "is page par kya hai", "padh ke sunao", "padhkar sunao", "main kahan hoon",
  "यहाँ क्या है", "यहां क्या है", "इस पेज पर क्या है", "पढ़कर सुनाओ", "पढ़ के सुनाओ", "मैं कहाँ हूँ",
  "இங்கே என்ன இருக்கு*", "இதைப் படி*", "நான் எங்கே*", "ఇక్కడ ఏముంది*", "ఇది చదువు*", "నేను ఎక్కడ*",
];

const NOISY_OFF = [
  "noisy mode off", "turn off noisy mode", "quiet place", "shor nahi", "शोर वाला मोड बंद", "शोर मोड बंद",
  "சத்தமான இடம் முறை நிறுத்து*", "శబ్దం ఉన్న చోటు మోడ్ ఆపు*",
];
const NOISY_ON = [
  "noisy mode", "noisy place", "noisy mode on", "lots of noise", "shor wali jagah", "bahut shor hai", "shor mode",
  "शोर वाली जगह", "बहुत शोर है", "शोर मोड", "சத்தமான இடம்*", "ரொம்ப சத்தம்*", "శబ్దం ఉన్న చోటు*", "చాలా శబ్దం*",
];

/** "That's all" / "bas" / "so jao": Sakhi stops listening until called again. */
const CLOSE_WORDS = [
  "close", "close sakhi", "stop listening", "go to sleep", "sleep", "that's all", "thats all", "that is all", "nothing else", "goodbye", "bye",
  "bye bye", "ok bye", "good bye", "good night", "see you", "see you later", "talk later", "that's it", "thats it", "that is it",
  "i'm done", "im done", "i am done", "done for now", "all done", "you can sleep", "you can go", "you can rest", "rest now", "take rest",
  "go rest", "sleep now", "be quiet", "shut down", "stop now", "no more", "enough", "that's enough", "thank you", "thanks",
  "thank you so much", "thanks a lot", "dhanyavaad", "shukriya", "theek hai bas", "chalo bas", "aaram karo", "alvida",
  "धन्यवाद", "शुक्रिया", "आराम करो", "अलविदा", "चलो बस", "நன்றி", "சரி போதும்", "ஓய்வு எடு*", "ధన్యవాదాలు", "సరే చాలు", "విశ్రాంతి తీసుకో*",
  "bas", "bas karo", "bas itna", "bas ho gaya", "so jao", "ruk jao", "band karo", "abhi nahi", "baad mein",
  "बस", "बस करो", "बस इतना", "सो जाओ", "रुक जाओ", "बंद करो", "अभी नहीं", "बाद में",
  "போதும்", "தூங்கு*", "நிறுத்து", "அப்புறம்", "చాలు", "నిద్రపో*", "ఆపు", "తర్వాత చూద్దాం",
];

const BACK_WORDS = [
  "back", "go back", "previous page", "wapas", "vapas", "wapas jao", "peeche", "peeche jao",
  "वापस", "वापस जाओ", "पीछे", "पीछे जाओ", "பின்னால்*", "திரும்பி போ*", "முன் பக்கம்", "వెనక్కి*", "వెనుకకు*",
];

const VOICE_MODE_OFF = [
  "voice mode off", "turn off voice mode", "stop voice mode", "screen mode", "touch mode", "tap mode",
  "voice mode band", "awaaz se chalana band", "स्क्रीन मोड", "वॉइस मोड बंद", "बोलकर चलाना बंद",
  "குரல் முறை நிறுத்து*", "திரை முறை*", "వాయిస్ మోడ్ ఆపు*", "స్క్రీన్ మోడ్*",
];
const VOICE_MODE_ON = [
  "voice mode", "voice mode on", "turn on voice mode", "hands free", "handsfree", "bolkar chalao", "bol kar chalao", "awaaz se chalao",
  "वॉइस मोड", "बोलकर चलाओ", "बोल कर चलाओ", "आवाज़ से चलाओ", "குரல் முறை*", "வாய்ஸ் மோட்*", "వాయిస్ మోడ్*", "మాటతో నడుపు*",
];

/** "first", "doosra", "மூன்றாவது": a position in the list on screen (0-based). */
const ORDINALS: string[][] = [
  ["first", "1st", "number one", "pehla", "pehli", "pahla", "pahli", "पहला", "पहली", "पहले वाला", "முதல்*", "ஒன்றாவது*", "మొదటి*", "ఒకటో*"],
  ["second", "2nd", "number two", "doosra", "dusra", "doosri", "dusri", "दूसरा", "दूसरी", "இரண்டா*", "ரெண்டா*", "రెండో*", "రెండవ*"],
  ["third", "3rd", "number three", "teesra", "tisra", "teesri", "तीसरा", "तीसरी", "மூன்றா*", "மூணா*", "మూడో*", "మూడవ*"],
  ["fourth", "4th", "number four", "chautha", "chauthi", "चौथा", "चौथी", "நான்கா*", "నాలుగో*", "నాలుగవ*"],
  ["fifth", "5th", "number five", "panchva", "panchvi", "पाँचवाँ", "पांचवा", "पाँचवीं", "ஐந்தா*", "ఐదో*", "ఐదవ*"],
];

/** "yes", "start", "next one": take the screen's main next step. */
const GO_AHEAD = [
  "start", "begin", "next", "next one", "go", "let's go", "lets go", "chalo", "shuru karo", "shuru", "agla", "agli", "aage",
  "शुरू करो", "शुरू", "चलो", "अगला", "अगली", "आगे", "தொடங்கு*", "ஆரம்பி*", "அடுத்து*", "போகலாம்", "మొదలుపెట్టు*", "ప్రారంభించు*", "తర్వాత*", "పదండి",
];

/** Position said in the utterance ("doosra wala" -> 1), or -1. */
export function spokenOrdinal(transcript: string): number {
  const toks = tokenize(transcript ?? "");
  for (let i = 0; i < ORDINALS.length; i++) if (findPhrases(toks, ORDINALS[i]).length) return i;
  return -1;
}

/** True for a short "start" / "next" / "chalo" (the screen's main action). */
export function saysGoAhead(transcript: string): boolean {
  const toks = tokenize(transcript ?? "");
  return wordCount(toks) <= 4 && findPhrases(toks, GO_AHEAD).length > 0;
}

/** Destructive verbs: voice never deletes or erases anything, so these are refused. */
const DESTRUCTIVE = [
  "delete", "remove", "erase", "wipe", "clear all", "reset", "mita", "mitao", "hatao", "delete karo",
  "मिटाओ", "मिटा", "हटाओ", "डिलीट", "நீக்கு*", "அழி*", "తొలగించు*", "చెరిపి*",
];

/** Words that say "go and record a visit" rather than "show me". */
const VISIT_CUES = [
  "home visit", "house visit", "visit", "start visit", "visit start", "ke ghar", "ki ghar", "ghar gayi", "ghar gaya", "ghar jaana",
  "घर", "के घर", "विज़िट", "विजिट", "வீட்டுக்கு", "வீடு*", "விசிட்*", "ఇంటికి", "ఇల్లు", "విజిట్*",
];

/** Glue words ignored when looking for a spoken name. */
const NAME_NOISE = [
  "please", "the", "of", "for", "to", "me", "my", "a", "and", "now", "ok", "okay", "sakhi", "ji", "ka", "ki", "ke", "ko", "se", "page",
  "record", "record karo", "karo", "kar", "shuru", "start", "begin", "do", "let's", "lets", "please",
  "का", "की", "के", "को", "से", "करो", "शुरू", "पेज", "जी", "सखी",
  "ஐ", "பக்கம்", "தொடங்கு*", "ని", "పేజీ", "మొదలు*",
];

// ---------------------------------------------------------------------------
// Parser
// ---------------------------------------------------------------------------

function covered(hits: PhraseHit[], into: Set<number>) {
  for (const h of hits) for (let i = h.first; i <= h.last; i++) into.add(i);
}

function wordCount(toks: Token[]) {
  return toks.filter((t) => t.kind !== "punct").length;
}

/** Finds a spoken beneficiary name among the words not used by the command itself. */
function findName(toks: Token[], used: Set<number>, candidates: BeneficiaryCandidate[]): Exclude<MatchResult, { kind: "none" }> | null {
  if (!candidates.length) return null;
  const noise = new Set<number>();
  covered(findPhrases(toks, NAME_NOISE), noise);
  const free: Token[][] = [];
  let run: Token[] = [];
  toks.forEach((t, i) => {
    const usable = t.kind === "word" && !used.has(i) && !noise.has(i);
    if (usable) run.push(t);
    else if (run.length) { free.push(run); run = []; }
  });
  if (run.length) free.push(run);
  for (const size of [3, 2, 1]) {
    let best: Exclude<MatchResult, { kind: "none" }> | null = null;
    let bestScore = 0;
    for (const words of free) {
      for (let i = 0; i + size <= words.length; i++) {
        const text = words.slice(i, i + size).map((t) => t.text).join(" ");
        const result = matchBeneficiary(text, candidates);
        if (result.kind === "none") continue;
        const score = result.kind === "unique" ? result.score : 0.8;
        if (score > bestScore) { best = result; bestScore = score; }
      }
    }
    if (best) return best;
  }
  return null;
}

/**
 * Interprets one utterance as an app command. Pure and deterministic.
 * Precedence: refusal of destructive requests, settings (language, quiet, help),
 * questions (who to visit, briefing), repeat, navigation, opening a person,
 * starting a record.
 */
export function parseCommand(transcript: string, ctx: CommandContext): Command {
  const text = (transcript ?? "").trim();
  const toks = tokenize(text);
  const words = wordCount(toks);
  if (!words) return { kind: "unknown" };
  const has = (list: readonly string[]) => findPhrases(toks, list);
  const used = new Set<number>();

  // Language switch: a language name with a cue ("Tamil mein bolo"), or the name alone.
  for (const lang of Object.keys(LANG_NAMES) as Lang[]) {
    const name = has(LANG_NAMES[lang]);
    if (name.length && (has(LANG_CUES).length || words <= 3)) return { kind: "set_language", lang };
  }

  if (has(DESTRUCTIVE).length) return { kind: "unknown" };
  // Her name: alone it wakes her; with a request ("Sakhi, go to profile",
  // "thank you Sakhi") the request is read without the name.
  const called = findWake(text);
  if (called) {
    const said = [called.before, called.rest].filter(Boolean).join(" ").trim();
    if (!said) return { kind: "wake" };
    if (said !== text.toLowerCase()) return parseCommand(said, ctx);
  }
  if (has(VOICE_MODE_OFF).length) return { kind: "voice_mode", on: false };
  if (has(VOICE_MODE_ON).length && words <= 6) return { kind: "voice_mode", on: true };
  if (words <= 4 && has(BACK_WORDS).length && !has(NAV.home).length) return { kind: "back" };
  if (words <= 4 && has(CLOSE_WORDS).length && !has(QUIET_ON).length) return { kind: "sleep" };
  if (has(NOISY_OFF).length) return { kind: "noisy", on: false };
  if (has(NOISY_ON).length && words <= 6) return { kind: "noisy", on: true };
  if (has(DESCRIBE_WORDS).length && words <= 8) return { kind: "describe" };
  if (has(QUIET_OFF).length) return { kind: "quiet", on: false };
  if (has(QUIET_ON).length) return { kind: "quiet", on: true };
  if (has(HELP_WORDS).length && words <= 6) return { kind: "help" };
  if (has(WHO_TO_VISIT).length) return { kind: "who_to_visit" };
  if (has(BRIEFING_WORDS).length) return { kind: "briefing" };
  if (words <= 5 && has(REPEAT_WORDS).length) return { kind: "repeat" };

  // Everything below may carry record data; let the extractor see it first.
  const extraction = extract(text, { lang: ctx.lang, today: ctx.today });
  const dataFields = (["attendance", "hotMeals", "thrDistributed", "weightKg", "ageMonths", "category"] as const)
    .filter((f) => extraction.fields[f]);
  const carriesData = dataFields.length > 0 || extraction.observations.length > 0;

  if (!carriesData) {
    if (has(RESUME_WORDS).length && words <= 5) return { kind: "resume" };
    if (has(FOLLOWUP_WORDS).length) return { kind: "go", to: "followups" };
    const visitCue = has(VISIT_CUES);
    for (const to of ["records", "beneficiaries", "settings"] as const) {
      if (has(NAV[to]).length) return { kind: "go", to };
    }
    if (has(TASK_WORDS).length && words <= 5) return { kind: "go", to: "tasks" };
    if (!visitCue.length && has(NAV.home).length && words <= 4) return { kind: "go", to: "home" };

    // "Open Priya" / "Priya dikhao" / just "Priya" -> the person's page.
    const open = has(OPEN_CUES);
    covered(open, used);
    covered(visitCue, used);
    const name = findName(toks, used, ctx.candidates);
    if (name && !visitCue.length && (open.length || words <= 3)) return { kind: "open_beneficiary", match: name };
    // "profile kholo" / "go to my profile" (a person's name above wins: "Priya ka profile").
    if (has(PROFILE_WORDS).length) return { kind: "go", to: "settings" };
  }

  if (extraction.intent === "daily_record" || extraction.intent === "home_visit" || extraction.intent === "register_beneficiary") {
    return { kind: "start", draft: extraction.intent, seed: text };
  }
  if (extraction.intent === "resume") return { kind: "resume" };
  if (extraction.intent === "show_tasks") return { kind: "go", to: "tasks" };
  if (extraction.intent === "show_followups") return { kind: "go", to: "followups" };
  if (extraction.intent === "briefing") return { kind: "briefing" };
  // A goodbye inside a longer sentence ("okay thank you so much, that's all for now").
  if (words <= 10 && has(CLOSE_WORDS).length && !has(QUIET_ON).length) return { kind: "sleep" };
  return { kind: "unknown" };
}

/** Example phrases shown and spoken by "help", one per command family. */
export const COMMAND_EXAMPLES: Record<Lang, string[]> = {
  en: ["28 children came today", "Start a home visit for Priya", "Who do I need to visit?", "Show my tasks", "Open Meena", "Add a new person", "Go back", "Voice mode on"],
  hi: ["आज 28 बच्चे आए", "प्रिया के घर का विज़िट", "आज किसके घर जाना है?", "काम दिखाओ", "मीना खोलो", "नया व्यक्ति जोड़ो", "वापस जाओ", "बोलकर चलाओ"],
  ta: ["இன்று 28 குழந்தைகள் வந்தார்கள்", "பிரியா வீட்டுக்கு விசிட்", "யாரை பார்க்கணும்?", "பணிகள்", "மீனா திற", "புதிய பயனாளி பதிவு", "பின்னால் போ", "குரல் முறை"],
  te: ["ఈరోజు 28 మంది పిల్లలు వచ్చారు", "ప్రియ ఇంటికి విజిట్", "ఎవరిని చూడాలి?", "పనులు", "మీనా తెరువు", "కొత్త నమోదు", "వెనక్కి వెళ్ళు", "వాయిస్ మోడ్"],
};
