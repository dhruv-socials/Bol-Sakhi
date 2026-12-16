/**
 * Spoken prompt copy in English, Hindi, Tamil and Telugu, read-back builders and the daily briefing.
 * Numbers stay as digits. The TTS voice speaks them in its own language.
 * Strings marked `// REVIEW` need native-speaker review before production use.
 */
import type {
  BeneficiaryCandidate,
  BeneficiaryCategory,
  DailyRecordFields,
  FieldKey,
  HomeVisitFields,
  Lang,
  Observation,
  ObservationCode,
  Prompt,
  PromptKey,
  RegistrationFields,
} from "./types";

type P = Record<string, string | number | undefined>;
type Copy = Record<PromptKey, (p: P, lang: Lang) => string>;

// ---------------------------------------------------------------------------
// Labels
// ---------------------------------------------------------------------------

const MONTH_NAMES: Record<Lang, string[]> = {
  en: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
  hi: ["जनवरी", "फ़रवरी", "मार्च", "अप्रैल", "मई", "जून", "जुलाई", "अगस्त", "सितंबर", "अक्टूबर", "नवंबर", "दिसंबर"],
  ta: ["ஜனவரி", "பிப்ரவரி", "மார்ச்", "ஏப்ரல்", "மே", "ஜூன்", "ஜூலை", "ஆகஸ்ட்", "செப்டம்பர்", "அக்டோபர்", "நவம்பர்", "டிசம்பர்"],
  te: ["జనవరి", "ఫిబ్రవరి", "మార్చి", "ఏప్రిల్", "మే", "జూన్", "జూలై", "ఆగస్టు", "సెప్టెంబర్", "అక్టోబర్", "నవంబర్", "డిసెంబర్"],
};
const TODAY_WORD: Record<Lang, string> = { en: "Today", hi: "आज", ta: "இன்று", te: "ఈరోజు" };
const YESTERDAY_WORD: Record<Lang, string> = { en: "Yesterday", hi: "कल", ta: "நேற்று", te: "నిన్న" };

/** Read-backs say just "Today" for today's records; any other day is spoken in full. */
function readbackDate(lang: Lang, iso: string | undefined, today?: string): string {
  return today && iso === today ? TODAY_WORD[lang] : spokenDate(lang, iso, today);
}

/** "13 December", prefixed with "Today,"/"आज," when it is today. */
export function spokenDate(lang: Lang, iso: string | undefined, today?: string): string {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso ?? "";
  const [, m, d] = iso.split("-").map(Number);
  const base = `${d} ${MONTH_NAMES[lang][m - 1]}`;
  if (today && iso === today) return `${TODAY_WORD[lang]}, ${base}`;
  if (today) {
    const t = new Date(`${today}T00:00:00Z`);
    t.setUTCDate(t.getUTCDate() - 1);
    if (t.toISOString().slice(0, 10) === iso) return `${YESTERDAY_WORD[lang]}, ${base}`;
  }
  return base;
}

export const FIELD_LABELS: Record<Lang, Partial<Record<FieldKey | "change", string>>> = {
  en: {
    date: "date", attendance: "attendance", hotMeals: "hot meals", thrDistributed: "take-home ration packets",
    beneficiaryName: "name", beneficiaryId: "beneficiary", visitDate: "visit date", weightKg: "weight", observations: "observations",
    notes: "notes", name: "name", category: "category", ageMonths: "age", sex: "boy or girl", guardianName: "mother's or guardian's name", expectedDeliveryDate: "expected delivery date",
  },
  hi: {
    date: "तारीख", attendance: "उपस्थिति", hotMeals: "गरम खाना", thrDistributed: "राशन पैकेट",
    beneficiaryName: "नाम", beneficiaryId: "लाभार्थी", visitDate: "दौरे की तारीख", weightKg: "वज़न", observations: "लक्षण",
    notes: "नोट", name: "नाम", category: "श्रेणी", ageMonths: "उम्र", sex: "लड़का या लड़की", guardianName: "माँ या अभिभावक का नाम", expectedDeliveryDate: "डिलीवरी की तारीख",
  },
  ta: {
    // REVIEW
    date: "தேதி", attendance: "வருகை", hotMeals: "சூடான உணவு", thrDistributed: "ரேஷன் பாக்கெட்",
    beneficiaryName: "பெயர்", beneficiaryId: "பயனாளி", visitDate: "வருகை தேதி", weightKg: "எடை", observations: "அறிகுறிகள்",
    notes: "குறிப்பு", name: "பெயர்", category: "வகை", ageMonths: "வயது", sex: "பையனா பொண்ணா", guardianName: "அம்மா அல்லது பாதுகாவலர் பெயர்", expectedDeliveryDate: "பிரசவ தேதி",
  },
  te: {
    // REVIEW
    date: "తేదీ", attendance: "హాజరు", hotMeals: "వేడి భోజనం", thrDistributed: "రేషన్ ప్యాకెట్లు",
    beneficiaryName: "పేరు", beneficiaryId: "లబ్ధిదారు", visitDate: "సందర్శన తేదీ", weightKg: "బరువు", observations: "లక్షణాలు",
    notes: "నోట్", name: "పేరు", category: "వర్గం", ageMonths: "వయసు", sex: "అబ్బాయా అమ్మాయా", guardianName: "తల్లి లేదా సంరక్షకుల పేరు", expectedDeliveryDate: "ప్రసవ తేదీ",
  },
};

