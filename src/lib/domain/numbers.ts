/**
 * Number-word normalization for English, Hindi, Tamil and Telugu, in native script
 * and romanized, with evidence spans pointing into the ORIGINAL string.
 *
 * Coverage:
 *  - ASCII and native digits (०-९ ௦-௯ ౦-౯), decimals "10.5"
 *  - English 0 to 100 ("twenty eight", "twenty-eight", "a hundred"), "point", "and a half"
 *  - Hindi 0 to 100 (irregular words, Devanagari + romanized + phonetic fallback),
 *    "dashamlav"/"point"/"patti" decimals, sava/saadhe/paune/dedh/dhai fractions
 *  - Tamil/Telugu compositional tens+units (glued sandhi forms or separate words),
 *    Tamil "-அரை" (+½, e.g. பத்தரை) and Telugu "-న్నర" (+½, e.g. పదిన్నర)
 *  - Units kg/kilo/किलो/கிலோ/కిలో/grams (also "10 kilo 500 gram")
 */
import type { Lang } from "./types";
import { phoneticKey, tokenize, type Token } from "./script";

export type WeightUnit = "kg" | "g";

export interface NumberSpan {
  value: number;
  /** Offsets into the original string, end exclusive. */
  start: number;
  end: number;
  text: string;
  source: "digit" | "word";
  isDecimal: boolean;
  unit?: WeightUnit;
  /** Value converted to kilograms when a weight unit was attached. */
  kg?: number;
  /** Index range [first, last] into the token array used for parsing. */
  tokenRange: [number, number];
}

// ---------------------------------------------------------------------------
// Dictionaries
// ---------------------------------------------------------------------------

function nfcKeys<T>(o: Record<string, T>): Record<string, T> {
  const out: Record<string, T> = {};
  for (const [k, v] of Object.entries(o)) out[k.normalize("NFC")] = v;
  return out;
}
const nfcA = (a: string[]) => a.map((x) => x.normalize("NFC"));
function nfc3(rows: [number, string[], string[]][]): [number, string[], string[]][] {
  return rows.map(([v, a, b]) => [v, nfcA(a), nfcA(b)]);
}
function nfc2(rows: [number, string[]][]): [number, string[]][] {
  return rows.map(([v, a]) => [v, nfcA(a)]);
}

const EN_UNITS: Record<string, number> = {
  zero: 0, nil: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9,
  ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16,
  seventeen: 17, eighteen: 18, nineteen: 19,
};
const EN_TENS: Record<string, number> = {
  twenty: 20, thirty: 30, forty: 40, fourty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90,
};

