/**
 * Multilingual keyword dictionaries (English, Hindi, Tamil, Telugu; native script and romanized)
 * and an offset-preserving phrase matcher over tokens.
 *
 * Pattern syntax: words separated by spaces; a trailing "*" on a word means prefix
 * match (for agglutinative suffixes, e.g. "வருகை*"). Latin words also match by
 * phonetic key (so "bachchon" matches "bachon" and "hazir" matches "haazir"). Tamil/Telugu words
 * of 3+ characters match as prefixes automatically (case suffixes).
 */
import type { BeneficiaryCategory, ObservationCode } from "./types";
import { phoneticKey, type Token } from "./script";

// ---------------------------------------------------------------------------
// Field keywords
// ---------------------------------------------------------------------------

export type CountField = "attendance" | "hotMeals" | "thrDistributed" | "weightKg";

export const FIELD_KEYWORDS: Record<CountField, string[]> = {
  attendance: [
    "attendance", "present", "attended", "attend", "came", "come", "showed up", "turned up", "were there",
    "aaye", "aaye the", "aaye thay", "aye", "aaya", "aayi", "aaeye", "aae", "upasthit", "upasthiti", "upastithi",
    "hazir", "haazir", "hajir", "haziri", "hazri", "haazri", "hajri", "attendence", "atendance",
    "varugai", "varukai", "haajaru", "hajaru",
    "उपस्थित", "उपस्थिति", "हाज़िर", "हाजिर", "हाज़िरी", "हाजिरी", "आए", "आये", "आई", "अटेंडेंस",
    "வந்தாங்க", "வந்தார்கள்", "வந்தனர்", "வந்த*", "வருகை*", "ஆஜர்*", "அட்டெண்டன்ஸ்",
    "వచ్చారు", "వచ్చి*", "హాజరు*", "అటెండెన్స్",
  ],
  hotMeals: [
    "hot meal", "hot meals", "meal", "meals", "lunch", "hot food", "hot cooked meal", "ate", "eaten", "fed",
    "garam khana", "garam khaana", "khana", "khaana", "bhojan", "bhojana", "mid day meal",
    "गरम खाना", "गर्म खाना", "खाना", "भोजन", "गरम भोजन", "हॉट मील",
    "உணவு*", "சாப்பாடு*", "சாப்பிட்ட*", "சூடான உணவு*", "மதிய உணவு*",
    "భోజన*", "అన్నం", "వేడి భోజనం", "హాట్ మీల్",
  ],
  thrDistributed: [
    "take home ration", "take-home ration", "thr", "t h r", "ration", "rations", "packet", "packets",
    "raashan", "rashan", "packet diye",
    "राशन", "पैकेट", "टेक होम राशन",
    "ரேஷன்*", "பாக்கெட்*", "டி எச் ஆர்",
    "రేషన్*", "ప్యాకెట్*", "ప్యాకెట్లు",
  ],
  weightKg: [
    "weight", "weighs", "weighed", "weighing", "vajan", "wajan", "vazan", "wazan", "vajn",
    "वजन", "वज़न", "भार",
    "எடை*", "வெயிட்*",
    "బరువు*", "వెయిట్*",
  ],
};

/** Count nouns that may sit between a number and a field keyword without changing the association. */
export const COUNT_NOUNS = [
  "children", "child", "kids", "kid", "students", "people", "beneficiaries", "persons", "nos", "number",
  "bachche", "bachchon", "bachon", "bacche", "bachhe", "bachcho", "baccho", "log", "logon", "jan",
  "बच्चे", "बच्चों", "बच्चा", "बच्चो", "लोग", "लोगों",
  "குழந்தை*", "பிள்ளை*", "பேர்*", "பேரு*", "மாணவர்*",
  "పిల్లలు", "పిల్ల*", "మంది*", "మందికి",
];

/** Clause boundaries reduce number-to-keyword association. */
export const CLAUSE_BREAKS = [
  "and", "but", "then", "also", "aur", "lekin", "par", "magar", "phir", "fir", "tatha",
  "और", "लेकिन", "पर", "मगर", "फिर", "तथा",
  "மற்றும்", "ஆனா", "ஆனால்", "பிறகு",
  "మరియు", "కానీ", "తర్వాత", "ఇంకా",
];