export const OBSERVATION_LABELS: Record<Lang, Record<ObservationCode, string>> = {
  en: {
    fever: "fever", cough: "cough", diarrhoea: "loose motions", vomiting: "vomiting", not_eating: "not eating", swelling: "swelling",
    weakness: "weakness", rash: "rash", missed_checkup: "missed check-up", missed_thr: "missed ration", other_concern: "other concern",
  },
  hi: {
    fever: "बुखार", cough: "खांसी", diarrhoea: "दस्त", vomiting: "उल्टी", not_eating: "खाना नहीं खा रहा", swelling: "सूजन",
    weakness: "कमज़ोरी", rash: "दाने", missed_checkup: "जांच छूटी", missed_thr: "राशन नहीं मिला", other_concern: "अन्य चिंता",
  },
  ta: {
    // REVIEW
    fever: "காய்ச்சல்", cough: "இருமல்", diarrhoea: "வயிற்றுப்போக்கு", vomiting: "வாந்தி", not_eating: "சாப்பிடவில்லை", swelling: "வீக்கம்",
    weakness: "சோர்வு", rash: "தடிப்பு", missed_checkup: "பரிசோதனை தவறியது", missed_thr: "ரேஷன் கிடைக்கவில்லை", other_concern: "மற்ற கவலை",
  },
  te: {
    // REVIEW
    fever: "జ్వరం", cough: "దగ్గు", diarrhoea: "విరేచనాలు", vomiting: "వాంతులు", not_eating: "తినడం లేదు", swelling: "వాపు",
    weakness: "నీరసం", rash: "దద్దుర్లు", missed_checkup: "చెకప్ తప్పింది", missed_thr: "రేషన్ అందలేదు", other_concern: "ఇతర ఆందోళన",
  },
};

const CATEGORY_LABELS: Record<Lang, Record<BeneficiaryCategory, string>> = {
  en: { child: "child", pregnant: "pregnant woman", lactating: "lactating mother" },
  hi: { child: "बच्चा", pregnant: "गर्भवती", lactating: "धात्री माँ" },
  ta: { child: "குழந்தை", pregnant: "கர்ப்பிணி", lactating: "பாலூட்டும் தாய்" }, // REVIEW
  te: { child: "పిల్లలు", pregnant: "గర్భిణీ", lactating: "బాలింత" }, // REVIEW
};

export function ageText(lang: Lang, months: number | undefined): string {
  if (months == null) return "";
  if (months < 24) return { en: `${months} months`, hi: `${months} महीने`, ta: `${months} மாதம்`, te: `${months} నెలలు` }[lang];
  const y = Math.floor(months / 12);
  return { en: `${y} years`, hi: `${y} साल`, ta: `${y} வயது`, te: `${y} సంవత్సరాలు` }[lang];
}

function obsList(lang: Lang, codes: string | number | undefined): string {
  if (!codes) return "";
  const sep = lang === "en" ? ", " : ", ";
  return String(codes)
    .split(",")
    .filter(Boolean)
    .map((c) => OBSERVATION_LABELS[lang][c as ObservationCode] ?? c)
    .join(sep);
}

// ---------------------------------------------------------------------------
// ask_field questions
// ---------------------------------------------------------------------------

