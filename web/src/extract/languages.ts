/**
 * Keyword and number-word tables for the rule-based extractor.
 *
 * Field keywords from ALL languages are always active, so English words inside a
 * Tamil/Hindi/Telugu sentence ("attendance", "hot meals", "weight", "fever") still map
 * to the right field. Romanised number words are gated by the selected language because
 * they collide with English ("do" = 2 in Hindi).
 *
 * Matching rules (see rules.ts): ASCII keywords match whole words (an optional plural
 * "s"/"es" is allowed); native-script keywords match as a word PREFIX because Tamil and
 * Telugu add case suffixes (குழந்தைகளுக்கு → குழந்தை).
 */
import type { BeneficiaryType, Lang } from '../types';

/** Which side of the keyword the number usually sits on. */
export type Side = 'before' | 'after' | 'either';
export interface Kw { text: string; side: Side }

const kws = (side: Side, ...texts: string[]): Kw[] => texts.map((text) => ({ text, side }));

// ── Daily record ────────────────────────────────────────────────────────────────

export const ATTENDANCE: Kw[] = [
  ...kws('after', 'attendance', 'present', 'attended'),
  ...kws('before', 'came', 'come', 'came today', 'were present'),
  ...kws('either', 'hajri', 'haajri', 'hajiri', 'haziri', 'hazri', 'upasthit', 'upasthiti', 'हाज़िरी', 'हाजिरी', 'हाजरी', 'उपस्थिति', 'उपस्थित'),
  ...kws('before', 'aaye', 'aye', 'aae', 'aayi', 'aaya', 'आए', 'आये', 'आई', 'आयी'),
  ...kws('either', 'வருகை', 'varugai', 'varugai pathivu', 'హాజరు', 'hajaru'),
  ...kws('before', 'வந்த', 'vandhanga', 'vanthanga', 'vandhaanga', 'వచ్చా', 'వచ్చి', 'vacharu', 'vachharu'),
];

export const HOT_MEALS: Kw[] = [
  ...kws('either', 'hot meal', 'hot cooked meal', 'cooked meal', 'hot food', 'meal', 'lunch'),
  ...kws('before', 'ate', 'had food', 'had lunch', 'eaten'),
  ...kws('either', 'garam khana', 'garm khana', 'garam bhojan', 'khana', 'khaana', 'bhojan', 'गरम खाना', 'गर्म खाना', 'गरम भोजन', 'भोजन', 'खाना'),
  ...kws('before', 'khaya', 'khaaya', 'khayi', 'khaye', 'खाया', 'खाई', 'खाए'),
  ...kws('either', 'சூடான உணவு', 'சூடான சாப்பாடு', 'உணவு', 'சாப்பாடு', 'saapadu', 'sapadu', 'sappadu', 'unavu', 'soodana unavu'),
  ...kws('before', 'சாப்பிட்ட', 'saptanga', 'sapttaanga', 'saapittaanga'),
  ...kws('either', 'వేడి భోజనం', 'భోజనం', 'bhojanam', 'vedi bhojanam'),
  ...kws('before', 'తిన్నా', 'tinnaru', 'thinnaru'),
];

export const THR: Kw[] = kws(
  'either',
  'take home ration', 'take-home ration', 'takehome ration', 'thr', 'ration', 'rashan', 'poshahar',
  'टेक होम राशन', 'राशन', 'पोषाहार', 'ரேஷன்', 'ரேசன்', 'ரேஷன', 'రేషన్', 'టేక్ హోమ్ రేషన్',
);