/** English recipient verbs (the number counts receivers, so it is meals or THR, not attendance). */
export const RECIPIENT_WORDS = [
  "got", "received", "given", "get", "ko", "को", "diya", "diye", "दिया", "दिए", "दिये", "कोई",
  "கொடுத்தோம்", "கொடுத்தேன்", "கொடுத்த*", "குடுத்தோம்", "குடுத்த*",
  "ఇచ్చాము", "ఇచ్చాం", "ఇచ్చాను", "ఇచ్చి*",
];

// ---------------------------------------------------------------------------
// Dates
// ---------------------------------------------------------------------------

export const DATE_WORDS: Record<"today" | "yesterday" | "dayBefore", string[]> = {
  today: [
    "today", "todays", "today's", "aaj", "aj", "aaj ka", "aaj ki", "आज",
    "இன்று", "இன்னைக்கு", "இன்னிக்கு", "இன்றைக்கு", "இன்னைக்கி",
    "ఈరోజు", "ఈ రోజు", "నేడు", "ఇవాళ", "ఈవేళ",
  ],
  yesterday: [
    "yesterday", "kal", "kaal", "बीते कल", "कल",
    "நேற்று", "நேத்து", "நேத்திக்கு", "நேற்றைக்கு",
    "నిన్న", "నిన్నటి",
  ],
  dayBefore: [
    "day before yesterday", "parso", "parson", "parsoon", "परसों", "परसो",
    "நேற்று முன்தினம்", "முந்தாநேத்து", "முந்தா நேத்து",
    "మొన్న",
  ],
};

export const MONTHS: Record<number, string[]> = {
  1: ["january", "jan", "जनवरी", "ஜனவரி", "జనవరి"],
  2: ["february", "feb", "फरवरी", "फ़रवरी", "பிப்ரவரி", "ఫిబ్రవరి"],
  3: ["march", "mar", "मार्च", "மார்ச்", "మార్చి"],
  4: ["april", "apr", "अप्रैल", "ஏப்ரல்", "ఏప్రిల్"],
  5: ["may", "मई", "மே", "మే"],
  6: ["june", "jun", "जून", "ஜூன்", "జూన్"],
  7: ["july", "jul", "जुलाई", "ஜூலை", "జూలై"],
  8: ["august", "aug", "अगस्त", "ஆகஸ்ட்", "ఆగస్టు"],
  9: ["september", "sep", "sept", "सितंबर", "सितम्बर", "செப்டம்பர்", "సెప్టెంబర్"],
  10: ["october", "oct", "अक्टूबर", "அக்டோபர்", "అక్టోబర్"],
  11: ["november", "nov", "नवंबर", "नवम्बर", "நவம்பர்", "నవంబర్"],
  12: ["december", "dec", "दिसंबर", "दिसम्बर", "டிசம்பர்", "డిసెంబర్", "dismbar", "disambar"],
};

// ---------------------------------------------------------------------------
// Conversation control
// ---------------------------------------------------------------------------

export const CONFIRM_WORDS = [
  "yes", "yeah", "yep", "yup", "ya", "correct", "right", "ok", "okay", "okey", "fine", "sure", "confirm", "confirmed",
  "thats right", "that's right", "that is right", "that is correct", "it's correct", "its correct", "go ahead", "save", "save it",
  "haan", "haa", "han", "ha", "haanji", "haan ji", "ji haan", "ji han", "ji", "sahi", "sahi hai", "theek", "theek hai",
  "thik", "thik hai", "tik hai", "bilkul", "bilkul sahi", "haan sahi hai", "save karo", "save kar do", "kar do", "ho gaya",
  "हाँ", "हां", "हा", "जी", "जी हाँ", "जी हां", "सही", "सही है", "ठीक", "ठीक है", "बिल्कुल", "सेव करो", "हाँ जी",
  "ஆமா", "ஆமாம்", "ஆம்", "சரி", "சரிதான்", "ஓகே", "ஆமாங்க", "சேவ் பண்ணு", "கரெக்ட்",
  "అవును", "సరే", "అవునండి", "కరెక్ట్", "ఓకే", "సరిగ్గా", "సేవ్ చేయి", "అవ్ను", "ఔను",
];