/** Hindi 0 to 100 in Devanagari (with common spelling variants). */
const HI_DEVA: [number, string[]][] = [
  [0, ["शून्य"]], [1, ["एक"]], [2, ["दो"]], [3, ["तीन"]], [4, ["चार"]], [5, ["पाँच", "पांच"]],
  [6, ["छह", "छः", "छे", "छै"]], [7, ["सात"]], [8, ["आठ"]], [9, ["नौ"]], [10, ["दस"]],
  [11, ["ग्यारह"]], [12, ["बारह"]], [13, ["तेरह"]], [14, ["चौदह"]], [15, ["पंद्रह", "पन्द्रह"]],
  [16, ["सोलह"]], [17, ["सत्रह"]], [18, ["अठारह", "अट्ठारह"]], [19, ["उन्नीस"]], [20, ["बीस"]],
  [21, ["इक्कीस"]], [22, ["बाईस"]], [23, ["तेईस"]], [24, ["चौबीस"]], [25, ["पच्चीस"]],
  [26, ["छब्बीस"]], [27, ["सत्ताईस"]], [28, ["अट्ठाईस", "अठ्ठाईस", "अठाईस", "अट्ठाइस"]], [29, ["उनतीस", "उन्तीस"]],
  [30, ["तीस"]], [31, ["इकतीस", "इकत्तीस"]], [32, ["बत्तीस"]], [33, ["तैंतीस", "तेंतीस"]],
  [34, ["चौंतीस", "चौतीस"]], [35, ["पैंतीस"]], [36, ["छत्तीस"]], [37, ["सैंतीस"]],
  [38, ["अड़तीस", "अड़तीस"]], [39, ["उनतालीस", "उन्तालीस"]], [40, ["चालीस"]], [41, ["इकतालीस"]],
  [42, ["बयालीस"]], [43, ["तैंतालीस", "तेंतालीस"]], [44, ["चवालीस", "चौवालीस"]], [45, ["पैंतालीस"]],
  [46, ["छियालीस"]], [47, ["सैंतालीस"]], [48, ["अड़तालीस", "अड़तालीस"]], [49, ["उनचास"]],
  [50, ["पचास"]], [51, ["इक्यावन"]], [52, ["बावन"]], [53, ["तिरपन"]], [54, ["चौवन"]],
  [55, ["पचपन"]], [56, ["छप्पन"]], [57, ["सत्तावन"]], [58, ["अट्ठावन"]], [59, ["उनसठ"]],
  [60, ["साठ"]], [61, ["इकसठ"]], [62, ["बासठ"]], [63, ["तिरसठ"]], [64, ["चौंसठ"]],
  [65, ["पैंसठ"]], [66, ["छियासठ"]], [67, ["सड़सठ", "सड़सठ"]], [68, ["अड़सठ", "अड़सठ"]],
  [69, ["उनहत्तर"]], [70, ["सत्तर"]], [71, ["इकहत्तर"]], [72, ["बहत्तर"]], [73, ["तिहत्तर"]],
  [74, ["चौहत्तर"]], [75, ["पचहत्तर"]], [76, ["छिहत्तर"]], [77, ["सतहत्तर"]], [78, ["अठहत्तर"]],
  [79, ["उन्यासी", "उनासी"]], [80, ["अस्सी"]], [81, ["इक्यासी"]], [82, ["बयासी"]], [83, ["तिरासी"]],
  [84, ["चौरासी"]], [85, ["पचासी"]], [86, ["छियासी"]], [87, ["सत्तासी"]], [88, ["अट्ठासी"]],
  [89, ["नवासी"]], [90, ["नब्बे"]], [91, ["इक्यानबे", "इक्यानवे"]], [92, ["बानबे", "बानवे"]],
  [93, ["तिरानबे", "तिरानवे"]], [94, ["चौरानबे", "चौरानवे"]], [95, ["पंचानबे", "पंचानवे"]],
  [96, ["छियानबे", "छियानवे"]], [97, ["सत्तानबे", "सत्तानवे"]], [98, ["अट्ठानबे", "अट्ठानवे"]],
  [99, ["निन्यानबे", "निन्यानवे"]], [100, ["सौ"]],
];