export const GROUP_CHILD: Kw[] = kws(
  'either',
  'children', 'child', 'kids', 'kid', 'bachche', 'bachchon', 'bachcho', 'bacche', 'bachon', 'baccho', 'bachhe',
  'बच्चे', 'बच्चों', 'बच्चो', 'குழந்தை', 'kuzhandhai', 'kuzhanthai', 'kulandhai', 'పిల్ల', 'pillalu',
);
export const GROUP_PREGNANT: Kw[] = kws(
  'either',
  'pregnant', 'garbhvati', 'garbhwati', 'garbhavati', 'गर्भवती', 'கர்ப்பிணி', 'karppini', 'garbini', 'గర్భిణ', 'garbhini',
);
export const GROUP_LACTATING: Kw[] = kws(
  'either',
  'lactating', 'lactation', 'nursing', 'breastfeeding', 'dhatri', 'dhaatri', 'धात्री', 'स्तनपान',
  'பாலூட்டு', 'paaloottum', 'paalootum', 'బాలింత', 'balintha', 'baalintha',
);
/** Weak lactating signal ("mothers") — used only when nothing stronger is near. */
export const GROUP_MOTHERS: Kw[] = kws('either', 'mothers', 'mother', 'maon', 'maaon', 'माताओं', 'माँओं', 'माताएं', 'தாய்', 'thaai', 'తల్లు');

// ── Home visit ──────────────────────────────────────────────────────────────────

export const WEIGHT: Kw[] = [
  ...kws('after', 'weight', 'weighs', 'weighed', 'wazan', 'vajan', 'vazan', 'wajan', 'वजन', 'वज़न', 'எடை', 'edai', 'బరువు', 'baruvu'),
  ...kws('before', 'kg', 'kgs', 'kilo', 'kilos', 'kilogram', 'kilograms', 'किलो', 'கிலோ', 'కిలో', 'kilo gram'),
];

export const BENEFICIARY: Record<BeneficiaryType, string[]> = {
  child: [
    'child', 'baby', 'kid', 'infant', 'son', 'daughter', 'boy', 'girl', 'bachcha', 'bachchi', 'bacha', 'bachche', 'beta', 'beti',
    'बच्चा', 'बच्ची', 'बच्चे', 'शिशु', 'குழந்தை', 'பையன்', 'பொண்ணு', 'kuzhandhai', 'kuzhanthai', 'పాప', 'బాబు', 'పిల్ల', 'బిడ్డ',
  ],
  pregnant: GROUP_PREGNANT.map((k) => k.text),
  lactating: [...GROUP_LACTATING.map((k) => k.text), 'new mother', 'prasuta', 'प्रसूता'],
};

/** Canonical concern label → phrases the worker might say. Labels are what gets recorded. */
export const CONCERNS: Record<string, string[]> = {
  'not eating': [
    'not eating', 'isn\'t eating', 'is not eating', 'not taking food', 'no appetite', 'not feeding',
    'khana nahi', 'khana nahin', 'kha nahi', 'kha nahin', 'nahi kha', 'nahin kha', 'खाना नहीं', 'नहीं खा', 'खा नहीं',
    'சாப்பிடல', 'சாப்பிடவில்லை', 'சாப்பிடுவதில்லை', 'சாப்பிட மாட்ட', 'saapidala', 'sapidala',
    'తినడం లేదు', 'తినట్లేదు', 'తినడంలేదు', 'tinatledu',
  ],
  fever: ['fever', 'temperature', 'bukhar', 'bukhaar', 'बुखार', 'காய்ச்சல்', 'kaichal', 'kaaichal', 'జ్వరం', 'jvaram', 'jwaram'],
  diarrhoea: ['diarrhoea', 'diarrhea', 'loose motion', 'dast', 'दस्त', 'வயிற்றுப்போக்கு', 'பேதி', 'విరేచనా'],
  vomiting: ['vomit', 'vomiting', 'ulti', 'उल्टी', 'வாந்தி', 'vaandhi', 'వాంతి'],
  'cough or cold': ['cough', 'cold', 'khansi', 'khaansi', 'zukaam', 'jukam', 'खांसी', 'खाँसी', 'जुकाम', 'இருமல்', 'சளி', 'దగ్గు', 'జలుబు'],
  weakness: ['weak', 'weakness', 'tired', 'kamzor', 'kamjor', 'कमजोर', 'कमज़ोर', 'சோர்வு', 'பலவீன', 'నీరసం'],
  swelling: ['swelling', 'swollen', 'sujan', 'soojan', 'सूजन', 'வீக்கம்', 'వాపు'],
  bleeding: ['bleeding', 'रक्तस्राव', 'இரத்தப்போக்கு', 'రక్తస్రావం'],
};