export const DENY_WORDS = [
  "no", "nope", "nah", "wrong", "incorrect", "not correct", "not right", "that's wrong", "thats wrong",
  "nahi", "nahin", "nahii", "na", "naa", "galat", "galat hai", "sahi nahi", "theek nahi",
  "नहीं", "नही", "ना", "गलत", "ग़लत", "गलत है",
  "இல்லை", "இல்ல", "இல்லே", "தப்பு", "தவறு", "வேண்டாம்", "சரியில்லை",
  "లేదు", "కాదు", "వద్దు", "తప్పు", "కాదండి",
];

export const CORRECTION_CUES = [
  "sorry", "i mean", "i meant", "actually", "not", "no", "change", "change it", "make it", "correction", "rather", "instead",
  "nahi", "nahin", "matlab", "mera matlab", "galti", "badlo", "badal do", "lekin", "par", "but", "magar", "balki",
  "नहीं", "नही", "मतलब", "बदलो", "बदल दो", "लेकिन", "माफ़", "माफ", "सॉरी", "गलती",
  "இல்ல", "இல்லை", "மாத்து", "மாற்று*", "சாரி", "ஆனா",
  "కాదు", "లేదు", "మార్చు*", "సారీ", "కానీ",
];

export const CANCEL_WORDS = [
  "cancel", "cancel it", "abort", "discard", "forget it", "never mind", "nevermind",
  "cancel karo", "cancel kar do", "rehne do", "rahne do", "chhodo", "chodo", "chhod do", "radd", "radd karo",
  "रद्द", "रद्द करो", "रहने दो", "छोड़ो", "छोड़ दो", "कैंसल",
  "ரத்து*", "கேன்சல்*", "விடு", "விட்டுடு",
  "రద్దు*", "క్యాన్సిల్*", "వదిలేయ్*", "వదిలెయ్*",
];

export const REPEAT_WORDS = [
  "repeat", "again", "say again", "say that again", "pardon", "what", "come again", "once more",
  "phir se", "fir se", "phir se bolo", "fir se bolo", "phir se boliye", "dobara bolo", "dobara boliye", "ek baar aur", "dobara", "dubara", "kya", "kya bola", "kya kaha", "phir bolo", "repeat karo",
  "दोबारा", "फिर से", "क्या", "क्या बोला", "फिर बोलो",
  "மீண்டும்", "திரும்ப", "மறுபடி*", "என்ன",
  "మళ్ళీ", "మళ్లీ", "ఇంకోసారి", "ఏమిటి", "ఏంటి",
];

export const STOP_WORDS = [
  "stop", "pause", "wait", "hold on", "ruko", "rukiye", "ruk jao", "bas", "thehro", "baad mein",
  "रुको", "रुकिए", "बस", "ठहरो", "बाद में",
  "நிறுத்து*", "நில்லு", "பொறு", "அப்புறம்",
  "ఆపు", "ఆగు", "ఆగండి", "తర్వాత",
];

// ---------------------------------------------------------------------------
// Intents
// ---------------------------------------------------------------------------