const ASK: Record<Lang, Partial<Record<FieldKey | "change", string>>> = {
  en: {
    date: "Which day is this record for?",
    attendance: "How many children came today?",
    hotMeals: "How many children got a hot meal?",
    thrDistributed: "How many take-home ration packets were given?",
    beneficiaryName: "Whose home did you visit? Please say the name.",
    visitDate: "Which day was the visit?",
    weightKg: "What was the weight, in kilos?",
    name: "What is the name?",
    category: "Is this a child, a pregnant woman, or a lactating mother?",
    ageMonths: "How old? Say it in years, or in months for a baby.",
    sex: "Is the child a boy or a girl?",
    guardianName: "What is the mother's or guardian's name?",
    expectedDeliveryDate: "What is the expected delivery date?",
    change: "What should I change? Please tell me.",
  },
  hi: {
    date: "यह किस दिन का रिकॉर्ड है?",
    attendance: "आज कितने बच्चे आए?",
    hotMeals: "कितने बच्चों को गरम खाना मिला?",
    thrDistributed: "कितने राशन पैकेट बाँटे गए?",
    beneficiaryName: "आप किसके घर गईं? नाम बताइए।",
    visitDate: "दौरा किस दिन किया?",
    weightKg: "वज़न कितना था, किलो में?",
    name: "नाम क्या है?",
    category: "बच्चा है, गर्भवती है, या धात्री माँ?",
    ageMonths: "उम्र कितनी है? साल में बताइए, छोटे बच्चे की महीनों में।",
    sex: "बच्चा लड़का है या लड़की?",
    guardianName: "माँ या अभिभावक का नाम क्या है?",
    expectedDeliveryDate: "डिलीवरी की संभावित तारीख क्या है?",
    change: "क्या बदलना है? बताइए।",
  },
  ta: {
    // REVIEW
    date: "இது எந்த நாளுக்கான பதிவு?",
    attendance: "இன்னைக்கு எத்தனை குழந்தைகள் வந்தாங்க?",
    hotMeals: "எத்தனை பேருக்கு சூடான உணவு கொடுத்தீங்க?",
    thrDistributed: "எத்தனை ரேஷன் பாக்கெட் கொடுத்தீங்க?",
    beneficiaryName: "யார் வீட்டுக்கு போனீங்க? பெயர் சொல்லுங்க.",
    visitDate: "எந்த நாள் போனீங்க?",
    weightKg: "எடை எத்தனை கிலோ?",
    name: "பெயர் என்ன?",
    category: "குழந்தையா, கர்ப்பிணியா, இல்ல பாலூட்டும் தாயா?",
    ageMonths: "வயசு என்ன? வருஷத்துல சொல்லுங்க, சின்ன குழந்தைக்கு மாசத்துல.",
    sex: "பையனா, பொண்ணா?",
    guardianName: "அம்மா அல்லது பாதுகாவலர் பெயர் என்ன?",
    expectedDeliveryDate: "பிரசவ தேதி எப்போ?",
    change: "எதை மாத்தணும்? சொல்லுங்க.",
  },
  te: {
    // REVIEW
    date: "ఇది ఏ రోజు నమోదు?",
    attendance: "ఈరోజు ఎంత మంది పిల్లలు వచ్చారు?",
    hotMeals: "ఎంత మందికి వేడి భోజనం ఇచ్చారు?",
    thrDistributed: "ఎన్ని రేషన్ ప్యాకెట్లు ఇచ్చారు?",
    beneficiaryName: "ఎవరి ఇంటికి వెళ్ళారు? పేరు చెప్పండి.",
    visitDate: "ఏ రోజు వెళ్ళారు?",
    weightKg: "బరువు ఎన్ని కిలోలు?",
    name: "పేరు ఏమిటి?",
    category: "పిల్లలా, గర్భిణీనా, లేదా బాలింతనా?",
    ageMonths: "వయసు ఎంత? సంవత్సరాల్లో చెప్పండి, చిన్న బిడ్డకు నెలల్లో.",
    sex: "అబ్బాయా, అమ్మాయా?",
    guardianName: "తల్లి లేదా సంరక్షకుల పేరు ఏమిటి?",
    expectedDeliveryDate: "ప్రసవ తేదీ ఎప్పుడు?",
    change: "ఏమి మార్చాలి? చెప్పండి.",
  },
};

const SEX_LABELS: Record<Lang, Record<"male" | "female", string>> = {
  en: { male: "boy", female: "girl" },
  hi: { male: "लड़का", female: "लड़की" },
  ta: { male: "பையன்", female: "பொண்ணு" }, // REVIEW
  te: { male: "అబ్బాయి", female: "అమ్మాయి" }, // REVIEW
};

const AND: Record<Lang, string> = { en: "and", hi: "और", ta: "மற்றும்", te: "మరియు" };