/** Hindi 0 to 100 romanized (common ASR/WhatsApp spellings). */
const HI_ROMAN: [number, string[]][] = [
  [0, ["shunya", "sunya"]], [1, ["ek", "ekk"]], [2, ["do", "doh"]], [3, ["teen", "tin"]],
  [4, ["char", "chaar"]], [5, ["paanch", "panch", "paach", "pach"]], [6, ["chhe", "che", "chhah", "chah", "chheh", "chhai"]],
  [7, ["saat", "sat"]], [8, ["aath", "ath", "aat"]], [9, ["nau"]], [10, ["das", "dus", "dass"]],
  [11, ["gyarah", "gyara", "gyaarah", "gyaara", "giyarah"]], [12, ["barah", "baarah", "baara"]],
  [13, ["terah"]], [14, ["chaudah", "chauda", "chodah", "choda"]], [15, ["pandrah", "pandra", "pundra", "pandhra"]],
  [16, ["solah", "sola"]], [17, ["satrah", "satra", "sattrah"]], [18, ["atharah", "athara", "attharah", "aththara", "athaara"]],
  [19, ["unnis", "unees", "unnees", "unis"]], [20, ["bees", "bis"]], [21, ["ikkis", "ikkees", "ikis"]],
  [22, ["bais", "baees", "baaees", "baais", "bayees"]], [23, ["teis", "teees", "teyees"]],
  [24, ["chaubis", "chaubees", "chobis", "chaubbis", "choubis"]], [25, ["pachchis", "pachis", "pachees", "pacchis", "pachhis"]],
  [26, ["chhabbis", "chabbis", "chhabbees", "chabbees", "chabis", "chhabis"]],
  [27, ["sattais", "sattaees", "satais", "sataees", "sattayis"]],
  [28, ["atthais", "athais", "atthaees", "athaees", "athayis", "atthayis", "athhais", "attais", "athaais"]],
  [29, ["untis", "unatis", "untees", "unattis"]], [30, ["tees", "tis"]], [31, ["iktis", "ikatis", "iktees", "ikattis"]],
  [32, ["battis", "batees", "battees", "batis"]], [33, ["taintis", "tetis", "tentees", "taintees", "tentis"]],
  [34, ["chauntis", "chautis", "chontees", "chautees", "chontis"]], [35, ["paintis", "paitis", "pentees", "paintees", "pentis"]],
  [36, ["chhattis", "chattis", "chattees", "chhattees"]], [37, ["saintis", "saitis", "sentees", "saintees", "sentis"]],
  [38, ["adtis", "artis", "adatis", "adtees", "artees", "arthis"]], [39, ["untalis", "unchalis", "untalees", "unchalees"]],
  [40, ["chalis", "chaalees", "chalees", "chaalis"]], [41, ["iktalis", "iktalees", "ikatalis"]],
  [42, ["bayalis", "byalis", "bayalees", "biyalis"]], [43, ["taintalis", "tetalis", "taintalees", "tentalis"]],
  [44, ["chawalis", "chauvalis", "chavalis", "chauwalis", "chaualis"]], [45, ["paintalis", "pentalis", "paintalees", "pantalis"]],
  [46, ["chhiyalis", "chiyalis", "chhiyalees", "chiyalees"]], [47, ["saintalis", "sentalis", "saintalees"]],
  [48, ["adtalis", "artalis", "adtalees", "artalees", "adatalis"]], [49, ["unchas", "unchaas"]],
  [50, ["pachas", "pachaas"]], [51, ["ikyavan", "ikyawan", "ikkyavan"]], [52, ["bavan", "bawan", "baavan"]],
  [53, ["tirpan", "tirepan"]], [54, ["chauvan", "chauwan", "chowan"]], [55, ["pachpan"]],
  [56, ["chhappan", "chappan"]], [57, ["sattavan", "sattawan"]], [58, ["atthavan", "athawan", "athavan", "atthawan"]],
  [59, ["unsath", "unsat"]], [60, ["saath", "sath"]], [61, ["iksath"]], [62, ["basath", "baasath"]],
  [63, ["tirsath", "tiresath"]], [64, ["chaunsath", "chausath", "chausat"]], [65, ["painsath", "pensath", "paisath"]],
  [66, ["chhiyasath", "chiyasath"]], [67, ["sadsath", "sarsath", "sadsat"]], [68, ["adsath", "arsath"]],
  [69, ["unhattar"]], [70, ["sattar"]], [71, ["ikhattar", "ikahattar"]], [72, ["bahattar"]],
  [73, ["tihattar"]], [74, ["chauhattar"]], [75, ["pachhattar", "pachattar"]], [76, ["chhihattar", "chihattar"]],
  [77, ["sathattar", "satahattar", "satattar"]], [78, ["athhattar", "athattar", "athahattar"]],
  [79, ["unyasi", "unasi", "unnasi"]], [80, ["assi"]], [81, ["ikyasi", "ikkyasi"]], [82, ["bayasi", "biyasi"]],
  [83, ["tirasi"]], [84, ["chaurasi"]], [85, ["pachasi"]], [86, ["chhiyasi", "chiyasi"]], [87, ["sattasi"]],
  [88, ["atthasi", "athasi"]], [89, ["navasi", "nawasi"]], [90, ["nabbe", "nabe"]], [91, ["ikyanbe", "ikyanave"]],
  [92, ["banbe", "baanbe", "baanave"]], [93, ["tiranbe", "tiranave"]], [94, ["chauranbe", "chauranave"]],
  [95, ["pachanbe", "panchanbe", "pachanave"]], [96, ["chhiyanbe", "chiyanbe", "chhiyanave"]],
  [97, ["sattanbe", "sattanave"]], [98, ["atthanbe", "athanbe", "atthanave"]], [99, ["ninyanbe", "ninyanave", "ninnyanbe"]],
  [100, ["sau"]],
];

/** Romanized Hindi words that are also common English words: ignored when lang === "en". */
const HI_EN_CLASH = new Set(["do", "doh", "tin", "teen", "sat", "char", "bis", "tis", "sau", "das", "che", "sola", "ath", "pach"]);