export const INTENT_KEYWORDS: Record<"daily_record" | "home_visit" | "register_beneficiary" | "briefing" | "show_tasks" | "show_followups" | "resume", string[]> = {
  daily_record: [
    "daily record", "daily report", "record attendance", "attendance", "today's record", "centre record",
    "aaj ki report", "aaj ka record", "hajri", "haziri", "रिपोर्ट", "दैनिक", "हाजिरी",
    "தினசரி*", "வருகை பதிவு", "రోజువారీ*", "హాజరు నమోదు",
  ],
  home_visit: [
    "home visit", "house visit", "visit", "visited", "visiting", "went to", "go to", "went home", "saw",
    "ghar gayi", "ghar gaya", "ghar gaye", "ke ghar", "ki ghar", "ghar", "gayi thi", "gaye the", "visit kiya", "visit kari", "mili", "mila",
    "घर", "घर गई", "घर गयी", "गई थी", "मिली", "विज़िट", "विजिट",
    "வீட்டுக்கு", "வீட்டுக்குப்", "வீடு*", "வீட்டு*", "போனேன்", "பார்த்தேன்", "விசிட்*",
    "ఇంటికి", "ఇల్లు", "ఇంటి*", "వెళ్ళాను", "వెళ్లాను", "చూశాను", "విజిట్*",
  ],
  register_beneficiary: [
    "register", "registration", "new registration", "new person", "new entry", "add person", "add a person", "new beneficiary", "new child", "new mother", "add beneficiary", "enrol", "enroll", "add new",
    "naya bachcha", "naya bacha", "nayi", "naya", "panjikaran", "darj karo", "naam likho", "register karo",
    "नया", "नई", "नया बच्चा", "पंजीकरण", "रजिस्टर", "दर्ज",
    "புதிய", "பதிவு செய்*", "ரெஜிஸ்டர்*", "சேர்*",
    "కొత్త", "నమోదు*", "రిజిస్టర్*",
  ],
  briefing: [
    "what do i need to do today", "what should i do today", "what do i do today", "todays plan", "today's plan", "plan for today",
    "briefing", "brief me", "summary", "what's pending", "whats pending",
    "aaj kya karna hai", "kya karna hai", "aaj ka kaam", "aaj kya kaam hai", "aaj ka plan",
    "आज क्या करना है", "क्या करना है", "आज का काम",
    "இன்னைக்கு என்ன செய்ய*", "என்ன செய்யணும்", "இன்றைய வேலை",
    "ఈరోజు ఏమి చేయాలి", "ఏం చేయాలి", "ఏమి చేయాలి", "ఈరోజు పని",
  ],
  show_tasks: [
    "show tasks", "tasks", "task list", "my tasks", "to do", "todo",
    "kaam dikhao", "kaam ki list", "kaam batao", "काम दिखाओ", "काम", "कार्य",
    "பணிகள்", "வேலைகள்", "வேலை பட்டியல்",
    "పనులు", "పని జాబితా",
  ],
  show_followups: [
    "follow up", "follow ups", "follow-up", "follow-ups", "followup", "followups",
    "फॉलो अप", "फॉलोअप", "ఫాలో అప్", "ఫాలోఅప్", "பாலோ அப்", "பின்தொடர்*",
  ],
  resume: [
    "resume", "continue", "carry on", "where was i", "jari rakho", "jaari rakho", "aage badho", "wahi se", "chalu karo",
    "जारी रखो", "आगे बढ़ो", "वहीं से",
    "தொடர்*", "தொடரு*",
    "కొనసాగించు*", "కొనసాగు*",
  ],
};

// ---------------------------------------------------------------------------
// Observations (worker-reported, NOT diagnoses)
// ---------------------------------------------------------------------------