/** "A, B and C" in the given language ("" for none, the item itself for one). */
export function joinAnd(lang: Lang, items: readonly string[]): string {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} ${AND[lang]} ${items[items.length - 1]}`;
}

/** "attendance, hot meals and ration packets" from a comma-separated list of field keys. */
function fieldList(lang: Lang, keys: unknown): string {
  return joinAnd(lang, String(keys ?? "").split(",").filter(Boolean).map((k) => FIELD_LABELS[lang][k as FieldKey] ?? k));
}

const ASK_ALL: Record<Lang, Record<DraftKindKey, (p: P) => string>> = {
  en: {
    daily_record: () => "Tell me today's attendance, how many got a hot meal, and how many ration packets were given.",
    home_visit: (p) => `Tell me about the visit${p.name ? ` to ${p.name}` : ""}: the weight if you measured it, and anything you noticed. Or say "nothing else".`,
    register_beneficiary: () => "Tell me about the new person: name, child, pregnant or lactating mother, age, and the mother's or guardian's name.",
  },
  hi: {
    daily_record: () => "आज की हाज़िरी, कितनों को गरम खाना मिला, और कितने राशन पैकेट बाँटे — एक साथ बता दीजिए।",
    home_visit: (p) => `${p.name ? `${p.name} के ` : ""}दौरे के बारे में बताइए: वज़न लिया हो तो वज़न, और कुछ ध्यान दिया हो तो वह। नहीं तो "बस इतना" बोलिए।`,
    register_beneficiary: () => "नए व्यक्ति के बारे में बताइए: नाम, बच्चा है, गर्भवती या धात्री माँ, उम्र, और माँ या अभिभावक का नाम।",
  },
  ta: {
    // REVIEW
    daily_record: () => "இன்னைக்கு வருகை, எத்தனை பேருக்கு சூடான உணவு, எத்தனை ரேஷன் பாக்கெட் — எல்லாம் சேர்த்து சொல்லுங்க.",
    home_visit: (p) => `${p.name ? `${p.name} ` : ""}வருகை பற்றி சொல்லுங்க: எடை பார்த்திருந்தா எடை, கவனிச்சது ஏதாவது. இல்லன்னா "அவ்வளவுதான்" சொல்லுங்க.`,
    register_beneficiary: () => "புதிய நபர் பற்றி சொல்லுங்க: பெயர், குழந்தையா கர்ப்பிணியா பாலூட்டும் தாயா, வயசு, அம்மா அல்லது பாதுகாவலர் பெயர்.",
  },
  te: {
    // REVIEW
    daily_record: () => "ఈరోజు హాజరు, ఎంత మందికి వేడి భోజనం, ఎన్ని రేషన్ ప్యాకెట్లు — అన్నీ కలిపి చెప్పండి.",
    home_visit: (p) => `${p.name ? `${p.name} ` : ""}సందర్శన గురించి చెప్పండి: బరువు చూసి ఉంటే బరువు, ఏమైనా గమనించి ఉంటే అది. లేకపోతే "అంతే" అనండి.`,
    register_beneficiary: () => "కొత్త వ్యక్తి గురించి చెప్పండి: పేరు, పిల్లలా గర్భిణీనా బాలింతనా, వయసు, తల్లి లేదా సంరక్షకుల పేరు.",
  },
};
type DraftKindKey = "daily_record" | "home_visit" | "register_beneficiary";

const label = (lang: Lang, f: unknown) => FIELD_LABELS[lang][f as FieldKey] ?? String(f ?? "");
const opt = (v: unknown, s: string) => (v !== undefined && v !== null && v !== "" ? s : "");

// ---------------------------------------------------------------------------
// Copy
// ---------------------------------------------------------------------------

const COPY: Record<Lang, Copy> = {
  en: {
    ask_intent: () => "Hello! What would you like to record? Attendance, a home visit, or a new registration?",
    ask_field: (p) => ASK.en[p.field as FieldKey] ?? `Please tell me the ${label("en", p.field)}.`,
    conflict_meals_attendance: (p) =>
      `You said ${p.hotMeals} hot meals, but attendance is ${p.attendance}. Meals can't be more than attendance. How many children got a hot meal?`,
    invalid_value: (p) => `I heard ${p.value} for ${label("en", p.field)}. That doesn't look right. Please say it again.`,
    disambiguate: (p) => `I found more than one ${p.name ?? "match"}: ${p.options}. Which one?`,
    choose_due: (p) => `${p.name ? `I couldn't find ${p.name}. ` : ""}Visits due: ${p.options}. Which one?`,
    no_beneficiary_match: (p) => `I couldn't find ${p.name} in your list. Please say the name again.`,
    readback_daily: (p) =>
      `${p.dateText}: attendance ${p.attendance}, hot meals ${p.hotMeals}${opt(p.thr, `, take-home ration ${p.thr} packets`)}. Is this correct?`,
    readback_visit: (p) =>
      `Home visit to ${p.name}, ID ${p.displayId}, ${p.dateText}.${opt(p.weight, ` Weight ${p.weight} kg.`)}${opt(p.observations, ` Reported: ${obsList("en", p.observations)}.`)}${opt(p.absent, ` Not present: ${obsList("en", p.absent)}.`)} Is this correct?`,
    readback_registration: (p) =>
      `New registration: ${p.name}${opt(p.categoryText, `, ${p.categoryText}`)}${opt(p.sexText, `, ${p.sexText}`)}${opt(p.ageText, `, ${p.ageText}`)}${opt(p.guardianName, `, guardian ${p.guardianName}`)}${opt(p.eddText, `, expected delivery ${p.eddText}`)}. Is this correct?`,
    confirm_question: () => "Is this correct? Say yes to save, or tell me what to change.",
    saved: () => "Saved. Thank you!",
    saved_offline: () => "Saved on this phone. It will sync when the internet is back.",
    cancelled: () => "Okay, cancelled. Nothing was saved.",
    not_understood: () => "Sorry, I didn't understand that.",
    repeat_please: () => "Sorry, I couldn't hear that clearly. Please say it again.",
    still_there: () => "Are you still there?",
    paused: () => "I've paused. I'm keeping your draft. Say resume when you're ready.",
    offer_guided: () => "Let's go step by step. I'll ask one thing at a time.",
    correction_applied: (p) => `Okay, changed ${label("en", p.field)} to ${p.value}.`,
    confirm_ambiguous: () => "Please say yes to save, or tell me what to change.",
    ask_all: (p) => ASK_ALL.en[p.kind as DraftKindKey]?.(p) ?? "",
    ask_missing: (p) => `I still need the ${fieldList("en", p.fields)}.`,
    duplicate_daily: (p) => `A record for ${spokenDate("en", String(p.date), String(p.today) || undefined)} is already saved. You can change it from Records.`,
    briefing: (p) => String(p.text ?? ""),
  },
  hi: {
    ask_intent: () => "नमस्ते! बताइए, क्या दर्ज करना है — हाज़िरी, घर का दौरा, या नया पंजीकरण?",
    ask_field: (p) => ASK.hi[p.field as FieldKey] ?? `कृपया ${label("hi", p.field)} बताइए।`,
    conflict_meals_attendance: (p) =>
      `आपने गरम खाना ${p.hotMeals} बताया, पर उपस्थिति ${p.attendance} है। खाना उपस्थिति से ज़्यादा नहीं हो सकता। कितने बच्चों को गरम खाना मिला?`,
    invalid_value: (p) => `${label("hi", p.field)} ${p.value} सुनाई दिया। यह सही नहीं लग रहा। कृपया फिर से बताइए।`,
    disambiguate: (p) => `${p.name ?? "इस नाम"} के एक से ज़्यादा लाभार्थी हैं: ${p.options}। कौन सी?`,
    choose_due: (p) => `${p.name ? `${p.name} सूची में नहीं मिला। ` : ""}बाकी दौरे: ${p.options}। कौन सा?`,
    no_beneficiary_match: (p) => `${p.name} आपकी सूची में नहीं मिला। कृपया नाम फिर से बताइए।`,
    readback_daily: (p) =>
      `${p.dateText} — उपस्थिति ${p.attendance}, गरम खाना ${p.hotMeals}${opt(p.thr, `, राशन पैकेट ${p.thr}`)}। क्या यह सही है?`,
    readback_visit: (p) =>
      `${p.name} (आईडी ${p.displayId}) के घर का दौरा, ${p.dateText}।${opt(p.weight, ` वज़न ${p.weight} किलो।`)}${opt(p.observations, ` बताया गया: ${obsList("hi", p.observations)}।`)}${opt(p.absent, ` नहीं है: ${obsList("hi", p.absent)}।`)} क्या यह सही है?`,
    readback_registration: (p) =>
      `नया पंजीकरण: ${p.name}${opt(p.categoryText, `, ${p.categoryText}`)}${opt(p.sexText, `, ${p.sexText}`)}${opt(p.ageText, `, ${p.ageText}`)}${opt(p.guardianName, `, अभिभावक ${p.guardianName}`)}${opt(p.eddText, `, डिलीवरी ${p.eddText}`)}। क्या यह सही है?`,
    confirm_question: () => "क्या यह सही है? सेव करने के लिए हाँ बोलिए, या बताइए क्या बदलना है।",
    saved: () => "सेव हो गया। धन्यवाद!",
    saved_offline: () => "फ़ोन में सेव हो गया। इंटरनेट आने पर अपने आप भेज दिया जाएगा।",
    cancelled: () => "ठीक है, रद्द कर दिया। कुछ सेव नहीं हुआ।",
    not_understood: () => "माफ़ कीजिए, मैं समझ नहीं पाई।",
    repeat_please: () => "माफ़ कीजिए, साफ़ सुनाई नहीं दिया। कृपया फिर से बोलिए।",
    still_there: () => "क्या आप वहाँ हैं?",
    paused: () => "मैंने रोक दिया है। आपका ड्राफ्ट सुरक्षित है। तैयार हों तो 'जारी रखो' बोलिए।",
    offer_guided: () => "चलिए एक-एक करके करते हैं। मैं एक बार में एक ही बात पूछूँगी।",
    correction_applied: (p) => `ठीक है, ${label("hi", p.field)} ${p.value} कर दिया।`,
    confirm_ambiguous: () => "सेव करने के लिए हाँ बोलिए, या बताइए क्या बदलना है।",
    ask_all: (p) => ASK_ALL.hi[p.kind as DraftKindKey]?.(p) ?? "",
    ask_missing: (p) => `अभी ${fieldList("hi", p.fields)} बताना बाकी है।`,
    duplicate_daily: (p) => `${spokenDate("hi", String(p.date), String(p.today) || undefined)} का रिकॉर्ड पहले से सेव है। बदलना हो तो रिकॉर्ड में जाकर बदलिए।`,
    briefing: (p) => String(p.text ?? ""),
  },
  ta: {
    // REVIEW (all Tamil copy)
    ask_intent: () => "வணக்கம்! என்ன பதிவு செய்யணும் — வருகை, வீட்டு வருகை, இல்ல புதிய பதிவு?",
    ask_field: (p) => ASK.ta[p.field as FieldKey] ?? `${label("ta", p.field)} சொல்லுங்க.`,
    conflict_meals_attendance: (p) =>
      `சூடான உணவு ${p.hotMeals} பேருக்குன்னு சொன்னீங்க, ஆனா வருகை ${p.attendance} தான். உணவு வருகையை விட அதிகமா இருக்க முடியாது. எத்தனை பேருக்கு உணவு கொடுத்தீங்க?`,
    invalid_value: (p) => `${label("ta", p.field)} ${p.value} என்று கேட்டது. இது சரியா தெரியல. மறுபடி சொல்லுங்க.`,
    disambiguate: (p) => `${p.name ?? "இந்த பெயர்"} என்ற பெயரில் ஒன்றுக்கு மேல் இருக்காங்க: ${p.options}. எந்த ஒருவர்?`,
    choose_due: (p) => `${p.name ? `${p.name} பட்டியலில் இல்லை. ` : ""}பாக்கி வருகைகள்: ${p.options}. எது?`,
    no_beneficiary_match: (p) => `${p.name} உங்க பட்டியலில் இல்லை. பெயரை மறுபடி சொல்லுங்க.`,
    readback_daily: (p) =>
      `${p.dateText} — வருகை ${p.attendance}, சூடான உணவு ${p.hotMeals}${opt(p.thr, `, ரேஷன் பாக்கெட் ${p.thr}`)}. இது சரியா?`,
    readback_visit: (p) =>
      `${p.name} (ஐடி ${p.displayId}) வீட்டு வருகை, ${p.dateText}.${opt(p.weight, ` எடை ${p.weight} கிலோ.`)}${opt(p.observations, ` சொன்னது: ${obsList("ta", p.observations)}.`)}${opt(p.absent, ` இல்லாதது: ${obsList("ta", p.absent)}.`)} இது சரியா?`,
    readback_registration: (p) =>
      `புதிய பதிவு: ${p.name}${opt(p.categoryText, `, ${p.categoryText}`)}${opt(p.sexText, `, ${p.sexText}`)}${opt(p.ageText, `, ${p.ageText}`)}${opt(p.guardianName, `, பாதுகாவலர் ${p.guardianName}`)}${opt(p.eddText, `, பிரசவ தேதி ${p.eddText}`)}. இது சரியா?`,
    confirm_question: () => "இது சரியா? சேமிக்க 'ஆமா' சொல்லுங்க, இல்லன்னா எதை மாத்தணும்னு சொல்லுங்க.",
    saved: () => "சேமிச்சாச்சு. நன்றி!",
    saved_offline: () => "இந்த போன்ல சேமிச்சாச்சு. இணையம் வந்ததும் அனுப்பப்படும்.",
    cancelled: () => "சரி, ரத்து செய்தாச்சு. எதுவும் சேமிக்கல.",
    not_understood: () => "மன்னிக்கவும், புரியல.",
    repeat_please: () => "மன்னிக்கவும், சரியா கேட்கல. மறுபடி சொல்லுங்க.",
    still_there: () => "நீங்க இருக்கீங்களா?",
    paused: () => "நிறுத்தி வச்சிருக்கேன். உங்க பதிவு பத்திரமா இருக்கு. தயாரானதும் 'தொடரு' சொல்லுங்க.",
    offer_guided: () => "ஒவ்வொண்ணா பண்ணலாம். ஒரு நேரத்துல ஒரு கேள்வி கேட்கிறேன்.",
    correction_applied: (p) => `சரி, ${label("ta", p.field)} ${p.value} ஆக மாத்திட்டேன்.`,
    confirm_ambiguous: () => "சேமிக்க 'ஆமா' சொல்லுங்க, இல்லன்னா எதை மாத்தணும்னு சொல்லுங்க.",
    ask_all: (p) => ASK_ALL.ta[p.kind as DraftKindKey]?.(p) ?? "",
    ask_missing: (p) => `இன்னும் ${fieldList("ta", p.fields)} சொல்லணும்.`,
    duplicate_daily: (p) => `${spokenDate("ta", String(p.date), String(p.today) || undefined)} பதிவு ஏற்கனவே சேமிச்சாச்சு. மாத்தணும்னா பதிவுகள்ல மாத்துங்க.`,
    briefing: (p) => String(p.text ?? ""),
  },
  te: {
    // REVIEW (all Telugu copy)
    ask_intent: () => "నమస్తే! ఏమి నమోదు చేయాలి — హాజరు, ఇంటి సందర్శన, లేదా కొత్త నమోదు?",
    ask_field: (p) => ASK.te[p.field as FieldKey] ?? `${label("te", p.field)} చెప్పండి.`,
    conflict_meals_attendance: (p) =>
      `వేడి భోజనం ${p.hotMeals} మందికి అన్నారు, కానీ హాజరు ${p.attendance} మాత్రమే. భోజనం హాజరు కంటే ఎక్కువ ఉండకూడదు. ఎంత మందికి భోజనం ఇచ్చారు?`,
    invalid_value: (p) => `${label("te", p.field)} ${p.value} అని వినిపించింది. ఇది సరిగ్గా లేదు అనిపిస్తోంది. మళ్ళీ చెప్పండి.`,
    disambiguate: (p) => `${p.name ?? "ఈ పేరు"} పేరుతో ఒకరి కంటే ఎక్కువ మంది ఉన్నారు: ${p.options}. ఎవరు?`,
    choose_due: (p) => `${p.name ? `${p.name} జాబితాలో లేరు. ` : ""}మిగిలిన సందర్శనలు: ${p.options}. ఏది?`,
    no_beneficiary_match: (p) => `${p.name} మీ జాబితాలో లేరు. పేరు మళ్ళీ చెప్పండి.`,
    readback_daily: (p) =>
      `${p.dateText} — హాజరు ${p.attendance}, వేడి భోజనం ${p.hotMeals}${opt(p.thr, `, రేషన్ ప్యాకెట్లు ${p.thr}`)}. ఇది సరైనదేనా?`,
    readback_visit: (p) =>
      `${p.name} (ఐడి ${p.displayId}) ఇంటి సందర్శన, ${p.dateText}.${opt(p.weight, ` బరువు ${p.weight} కిలోలు.`)}${opt(p.observations, ` చెప్పినవి: ${obsList("te", p.observations)}.`)}${opt(p.absent, ` లేనివి: ${obsList("te", p.absent)}.`)} ఇది సరైనదేనా?`,
    readback_registration: (p) =>
      `కొత్త నమోదు: ${p.name}${opt(p.categoryText, `, ${p.categoryText}`)}${opt(p.sexText, `, ${p.sexText}`)}${opt(p.ageText, `, ${p.ageText}`)}${opt(p.guardianName, `, సంరక్షకులు ${p.guardianName}`)}${opt(p.eddText, `, ప్రసవ తేదీ ${p.eddText}`)}. ఇది సరైనదేనా?`,
    confirm_question: () => "ఇది సరైనదేనా? సేవ్ చేయడానికి 'అవును' అనండి, లేదా ఏమి మార్చాలో చెప్పండి.",
    saved: () => "సేవ్ అయింది. ధన్యవాదాలు!",
    saved_offline: () => "ఈ ఫోన్‌లో సేవ్ అయింది. ఇంటర్నెట్ వచ్చాక పంపబడుతుంది.",
    cancelled: () => "సరే, రద్దు చేశాను. ఏదీ సేవ్ కాలేదు.",
    not_understood: () => "క్షమించండి, అర్థం కాలేదు.",
    repeat_please: () => "క్షమించండి, సరిగ్గా వినిపించలేదు. మళ్ళీ చెప్పండి.",
    still_there: () => "మీరు ఉన్నారా?",
    paused: () => "ఆపాను. మీ డ్రాఫ్ట్ సురక్షితంగా ఉంది. సిద్ధమైనప్పుడు 'కొనసాగించు' అనండి.",
    offer_guided: () => "ఒక్కొక్కటిగా చేద్దాం. ఒకసారి ఒక ప్రశ్న మాత్రమే అడుగుతాను.",
    correction_applied: (p) => `సరే, ${label("te", p.field)} ${p.value} గా మార్చాను.`,
    confirm_ambiguous: () => "సేవ్ చేయడానికి 'అవును' అనండి, లేదా ఏమి మార్చాలో చెప్పండి.",
    ask_all: (p) => ASK_ALL.te[p.kind as DraftKindKey]?.(p) ?? "",
    ask_missing: (p) => `ఇంకా ${fieldList("te", p.fields)} చెప్పాలి.`,
    duplicate_daily: (p) => `${spokenDate("te", String(p.date), String(p.today) || undefined)} నమోదు ఇప్పటికే సేవ్ అయింది. మార్చాలంటే రికార్డుల్లో మార్చండి.`,
    briefing: (p) => String(p.text ?? ""),
  },
};