const TA_UNITS: Record<string, number> = nfcKeys({
  "பூஜ்ஜியம்": 0, "சைபர்": 0,
  "ஒன்று": 1, "ஒன்னு": 1, "ஒண்ணு": 1, "ஒரு": 1,
  "இரண்டு": 2, "ரெண்டு": 2, "இரெண்டு": 2,
  "மூன்று": 3, "மூணு": 3, "மூனு": 3,
  "நான்கு": 4, "நாலு": 4, "நாங்கு": 4,
  "ஐந்து": 5, "அஞ்சு": 5, "அஞ்சி": 5,
  "ஆறு": 6, "ஏழு": 7, "எட்டு": 8,
  "ஒன்பது": 9, "ஒம்பது": 9,
  "பத்து": 10,
  "பதினொன்று": 11, "பதினொன்னு": 11, "பதினொண்ணு": 11,
  "பன்னிரண்டு": 12, "பன்னெண்டு": 12, "பன்னிரெண்டு": 12,
  "பதிமூன்று": 13, "பதிமூணு": 13, "பதின்மூன்று": 13,
  "பதினான்கு": 14, "பதினாலு": 14,
  "பதினைந்து": 15, "பதினஞ்சு": 15,
  "பதினாறு": 16, "பதினேழு": 17, "பதினெட்டு": 18,
  "பத்தொன்பது": 19, "பத்தொம்பது": 19,
  "நூறு": 100,
});
/** Tamil tens: standalone forms and combining stems (stem + த்/த்து + unit). */
const TA_TENS: [number, string[], string[]][] = nfc3([
  [20, ["இருபது"], ["இருபத்"]],
  [30, ["முப்பது"], ["முப்பத்"]],
  [40, ["நாற்பது", "நாப்பது"], ["நாற்பத்", "நாப்பத்"]],
  [50, ["ஐம்பது", "அம்பது"], ["ஐம்பத்", "அம்பத்"]],
  [60, ["அறுபது", "அறுவது"], ["அறுபத்", "அறுவத்"]],
  [70, ["எழுபது", "எழுவது"], ["எழுபத்", "எழுவத்"]],
  [80, ["எண்பது"], ["எண்பத்"]],
  [90, ["தொண்ணூறு"], ["தொண்ணூற்"]],
] as [number, string[], string[]][]);
/** Maps a Tamil vowel sign to its independent vowel (for sandhi: இருபத் + தெட்டு = இருபது + எட்டு). */
const TA_SIGN_TO_VOWEL: Record<string, string> = {
  "ா": "ஆ", "ி": "இ", "ீ": "ஈ", "ு": "உ", "ூ": "ஊ", "ெ": "எ", "ே": "ஏ", "ை": "ஐ", "ொ": "ஒ", "ோ": "ஓ",
};

const TE_UNITS: Record<string, number> = nfcKeys({
  "సున్నా": 0,
  "ఒకటి": 1, "ఒక": 1, "ఒక్క": 1,
  "రెండు": 2, "మూడు": 3, "నాలుగు": 4, "ఐదు": 5, "అయిదు": 5, "ఆరు": 6, "ఏడు": 7,
  "ఎనిమిది": 8, "తొమ్మిది": 9, "పది": 10,
  "పదకొండు": 11, "పన్నెండు": 12, "పదమూడు": 13, "పద్నాలుగు": 14, "పదునాలుగు": 14,
  "పదిహేను": 15, "పదహేను": 15, "పదహారు": 16, "పదిహారు": 16, "పదిహేడు": 17, "పదహేడు": 17,
  "పద్దెనిమిది": 18, "పందొమ్మిది": 19, "పంతొమ్మిది": 19,
  "వంద": 100, "నూరు": 100,
});
const TE_TENS: [number, string[]][] = nfc2([
  [20, ["ఇరవై", "ఇరువై"]], [30, ["ముప్పై", "ముప్ఫై", "ముప్పయి"]], [40, ["నలభై", "నలబై"]],
  [50, ["యాభై", "యాబై", "ఏభై"]], [60, ["అరవై", "అరువై"]], [70, ["డెబ్బై", "డెబ్భై"]],
  [80, ["ఎనభై", "ఎనబై"]], [90, ["తొంభై", "తొంబై"]],
] as [number, string[]][]);

/** Romanized Tamil/Telugu units and tens (matched via phonetic key). */
const DRAV_ROMAN_UNITS: [number, string[]][] = [
  [1, ["onnu", "ondru", "okati"]], [2, ["rendu", "irandu"]], [3, ["moonu", "moondru", "moodu"]],
  [4, ["naalu", "naangu", "nalugu", "naalugu"]], [5, ["anju", "ainthu", "aidu", "ayidu"]],
  [6, ["aaru"]], [7, ["ezhu", "elu", "edu", "yedu"]], [8, ["ettu", "enimidi", "yenimidi"]],
  [9, ["onbathu", "ombodhu", "ombathu", "tommidi", "thommidi"]], [10, ["pathu", "padi", "paththu"]],
  [100, ["nooru", "vanda", "vandha"]],
];
const DRAV_ROMAN_TENS: [number, string[]][] = [
  [20, ["irupathu", "irubathu", "iruvathu", "iravai", "iruvai"]],
  [30, ["muppathu", "muppai", "muppayi"]],
  [40, ["naarpathu", "naapathu", "nalabhai", "nalabai"]],
  [50, ["aimbathu", "ambathu", "yabhai", "yabai"]],
  [60, ["arubathu", "aruvathu", "aravai"]],
  [70, ["ezhubathu", "ezhuvathu", "debbai"]],
  [80, ["enbathu", "enabhai", "enabai"]],
  [90, ["thonnooru", "tombhai", "thombai"]],
];