export const OBSERVATION_KEYWORDS: Partial<Record<ObservationCode, string[]>> = {
  not_eating: [
    "not eating", "isn't eating", "is not eating", "not taking food", "no appetite", "refusing food", "won't eat",
    "khana nahi kha raha", "khana nahi kha rahi", "khana nahi khata", "khana nahi khati", "khana nahi kha", "bhook nahi",
    "खाना नहीं खा रहा", "खाना नहीं खा रही", "खाना नहीं खाता", "खाना नहीं खाती", "भूख नहीं",
    "சாப்பிடவில்லை", "சாப்பிடல", "சாப்பிட மாட்டேங்கு*", "சாப்பிடுவதில்லை",
    "తినడం లేదు", "తినట్లేదు", "తినటం లేదు", "ఆకలి లేదు",
  ],
  fever: [
    "fever", "temperature", "feverish", "bukhar", "bukhaar", "bukhār", "jwar", "taap",
    "बुखार", "बुख़ार", "ज्वर", "ताप",
    "காய்ச்சல்*", "ஜுரம்*", "சுரம்*",
    "జ్వరం*", "జ్వరము", "ఫీవర్*",
  ],
  cough: [
    "cough", "coughing", "khansi", "khaansi", "khasi", "खांसी", "खाँसी",
    "இருமல்*", "இருமு*", "దగ్గు*",
  ],
  diarrhoea: [
    "diarrhoea", "diarrhea", "loose motion", "loose motions", "loosemotion", "dast", "dust lag", "patle dast", "pet kharab",
    "दस्त", "पतले दस्त", "लूज मोशन", "पेट खराब",
    "வயிற்றுப்போக்கு*", "பேதி*", "லூஸ் மோஷன்*",
    "విరేచనాలు*", "విరేచన*", "లూజ్ మోషన్*", "నీళ్ల విరేచనాలు",
  ],
  vomiting: [
    "vomiting", "vomit", "vomits", "vomited", "throwing up", "ulti", "ultii", "ulta", "ulti kar", "उल्टी", "उलटी",
    "வாந்தி*", "వాంతులు*", "వాంతి*",
  ],
  swelling: [
    "swelling", "swollen", "oedema", "edema", "sujan", "soojan", "sujaan", "सूजन",
    "வீக்கம்*", "வீங்கி*", "వాపు*",
  ],
  weakness: [
    "weakness", "weak", "tired", "lethargic", "kamzori", "kamjori", "kamzor", "kamjor", "thakan",
    "कमजोरी", "कमज़ोरी", "कमजोर", "कमज़ोर", "थकान",
    "பலவீனம்*", "சோர்வு*", "சோர்வா*",
    "బలహీనం*", "బలహీనత*", "నీరసం*", "నీరసంగా*",
  ],
  rash: [
    "rash", "rashes", "spots", "daane", "dane", "chakatte", "khujli", "दाने", "चकत्ते", "खुजली", "रैश",
    "தடிப்பு*", "அரிப்பு*", "கொப்புளம்*",
    "దద్దుర్లు*", "దద్దు*", "దురద*",
  ],
  missed_checkup: [
    "missed checkup", "missed check-up", "missed the checkup", "checkup nahi hua", "checkup miss", "जांच नहीं हुई",
    "செக்கப் போகலை", "చెకప్ మిస్",
  ],
  missed_thr: [
    "missed thr", "did not get ration", "didn't get ration", "ration nahi mila", "राशन नहीं मिला",
    "ரேஷன் கிடைக்கலை", "రేషన్ అందలేదు",
  ],
};

/** Negation words that precede the observation (English-style "no fever"). */
export const NEGATION_PRE = ["no", "not", "without", "never", "denies", "doesn't have", "does not have", "na", "koi", "bina", "बिना"];
/** Negation words that follow the observation (Hindi/Tamil/Telugu "bukhar nahi hai"). */
export const NEGATION_POST = [
  "no", "not", "none", "nahi", "nahin", "nahi hai", "na", "nai", "nhi",
  "नहीं", "नही", "ना",
  "இல்லை", "இல்ல", "இல்லே", "கிடையாது", "இல்லாம*",
  "లేదు", "లేవు", "కాదు", "లేకుండా",
];

// ---------------------------------------------------------------------------
// Beneficiary categories, relations, ages
// ---------------------------------------------------------------------------

export const CATEGORY_KEYWORDS: Record<BeneficiaryCategory, string[]> = {
  child: [
    "child", "baby", "infant", "toddler", "boy", "girl", "kid", "newborn",
    "bachcha", "bachchi", "bacha", "bachi", "baccha", "shishu", "beta", "beti", "ladka", "ladki",
    "बच्चा", "बच्ची", "शिशु", "लड़का", "लड़की", "बेटा", "बेटी",
    "குழந்தை*", "பையன்*", "பொண்ணு*", "பெண் குழந்தை*",
    "పిల్ల*", "బిడ్డ*", "బాబు", "పాప",
  ],
  pregnant: [
    "pregnant", "pregnancy", "expecting", "garbhvati", "garbhwati", "garbhavati", "pet se", "pet mein bachcha",
    "गर्भवती", "पेट से", "प्रेग्नेंट",
    "கர்ப்ப*", "கர்ப்பிணி*", "மாசமா*",
    "గర్భ*", "గర్భిణీ*", "గర్భవతి*",
  ],
  lactating: [
    "lactating", "breastfeeding", "breast feeding", "feeding mother", "nursing mother", "new mother",
    "dhatri", "dhaatri", "doodh pilane wali", "stanpan", "धात्री", "स्तनपान", "दूध पिलाने वाली",
    "பாலூட்டும்*", "பாலூட்ட*", "தாய்ப்பால்*",
    "బాలింత*", "పాలిచ్చే*", "పాలు ఇచ్చే*",
  ],
};