export function renderPrompt(lang: Lang, prompt: Prompt): string {
  const copy = COPY[lang] ?? COPY.en;
  const fn = copy[prompt.key] ?? COPY.en[prompt.key];
  return fn ? fn(prompt.params ?? {}, lang) : prompt.key;
}

// ---------------------------------------------------------------------------
// Read-back builders. Each Prompt carries every value the worker must confirm.
// ---------------------------------------------------------------------------

export function readbackDaily(lang: Lang, f: DailyRecordFields, today?: string): Prompt {
  const params: Record<string, string | number> = {
    attendance: f.attendance ?? "",
    hotMeals: f.hotMeals ?? "",
    date: f.date ?? "",
    dateText: readbackDate(lang, f.date, today),
  };
  if (f.thrDistributed != null) params.thr = f.thrDistributed;
  return { key: "readback_daily", params };
}

export function readbackVisit(
  lang: Lang,
  f: HomeVisitFields,
  beneficiary: Pick<BeneficiaryCandidate, "name" | "displayId"> | undefined,
  today?: string,
): Prompt {
  const obs: Observation[] = f.observations ?? [];
  const params: Record<string, string | number> = {
    name: beneficiary?.name ?? f.beneficiaryName ?? "",
    displayId: beneficiary?.displayId ?? "",
    date: f.visitDate ?? "",
    dateText: readbackDate(lang, f.visitDate, today),
  };
  if (f.weightKg != null) params.weight = f.weightKg;
  const reported = [...new Set(obs.filter((o) => !o.negated).map((o) => o.code))];
  const absent = [...new Set(obs.filter((o) => o.negated).map((o) => o.code))];
  if (reported.length) params.observations = reported.join(",");
  if (absent.length) params.absent = absent.join(",");
  return { key: "readback_visit", params };
}