// Build lookup maps
const EXACT = new Map<string, number>();
const KEY_MAP = new Map<string, number>();
const KEY_CLASH = new Set<string>();
function addKey(k: string, v: number) {
  if (!k || k.length < 2) return;
  if (KEY_CLASH.has(k)) return;
  const prev = KEY_MAP.get(k);
  if (prev !== undefined && prev !== v) {
    KEY_MAP.delete(k);
    KEY_CLASH.add(k);
    return;
  }
  KEY_MAP.set(k, v);
}
for (const [v, words] of HI_DEVA) for (const w of words) {
  EXACT.set(w.normalize("NFC"), v);
  addKey(phoneticKey(w), v);
}
for (const [v, words] of HI_ROMAN) for (const w of words) {
  EXACT.set(w, v);
  addKey(phoneticKey(w), v);
}
for (const [w, v] of Object.entries(TA_UNITS)) EXACT.set(w.normalize("NFC"), v);
for (const [w, v] of Object.entries(TE_UNITS)) EXACT.set(w.normalize("NFC"), v);
for (const [v, forms] of TA_TENS) for (const f of forms[0] ? forms : []) EXACT.set(f.normalize("NFC"), v);
for (const [v, forms] of TE_TENS) for (const f of forms) EXACT.set(f.normalize("NFC"), v);

const DRAV_ROMAN_TENS_KEYS: [number, string][] = DRAV_ROMAN_TENS.flatMap(([v, ws]) =>
  ws.map((w) => [v, phoneticKey(w).replace(/[ui]$/, "")] as [number, string]),
);
const DRAV_ROMAN_UNIT_KEYS = new Map<string, number>();
for (const [v, ws] of DRAV_ROMAN_UNITS) for (const w of ws) DRAV_ROMAN_UNIT_KEYS.set(phoneticKey(w), v);

const TENS_VALUES = new Set([20, 30, 40, 50, 60, 70, 80, 90]);

// Fractions / decimal markers
const POINT_WORDS = new Set<string>([
  "point", "dashamlav", "dashamlab", "dasamlav", "दशमलव", "पॉइंट", "प्वाइंट", "पॉइन्ट", "patti", "पत्ती",
  "புள்ளி", "பாயிண்ட்", "pulli", "పాయింట్", "బిందువు", "dot",
].map((w) => w.normalize("NFC")));
const HALF_PREFIX: Record<string, number> = nfcKeys({
  // value added to the following number
  saadhe: 0.5, saade: 0.5, sade: 0.5, sadhe: 0.5, "साढ़े": 0.5, "साढे": 0.5,
  sava: 0.25, savaa: 0.25, sawa: 0.25, "सवा": 0.25,
  paune: -0.25, pone: -0.25, "पौने": -0.25,
});
const STANDALONE_FRACTIONS: Record<string, number> = nfcKeys({
  dedh: 1.5, dedhh: 1.5, derh: 1.5, "डेढ़": 1.5, "डेढ": 1.5,
  dhai: 2.5, dhaai: 2.5, adhai: 2.5, "ढाई": 2.5, "अढ़ाई": 2.5,
  aadha: 0.5, adha: 0.5, "आधा": 0.5, half: 0.5, "அரை": 0.5, "అర": 0.5,
});

const UNIT_WORDS: Record<string, WeightUnit> = nfcKeys({
  kg: "kg", kgs: "kg", kilo: "kg", kilos: "kg", kilogram: "kg", kilograms: "kg", kilogramme: "kg", keji: "kg",
  "किलो": "kg", "किलोग्राम": "kg", "केजी": "kg", "किग्रा": "kg",
  "கிலோ": "kg", "கிலோகிராம்": "kg", "கேஜி": "kg",
  "కిలో": "kg", "కిలోలు": "kg", "కిలోగ్రాములు": "kg", "కేజీ": "kg", "కేజీలు": "kg",
  g: "g", gm: "g", gms: "g", gram: "g", grams: "g", gramme: "g", "ग्राम": "g", "கிராம்": "g", "గ్రాములు": "g", "గ్రాము": "g",
});