export const GUARDIAN_RELATION_WORDS = [
  "ki beti", "ka beta", "ki bachchi", "ka bachcha", "ki ladki", "ka ladka", "ke bachche",
  "'s daughter", "'s son", "'s child", "daughter", "son", "child of",
  "की बेटी", "का बेटा", "की बच्ची", "का बच्चा",
  "மகள்", "மகன்", "பொண்ணு", "பையன்",
  "కూతురు", "కొడుకు", "బిడ్డ",
];

/** Sex of a child being registered (women are recorded as female automatically). */
export const SEX_KEYWORDS: Record<"male" | "female", string[]> = {
  male: [
    "boy", "male", "son", "ladka", "beta", "baalak", "balak", "लड़का", "बेटा", "बालक", "पुरुष",
    "பையன்*", "ஆண்*", "மகன்*", "అబ్బాయి*", "మగ*", "కొడుకు*", "బాబు",
  ],
  female: [
    "girl", "female", "daughter", "ladki", "beti", "bachchi", "baalika", "balika", "लड़की", "बेटी", "बच्ची", "बालिका", "महिला",
    "பொண்ணு*", "பெண்*", "மகள்*", "అమ్మాయి*", "ఆడ*", "కూతురు*", "పాప",
  ],
};

/** Words that introduce the mother's / father's / husband's / guardian's name. */
export const GUARDIAN_CUES = [
  "mother's name", "mother name", "mother", "mom", "father's name", "father name", "father", "husband's name", "husband", "guardian's name", "guardian",
  "maa ka naam", "maa", "mata", "mummy", "ammi", "papa", "pita", "pati", "abhibhavak",
  "माँ का नाम", "मां का नाम", "माँ", "मां", "माता", "पिता", "पति", "अभिभावक", "मम्मी", "पापा",
  "அம்மா பெயர்*", "அம்மா*", "தாய்*", "அப்பா*", "கணவர்*", "பாதுகாவலர்*",
  "తల్లి పేరు*", "తల్లి*", "అమ్మ*", "నాన్న*", "తండ్రి*", "భర్త*", "సంరక్షకు*",
];

export const YEAR_WORDS = [
  "year", "years", "yr", "yrs", "saal", "sal", "baras", "varsh", "साल", "वर्ष", "बरस",
  "வயசு*", "வயது*", "வருஷம்*", "வருடம்*", "సంవత్సర*", "ఏళ్ళ*", "ఏళ్ల*", "ఏండ్ల*",
];
export const MONTH_AGE_WORDS = [
  "month", "months", "mahine", "mahina", "maheene", "mah", "महीने", "महीना", "मास",
  "மாசம்*", "மாதம்*", "மாத*", "నెల*", "నెలల*",
];

export const NAME_CUES = ["name", "naam", "नाम", "பெயர்*", "పేరు*"];

/** Words that are never names (used to reject name candidates). */
export const NON_NAME_WORDS = new Set(
  [
    "i", "me", "we", "she", "he", "her", "his", "their", "the", "a", "an", "today", "yesterday", "home", "house", "visit",
    // Everyday command words that are never names ("let's do the visit today").
    "let", "lets", "let's", "us", "do", "does", "did", "done", "go", "going", "start", "begin", "now", "this", "that", "it", "its", "it's",
    "what", "whats", "what's", "there", "here", "ok", "okay", "please", "need", "want", "have", "has", "new", "next", "first",
    "one", "all", "some", "my", "our", "your", "pending", "due", "todays", "today's", "visits", "record", "can", "will", "shall",
    "chalo", "karo", "karna", "karte", "karenge", "karein", "shuru", "abhi", "wala", "wali", "daura", "dauraa", "dikhao", "kholo",
    "चलो", "करो", "करना", "करते", "शुरू", "अभी", "वाला", "वाली", "दौरा", "दिखाओ", "खोलो",
    "went", "to", "and", "is", "was", "weight", "her", "child", "baby", "mother", "aaj", "kal", "main", "maine", "mai", "hum",
    "uske", "unke", "ke", "ki", "ka", "ghar", "gayi", "gaya", "gaye", "visited", "saw", "met", "check", "checked",
    "मैं", "मैंने", "आज", "कल", "घर", "उसके", "उनके", "हम",
    "நான்", "இன்று", "இன்னைக்கு", "அவங்க", "வீட்டுக்கு",
    "నేను", "ఈరోజు", "వాళ్ళ", "ఇంటికి",
  ].map((w) => w.normalize("NFC")),
);