/** Words that cancel a concern when they follow it ("bukhar nahi hai") or precede it ("no fever"). */
export const NEGATION_AFTER = ['nahi', 'nahin', 'नहीं', 'नही', 'இல்லை', 'illai', 'illa', 'లేదు', 'ledu', 'not'];
export const NEGATION_BEFORE = ['no', 'not', 'without', 'koi'];

// ── Names, dates, misc ──────────────────────────────────────────────────────────

export const NAME_STOPWORDS = new Set([
  'today', 'yesterday', 'i', 'the', 'a', 'her', 'his', 'my', 'visit', 'visited', 'home', 'house', 'child', 'baby', 'mother',
  'aaj', 'kal', 'maine', 'main', 'unke', 'uske', 'uska', 'uski', 'bachche', 'bachcha', 'bachchi', 'ghar',
  'आज', 'कल', 'मैंने', 'मैं', 'बच्चे', 'बच्चा', 'बच्ची', 'घर',
  'இன்று', 'நேற்று', 'நான்', 'குழந்தை', 'அவங்க', 'அவர்', 'ఈరోజు', 'నిన్న', 'నేను', 'పాప', 'బాబు',
  ...Object.values(BENEFICIARY).flat(),
]);

export const TODAY_WORDS = ['today', 'aaj', 'आज', 'இன்று', 'இன்னைக்கு', 'innaikku', 'indru', 'ఈరోజు', 'ఈ రోజు', 'eeroju'];
export const YESTERDAY_WORDS = ['yesterday', 'kal', 'कल', 'நேற்று', 'நேத்து', 'nethu', 'netru', 'నిన్న', 'ninna'];

export const MONTHS = [
  'january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december',
  'jan', 'feb', 'mar', 'apr', 'jun', 'jul', 'aug', 'sep', 'sept', 'oct', 'nov', 'dec', 'tareekh', 'tarikh', 'तारीख',
];

/** Clause separators (besides punctuation). */
export const CONJUNCTIONS = ['and', 'aur', 'और', 'then', 'phir', 'फिर', 'மற்றும்', 'அப்புறம்', 'మరియు', 'తర్వాత'];

export const OR_WORDS = ['or', 'ya', 'या', 'அல்லது', 'లేదా', 'leda'];

export const DECIMAL_WORDS = ['point', 'dashamlav', 'दशमलव', 'புள்ளி', 'pulli', 'పాయింట్'];

// ── Confirmation words ──────────────────────────────────────────────────────────

export const YES_WORDS = [
  'yes', 'yeah', 'yep', 'correct', 'right', 'ok', 'okay', 'save', 'save it', 'confirm',
  'haan', 'haa', 'han', 'ha', 'haanji', 'ji', 'ji haan', 'sahi', 'sahi hai', 'theek', 'thik', 'theek hai', 'हाँ', 'हां', 'जी', 'सही', 'ठीक',
  'aama', 'aamaa', 'aam', 'aamam', 'sari', 'seri', 'ஆமா', 'ஆம்', 'ஆமாம்', 'சரி',
  'avunu', 'avnu', 'sare', 'సరే', 'అవును', 'కరెక్ట్',
];
export const NO_WORDS = [
  'no', 'nope', 'wrong', 'not correct', 'incorrect', 'nahi', 'nahin', 'na', 'galat', 'नहीं', 'नही', 'गलत',
  'illai', 'illa', 'ille', 'thappu', 'இல்லை', 'இல்ல', 'தப்பு', 'ledu', 'kaadu', 'thappu', 'లేదు', 'కాదు', 'తప్పు',
];
export const CHANGE_WORDS = ['change', 'make it', 'set', 'update', 'correct it', 'badlo', 'badal', 'kar do', 'karo', 'बदलो', 'करो', 'மாற்று', 'மாத்து', 'maathu', 'మార్చు', 'maarchu'];