/** Look up a weight unit for a token (prefix-tolerant for native suffixes like கிலோவா). */
export function unitOf(norm: string): WeightUnit | undefined {
  if (UNIT_WORDS[norm]) return UNIT_WORDS[norm];
  for (const [w, u] of Object.entries(UNIT_WORDS)) {
    if (w.length >= 3 && !/^[a-z]/.test(w) && norm.startsWith(w)) return u;
  }
  return undefined;
}

// ---------------------------------------------------------------------------
// Single-word parsing
// ---------------------------------------------------------------------------

function parseTamilCompound(w: string): number | undefined {
  if (TA_UNITS[w] !== undefined) return TA_UNITS[w];
  for (const [v, forms, stems] of TA_TENS) {
    if (forms.includes(w)) return v;
    for (const stem of stems) {
      if (!w.startsWith(stem) || w.length === stem.length) continue;
      let rest = w.slice(stem.length);
      // இருபத்து மூன்று glued: "துமூன்று"/"திமூன்று"
      for (const link of ["து", "தி", "த்"]) {
        if (rest.startsWith(link) && TA_UNITS[rest.slice(link.length)] !== undefined) {
          const u = TA_UNITS[rest.slice(link.length)];
          if (u < 10) return v + u;
        }
      }
      // sandhi: த plus a vowel sign becomes the independent vowel
      if (rest.startsWith("த") && rest.length > 1 && TA_SIGN_TO_VOWEL[rest[1]]) {
        rest = TA_SIGN_TO_VOWEL[rest[1]] + rest.slice(2);
        const u = TA_UNITS[rest];
        if (u !== undefined && u < 10) return v + u;
        // இருபத்திரண்டு splits into இ + ரண்டு, which gives இரண்டு
      }
    }
  }
  return undefined;
}

function parseTeluguCompound(w: string): number | undefined {
  if (TE_UNITS[w] !== undefined) return TE_UNITS[w];
  for (const [v, forms] of TE_TENS) {
    if (forms.includes(w)) return v;
    for (const f of forms) {
      if (w.startsWith(f) && w.length > f.length) {
        const u = TE_UNITS[w.slice(f.length)];
        if (u !== undefined && u < 10) return v + u;
      }
    }
  }
  return undefined;
}

function parseDravRoman(w: string): number | undefined {
  const k = phoneticKey(w);
  if (DRAV_ROMAN_UNIT_KEYS.has(k)) return DRAV_ROMAN_UNIT_KEYS.get(k);
  for (const [v, stem] of DRAV_ROMAN_TENS_KEYS) {
    if (k === stem || k === stem + "u" || k === stem + "i") return v;
    if (k.startsWith(stem) && k.length > stem.length) {
      let rest = k.slice(stem.length);
      rest = rest.replace(/^(tu|ti|t|u|i)(?=[aeiou])/, "");
      const u = DRAV_ROMAN_UNIT_KEYS.get(rest) ?? DRAV_ROMAN_UNIT_KEYS.get(phoneticKey(rest));
      if (u !== undefined && u < 10) return v + u;
    }
  }
  return undefined;
}

/**
 * Parse ONE word (already normalized) into an integer value, or undefined.
 * Handles Hindi irregulars (exact + phonetic), Tamil/Telugu compounds, English units/tens.
 */
export function parseNumberWord(word: string, lang?: Lang): number | undefined {
  const w = word.normalize("NFC").toLowerCase();
  if (!w) return undefined;
  if (/^\d+(\.\d+)?$/.test(w)) return Number(w);
  if (EN_UNITS[w] !== undefined) return EN_UNITS[w];
  if (EN_TENS[w] !== undefined) return EN_TENS[w];
  if (w === "hundred") return 100;
  if (lang === "en" && HI_EN_CLASH.has(w)) return undefined;
  if (EXACT.has(w)) return EXACT.get(w);
  const ta = parseTamilCompound(w);
  if (ta !== undefined) return ta;
  const te = parseTeluguCompound(w);
  if (te !== undefined) return te;
  if (/^[a-z]+$/.test(w)) {
    if (lang === "ta" || lang === "te") {
      const dr = parseDravRoman(w);
      if (dr !== undefined) return dr;
    }
    // phonetic fallback for misspelled romanized Hindi (only unique keys, len ≥ 4)
    const k = phoneticKey(w);
    if (k.length >= 4 && KEY_MAP.has(k) && !(lang === "en" && HI_EN_CLASH.has(k))) return KEY_MAP.get(k);
  } else if (/^[\u0900-\u097f]+$/.test(w)) {
    const k = phoneticKey(w);
    if (k.length >= 3 && KEY_MAP.has(k)) return KEY_MAP.get(k);
  }
  return undefined;
}