// ---------------------------------------------------------------------------
// Matcher
// ---------------------------------------------------------------------------

interface PatWord {
  raw: string;
  prefix: boolean;
  latin: boolean;
  key: string;
}
export interface Pattern {
  source: string;
  words: PatWord[];
}
export interface PhraseHit {
  pattern: string;
  /** Token index range, inclusive. */
  first: number;
  last: number;
  start: number;
  end: number;
}

const compiled = new WeakMap<readonly string[], Pattern[]>();

export function compile(list: readonly string[]): Pattern[] {
  const c = compiled.get(list);
  if (c) return c;
  const pats = list.map((src) => {
    const words = src
      .normalize("NFC")
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean)
      .map((w) => {
        const prefix = w.endsWith("*");
        const raw = prefix ? w.slice(0, -1) : w;
        const latin = /^[a-z'\-]+$/.test(raw);
        return { raw, prefix, latin, key: latin ? phoneticKey(raw) : "" };
      });
    return { source: src, words };
  });
  // longest patterns first so multiword phrases take precedence
  pats.sort((a, b) => b.words.length - a.words.length || b.source.length - a.source.length);
  compiled.set(list, pats);
  return pats;
}

function isDravidian(s: string) {
  return /[஀-౿]/.test(s);
}

export function wordMatches(tok: Token, w: PatWord): boolean {
  const n = tok.norm;
  if (n === w.raw) return true;
  if (w.prefix) return n.startsWith(w.raw) && n.length > 0;
  if (w.latin) {
    if (tok.script !== "latin") return false;
    // "her" vs "har": phonetic matching only for longer words
    return w.key.length >= 3 && w.raw.length >= 4 && phoneticKey(n) === w.key;
  }
  // Tamil/Telugu agglutinative suffixes: allow prefix if the stem is long enough
  if (isDravidian(w.raw) && Array.from(w.raw).length >= 3 && n.startsWith(w.raw)) return true;
  return false;
}

/**
 * Find all non-overlapping phrase occurrences of the given lists in tokens.
 * Punctuation tokens are skipped inside multi-word phrases except hyphens.
 */
export function findPhrases(tokens: Token[], list: readonly string[], opts: { skip?: Set<number> } = {}): PhraseHit[] {
  const pats = compile(list);
  const hits: PhraseHit[] = [];
  const used = new Set<number>();
  for (const p of pats) {
    for (let i = 0; i < tokens.length; i++) {
      if (used.has(i) || opts.skip?.has(i)) continue;
      let ti = i;
      let ok = true;
      const idxs: number[] = [];
      for (let wi = 0; wi < p.words.length; wi++) {
        while (ti < tokens.length && tokens[ti].kind === "punct" && tokens[ti].text === "-" && wi > 0) ti++;
        const t = tokens[ti];
        if (!t || used.has(ti) || opts.skip?.has(ti) || t.kind === "punct" || !wordMatches(t, p.words[wi])) {
          ok = false;
          break;
        }
        idxs.push(ti);
        ti++;
      }
      if (!ok) continue;
      idxs.forEach((x) => used.add(x));
      hits.push({ pattern: p.source, first: idxs[0], last: idxs[idxs.length - 1], start: tokens[idxs[0]].start, end: tokens[idxs[idxs.length - 1]].end });
    }
  }
  hits.sort((a, b) => a.first - b.first);
  return hits;
}

export function hasPhrase(tokens: Token[], list: readonly string[]): boolean {
  return findPhrases(tokens, list).length > 0;
}

/** Is this single token one of the given words? */
export function tokenIs(tok: Token | undefined, list: readonly string[]): boolean {
  if (!tok || tok.kind === "punct") return false;
  return compile(list).some((p) => p.words.length === 1 && wordMatches(tok, p.words[0]));
}