// ── Number words ────────────────────────────────────────────────────────────────

export const EN_UNITS: Record<string, number> = {
  zero: 0, none: 0, nil: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19,
};
export const EN_TENS: Record<string, number> = {
  twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90,
};

/** Hindi (romanised and Devanagari), 0–50 plus round tens. */
const HI_ROMAN: Record<string, number> = {
  shunya: 0, ek: 1, do: 2, teen: 3, char: 4, chaar: 4, paanch: 5, panch: 5, chhe: 6, chhah: 6, che: 6, saat: 7, aath: 8, nau: 9, das: 10,
  gyarah: 11, gyara: 11, barah: 12, bara: 12, baarah: 12, terah: 13, tera: 13, chaudah: 14, chauda: 14, pandrah: 15, pandra: 15,
  solah: 16, sola: 16, satrah: 17, satra: 17, atharah: 18, athara: 18, attharah: 18, unnis: 19, unees: 19, bees: 20, bis: 20,
  ikkis: 21, bais: 22, baais: 22, teis: 23, tees: 30, chaubis: 24, pachis: 25, pachchis: 25, chhabbis: 26, sattais: 27, satais: 27,
  attais: 28, athais: 28, untis: 29, chalis: 40, chaalis: 40, pachas: 50, pachaas: 50, saath: 60, sattar: 70, assi: 80, nabbe: 90, sau: 100,
};
const HI_DEVA: Record<string, number> = {
  'शून्य': 0, 'एक': 1, 'दो': 2, 'तीन': 3, 'चार': 4, 'पांच': 5, 'पाँच': 5, 'छह': 6, 'छः': 6, 'छे': 6, 'सात': 7, 'आठ': 8, 'नौ': 9, 'दस': 10,
  'ग्यारह': 11, 'बारह': 12, 'तेरह': 13, 'चौदह': 14, 'पंद्रह': 15, 'पन्द्रह': 15, 'सोलह': 16, 'सत्रह': 17, 'अठारह': 18, 'उन्नीस': 19,
  'बीस': 20, 'इक्कीस': 21, 'बाईस': 22, 'तेईस': 23, 'चौबीस': 24, 'पच्चीस': 25, 'छब्बीस': 26, 'सत्ताईस': 27, 'अट्ठाईस': 28, 'उनतीस': 29,
  'तीस': 30, 'चालीस': 40, 'पचास': 50, 'साठ': 60, 'सत्तर': 70, 'अस्सी': 80, 'नब्बे': 90, 'सौ': 100,
};
/** Tamil, script and romanised. Compound tens ("இருபத்து ஐந்து") are summed in numbers.ts. */
const TA_SCRIPT: Record<string, number> = {
  'பூஜ்யம்': 0, 'ஒன்று': 1, 'ஒண்ணு': 1, 'ஒரு': 1, 'இரண்டு': 2, 'ரெண்டு': 2, 'மூன்று': 3, 'மூணு': 3, 'நான்கு': 4, 'நாலு': 4,
  'ஐந்து': 5, 'அஞ்சு': 5, 'ஆறு': 6, 'ஏழு': 7, 'எட்டு': 8, 'ஒன்பது': 9, 'பத்து': 10, 'பதினொன்று': 11, 'பதினொண்ணு': 11,
  'பன்னிரண்டு': 12, 'பன்னெண்டு': 12, 'பதிமூன்று': 13, 'பதிமூணு': 13, 'பதினான்கு': 14, 'பதினாலு': 14, 'பதினைந்து': 15, 'பதினஞ்சு': 15,
  'பதினாறு': 16, 'பதினேழு': 17, 'பதினெட்டு': 18, 'பத்தொன்பது': 19, 'இருபது': 20, 'முப்பது': 30, 'நாற்பது': 40, 'ஐம்பது': 50, 'நூறு': 100,
};
const TA_ROMAN: Record<string, number> = {
  onnu: 1, ondru: 1, rendu: 2, irandu: 2, moonu: 3, moondru: 3, naalu: 4, naangu: 4, anju: 5, aindhu: 5, aaru: 6, ezhu: 7, yezhu: 7,
  ettu: 8, onbadhu: 9, ombodhu: 9, pathu: 10, padhu: 10, pathinonnu: 11, pannendu: 12, pannirendu: 12, pathimoonu: 13, pathinaalu: 14,
  pathinanju: 15, pathinaaru: 16, pathinezhu: 17, pathinettu: 18, pathonbathu: 19, irupathu: 20, irubadhu: 20, muppathu: 30, naarpathu: 40, aimbathu: 50,
};
/** Tamil tens prefixes used before a unit: இருபத்து ஐந்து = 25. */
export const TA_TENS_PREFIX: Record<string, number> = {
  'இருபத்து': 20, 'இருபத்தி': 20, 'முப்பத்து': 30, 'முப்பத்தி': 30, 'நாற்பத்து': 40, 'நாற்பத்தி': 40, 'ஐம்பத்து': 50, 'ஐம்பத்தி': 50,
  irupathi: 20, irupathu: 20, muppathi: 30, naarpathi: 40,
};
const TE_SCRIPT: Record<string, number> = {
  'సున్నా': 0, 'ఒకటి': 1, 'రెండు': 2, 'మూడు': 3, 'నాలుగు': 4, 'ఐదు': 5, 'ఆరు': 6, 'ఏడు': 7, 'ఎనిమిది': 8, 'తొమ్మిది': 9, 'పది': 10,
  'పదకొండు': 11, 'పన్నెండు': 12, 'పదమూడు': 13, 'పద్నాలుగు': 14, 'పదిహేను': 15, 'పదహారు': 16, 'పదిహేడు': 17, 'పద్దెనిమిది': 18,
  'పంతొమ్మిది': 19, 'ఇరవై': 20, 'ముప్పై': 30, 'నలభై': 40, 'యాభై': 50, 'వంద': 100,
};
const TE_ROMAN: Record<string, number> = {
  okati: 1, rendu: 2, moodu: 3, naalugu: 4, aidu: 5, aaru: 6, edu: 7, enimidi: 8, tommidi: 9, padi: 10, iravai: 20, muppai: 30,
};