/** Tamil "பத்தரை" (10½) / Telugu "పదిన్నర" (10½) glued half forms. */
function parseGluedHalf(w: string): number | undefined {
  // Telugu: X + న్నర  (పది + న్నర, రెండు + న్నర gives రెండున్నర)
  if (w.endsWith("న్నర") && w.length > 4) {
    const base = w.slice(0, -4);
    const v = parseTeluguCompound(base) ?? parseTeluguCompound(base.replace(/ు$/, "ు")) ?? parseTeluguCompound(base + "ి");
    if (v !== undefined) return v + 0.5;
  }
  // Tamil: Xஅரை as "…ரை": பத்தரை = பத்த + ரை, which gives பத்து
  if (w.endsWith("ரை") && w.length > 2) {
    const stem = w.slice(0, -2);
    for (const cand of [stem.replace(/[ா-ௌ]?$/, "") + "ு", stem + "ு", stem.slice(0, -1) + "ு", stem]) {
      const v = TA_UNITS[cand] ?? parseTamilCompound(cand);
      if (v !== undefined) return v + 0.5;
    }
  }
  return undefined;
}

// ---------------------------------------------------------------------------
// Phrase scanning over tokens
// ---------------------------------------------------------------------------

interface Parsed {
  value: number;
  next: number; // index after last consumed token
  isDecimal: boolean;
  source: "digit" | "word";
}

function isHyphen(t: Token | undefined) {
  return !!t && t.kind === "punct" && (t.text === "-" || t.text === "–");
}

/** Parse an integer phrase starting at token i (no decimals). */
function parseInt_(toks: Token[], i: number, lang?: Lang): Parsed | undefined {
  const t = toks[i];
  if (!t) return undefined;
  if (t.kind === "num") {
    const v = Number(t.norm);
    if (!Number.isFinite(v)) return undefined;
    return { value: v, next: i + 1, isDecimal: t.norm.includes("."), source: "digit" };
  }
  if (t.kind !== "word") return undefined;
  const w = t.norm;
  // "a hundred" / "one hundred"
  if ((w === "a" || w === "one") && toks[i + 1]?.norm === "hundred") return { value: 100, next: i + 2, isDecimal: false, source: "word" };
  const v = parseNumberWord(w, lang);
  if (v === undefined) return undefined;
  let next = i + 1;
  let value = v;
  // tens + unit: "twenty eight", "twenty-eight", "इरवై ఎనిమిది", "இருபது எட்டு", "irupathu ettu"
  if (TENS_VALUES.has(v)) {
    let j = next;
    if (isHyphen(toks[j])) j++;
    const u = toks[j];
    if (u && u.kind === "word") {
      const uv = parseNumberWord(u.norm, lang);
      if (uv !== undefined && uv >= 1 && uv <= 9) {
        value = v + uv;
        next = j + 1;
      }
    }
  }
  // "<n> hundred"
  if (value >= 1 && value <= 9 && toks[next]?.norm === "hundred") {
    value = value * 100;
    next++;
  }
  return { value, next, isDecimal: false, source: "word" };
}

/** Parse a digit sequence spoken one-by-one after "point": "point five", "point two five". */
function parseFractionDigits(toks: Token[], i: number, lang?: Lang): { frac: number; next: number } | undefined {
  const t = toks[i];
  if (!t) return undefined;
  if (t.kind === "num" && /^\d+$/.test(t.norm)) return { frac: Number("0." + t.norm), next: i + 1 };
  let digits = "";
  let j = i;
  while (j < toks.length && toks[j].kind === "word") {
    const v = parseNumberWord(toks[j].norm, lang);
    if (v === undefined || v > 9) break;
    digits += String(v);
    j++;
    if (digits.length >= 3) break;
  }
  if (!digits) return undefined;
  return { frac: Number("0." + digits), next: j };
}