export function readbackRegistration(lang: Lang, f: RegistrationFields): Prompt {
  const params: Record<string, string | number> = {
    name: f.name ?? "",
    category: f.category ?? "",
    categoryText: f.category ? CATEGORY_LABELS[lang][f.category] : "",
  };
  if (f.sex && f.category === "child") {
    params.sex = f.sex;
    params.sexText = SEX_LABELS[lang][f.sex];
  }
  if (f.ageMonths != null) {
    params.ageMonths = f.ageMonths;
    params.ageText = ageText(lang, f.ageMonths);
  }
  if (f.guardianName) params.guardianName = f.guardianName;
  if (f.expectedDeliveryDate) {
    params.expectedDeliveryDate = f.expectedDeliveryDate;
    params.eddText = spokenDate(lang, f.expectedDeliveryDate);
  }
  return { key: "readback_registration", params };
}

/** Pre-rendered option list for the disambiguate prompt. */
export function disambiguationOptions(lang: Lang, candidates: BeneficiaryCandidate[]): string {
  const ord: Record<Lang, string[]> = {
    en: ["first", "second", "third", "fourth", "fifth"],
    hi: ["पहली", "दूसरी", "तीसरी", "चौथी", "पाँचवीं"],
    ta: ["முதல்", "இரண்டாவது", "மூன்றாவது", "நான்காவது", "ஐந்தாவது"], // REVIEW
    te: ["మొదటి", "రెండో", "మూడో", "నాలుగో", "ఐదో"], // REVIEW
  };
  return candidates
    .map((c, i) => {
      const bits = [c.name, ageText(lang, c.ageMonths), c.guardianName ? `(${c.guardianName})` : "", c.displayId].filter(Boolean);
      return `${ord[lang][i] ?? i + 1}: ${bits.join(", ")}`;
    })
    .join("; ");
}