export const LANGS_FOR_NUMBERS: Lang[] = ['ta', 'hi', 'te', 'en'];

/** Native-script words are always on; romanised words only for the selected language. */
export function numberWordsFor(lang: Lang): Record<string, number> {
  const always = { ...EN_UNITS, ...EN_TENS, ...HI_DEVA, ...TA_SCRIPT, ...TE_SCRIPT };
  if (lang === 'hi') return { ...always, ...HI_ROMAN };
  if (lang === 'ta') return { ...always, ...TA_ROMAN };
  if (lang === 'te') return { ...always, ...TE_ROMAN };
  return always;
}

/** "saadhe nau" = 9.5, "dedh" = 1.5, "dhai" = 2.5. */
export const HALF_PREFIX = ['saadhe', 'sadhe', 'saade', 'साढ़े', 'साढे'];
export const FIXED_FRACTIONS: Record<string, number> = { dedh: 1.5, 'डेढ़': 1.5, dhai: 2.5, dhaai: 2.5, 'ढाई': 2.5 };

/** Hindi "kar do" / "de do": "do" is a verb there, not the number 2. */
export const DO_VERB_PRECEDERS = ['kar', 'de', 'karo', 'likh', 'bata', 'rakh', 'कर', 'दे', 'लिख'];

export const FILLERS = [
  'um', 'umm', 'uh', 'uhh', 'hmm', 'hm', 'er', 'ah', 'like', 'you know', 'basically', 'actually',
  'matlab', 'woh', 'vo', 'accha', 'acha', 'achha', 'haan toh', 'toh', 'to', 'बस', 'मतलब', 'वो', 'अच्छा',
  'அது', 'அப்படி', 'ஓகே ஓகே', 'అంటే', 'ఆ',
];