function parseAt(toks: Token[], i: number, lang?: Lang): Parsed | undefined {
  const t = toks[i];
  if (!t) return undefined;
  const w = t.norm;
  // Hindi fraction prefix: saadhe das (10.5), sava das (10.25), paune das (9.75)
  if (t.kind === "word" && HALF_PREFIX[w] !== undefined) {
    const inner = parseInt_(toks, i + 1, lang);
    if (inner && inner.value >= 1) {
      return { value: inner.value + HALF_PREFIX[w], next: inner.next, isDecimal: true, source: "word" };
    }
    return undefined;
  }
  if (t.kind === "word" && STANDALONE_FRACTIONS[w] !== undefined) {
    // "half" alone is not a number we want unless followed by a unit (handled by caller)
    if (w === "half" || w === "அரை" || w === "అర") return undefined;
    return { value: STANDALONE_FRACTIONS[w], next: i + 1, isDecimal: true, source: "word" };
  }
  if (t.kind === "word") {
    const gh = parseGluedHalf(w);
    if (gh !== undefined) return { value: gh, next: i + 1, isDecimal: true, source: "word" };
  }
  const base = parseInt_(toks, i, lang);
  if (!base) return undefined;
  const { value, next, isDecimal } = base;
  // decimal: "<n> point <digits>"
  const p = toks[next];
  if (p && p.kind === "word" && POINT_WORDS.has(p.norm)) {
    const fr = parseFractionDigits(toks, next + 1, lang);
    if (fr) return { value: Number((value + fr.frac).toFixed(3)), next: fr.next, isDecimal: true, source: base.source };
  }
  // "<n> and a half" / "<n> aur aadha" / "<n> அரை" / "<n> అర"
  const a = toks[next];
  if (a && ["and", "aur", "और"].includes(a.norm) && toks[next + 1]?.norm === "a" && toks[next + 2]?.norm === "half") {
    return { value: value + 0.5, next: next + 3, isDecimal: true, source: base.source };
  }
  if (a && ["and", "aur", "और"].includes(a.norm) && ["half", "aadha", "adha", "आधा"].includes(toks[next + 1]?.norm ?? "")) {
    return { value: value + 0.5, next: next + 2, isDecimal: true, source: base.source };
  }
  if (a && (a.norm === "அரை" || a.norm === "అర")) {
    return { value: value + 0.5, next: next + 1, isDecimal: true, source: base.source };
  }
  return { value, next, isDecimal, source: base.source };
}

export interface ParseNumbersOptions {
  lang?: Lang;
  /** Token indexes to skip (already consumed by e.g. date parsing). */
  skip?: Set<number>;
}

/** Find all numbers (with optional weight units) in a token list. */
export function parseNumbersInTokens(toks: Token[], opts: ParseNumbersOptions = {}): NumberSpan[] {
  const out: NumberSpan[] = [];
  let i = 0;
  while (i < toks.length) {
    if (opts.skip?.has(i)) {
      i++;
      continue;
    }
    const p = parseAt(toks, i, opts.lang);
    if (!p) {
      i++;
      continue;
    }
    let last = p.next - 1;
    let value = p.value;
    let unit: WeightUnit | undefined;
    let kg: number | undefined;
    const u = toks[p.next];
    if (u && u.kind === "word" && unitOf(u.norm)) {
      unit = unitOf(u.norm);
      last = p.next;
      kg = unit === "g" ? value / 1000 : value;
      // "10 kilo 500 gram"
      if (unit === "kg") {
        const g = parseInt_(toks, last + 1, opts.lang);
        if (g && toks[g.next] && unitOf(toks[g.next].norm) === "g" && g.value < 1000) {
          kg = Number((value + g.value / 1000).toFixed(3));
          value = kg;
          last = g.next;
        }
      }
    }
    const start = toks[i].start;
    const end = toks[last].end;
    out.push({
      value,
      start,
      end,
      text: "", // filled by caller with original slice
      source: p.source,
      isDecimal: p.isDecimal || !Number.isInteger(value),
      unit,
      kg,
      tokenRange: [i, last],
    });
    i = last + 1;
  }
  return out;
}

/** Find all numbers in a string. Evidence text is the ORIGINAL slice. */
export function parseNumbers(text: string, opts: ParseNumbersOptions = {}): NumberSpan[] {
  const toks = tokenize(text);
  return parseNumbersInTokens(toks, opts).map((n) => ({ ...n, text: text.slice(n.start, n.end) }));
}

/** Convenience: parse a string that should be exactly one number ("twenty eight", "अट्ठाईस"). */
export function parseNumber(text: string, lang?: Lang): number | undefined {
  const ns = parseNumbers(text, { lang });
  return ns.length ? ns[0].value : undefined;
}