// ---------------------------------------------------------------------------
// Briefing
// ---------------------------------------------------------------------------

export interface BriefingSummary {
  visitsDue: number;
  followUps: number;
  dailyPending: boolean | number;
  overdue: number;
  names: string[];
}

export function briefing(lang: Lang, s: BriefingSummary): string {
  const names = s.names.slice(0, 3);
  const pending = typeof s.dailyPending === "number" ? s.dailyPending > 0 : s.dailyPending;
  const parts: string[] = [];
  if (lang === "en") {
    parts.push(`Today you have ${s.visitsDue} home visit${s.visitsDue === 1 ? "" : "s"} and ${s.followUps} follow-up${s.followUps === 1 ? "" : "s"}.`);
    if (s.overdue) parts.push(`${s.overdue} ${s.overdue === 1 ? "is" : "are"} overdue.`);
    if (pending) parts.push("Today's attendance record is still pending.");
    if (names.length) parts.push(`Start with ${names.join(", ")}.`);
    if (!s.visitsDue && !s.followUps && !pending) return "Nothing is pending today. Well done!";
  } else if (lang === "hi") {
    parts.push(`आज ${s.visitsDue} घर के दौरे और ${s.followUps} फॉलो-अप हैं।`);
    if (s.overdue) parts.push(`${s.overdue} काम देर से चल रहे हैं।`);
    if (pending) parts.push("आज की हाज़िरी अभी दर्ज नहीं हुई है।");
    if (names.length) parts.push(`${names.join(", ")} से शुरू कीजिए।`);
    if (!s.visitsDue && !s.followUps && !pending) return "आज कुछ भी बाकी नहीं है। बहुत बढ़िया!";
  } else if (lang === "ta") {
    // REVIEW
    parts.push(`இன்னைக்கு ${s.visitsDue} வீட்டு வருகை, ${s.followUps} பின்தொடர்தல் இருக்கு.`);
    if (s.overdue) parts.push(`${s.overdue} தாமதமா இருக்கு.`);
    if (pending) parts.push("இன்றைய வருகை பதிவு இன்னும் செய்யல.");
    if (names.length) parts.push(`${names.join(", ")} கிட்ட இருந்து ஆரம்பிங்க.`);
    if (!s.visitsDue && !s.followUps && !pending) return "இன்னைக்கு எதுவும் பாக்கி இல்ல. நல்லது!";
  } else {
    // REVIEW
    parts.push(`ఈరోజు ${s.visitsDue} ఇంటి సందర్శనలు, ${s.followUps} ఫాలో-అప్‌లు ఉన్నాయి.`);
    if (s.overdue) parts.push(`${s.overdue} ఆలస్యమయ్యాయి.`);
    if (pending) parts.push("ఈరోజు హాజరు ఇంకా నమోదు చేయలేదు.");
    if (names.length) parts.push(`${names.join(", ")} తో మొదలుపెట్టండి.`);
    if (!s.visitsDue && !s.followUps && !pending) return "ఈరోజు ఏమీ పెండింగ్ లేదు. బాగుంది!";
  }
  return parts.join(" ");
}

export function briefingPrompt(lang: Lang, s: BriefingSummary): Prompt {
  return { key: "briefing", params: { text: briefing(lang, s) } };
}
