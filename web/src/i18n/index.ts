/** Prompts and labels in Tamil, Hindi, Telugu and English. Spoken prompts are kept short. */
import type { AnyField, BeneficiaryType, Lang, RecordType } from '../types';
import { APP, type AppStrings } from './app';

export interface Strings {
  langName: string;
  speechLang: string; // BCP-47 tag for recognition and synthesis
  daily: string;
  visit: string;
  records: string;
  tapToSpeak: string;
  listening: string;
  understanding: string;
  playSample: string;
  typeInstead: string;
  dictationHint: string;
  useText: string;
  yesSave: string;
  changeByVoice: string;
  cancel: string;
  newRecord: string;
  savedOnPhone: string;
  syncedSim: string;
  sync: string;
  offline: string;
  online: string;
  notSaid: string;
  waiting: string;
  initial: Record<RecordType, string>;
  couldntHear: string;
  guidedIntro: string;
  ask: Partial<Record<AnyField, string>>;
  didYouSay: (a: number, b: number) => string;
  hotGtAtt: (hot: number, att: number) => string;
  implausible: (field: string, value: number) => string;
  isCorrect: string;
  sayYesOrChange: string;
  whichField: string;
  saved: string;
  flagged: string;
  labels: Record<AnyField, string>;
  types: Record<BeneficiaryType, string>;
  kg: string;
  noVoice: string;
}

const en: Strings = {
  langName: 'English',
  speechLang: 'en-IN',
  daily: 'Daily record',
  visit: 'Home visit',
  records: 'Records',
  tapToSpeak: 'Tap to speak',
  listening: 'Listening…',
  understanding: 'Understanding…',
  playSample: 'Play sample',
  typeInstead: 'Type or dictate instead',
  dictationHint: 'Tap here, then speak with your dictation app (for example Wispr Flow) or type.',
  useText: 'Use this text',
  yesSave: 'Yes, save',
  changeByVoice: 'Change by voice',
  cancel: 'Cancel',
  newRecord: 'New record',
  savedOnPhone: 'Saved on phone',
  syncedSim: 'Synced (simulated)',
  sync: 'Sync',
  offline: 'Offline',
  online: 'Online',
  notSaid: 'Not said',
  waiting: 'Waiting. Tap the microphone when you are ready.',
  initial: {
    daily: 'Tell me about today: attendance, hot meals and take-home ration.',
    visit: 'Tell me about the visit: the name, child or mother, and the weight.',
    person: "Tell me the new person's name, and if it is a child, a pregnant woman or a lactating mother.",
  },
  couldntHear: "I couldn't hear clearly. Please say it again, closer to the phone.",
  guidedIntro: "Let's do it one at a time.",
  ask: {
    attendance: 'How many children came today?',
    hotMeals: 'How many children had the hot meal?',
    thrChildren: 'How many children got take-home ration?',
    thrPregnant: 'How many pregnant women got take-home ration?',
    thrLactating: 'How many lactating mothers got take-home ration?',
    name: 'What is the name?',
    beneficiaryType: 'Is this a child, a pregnant woman, or a lactating mother?',
    weightKg: 'What is the weight in kilos?',
  },
  didYouSay: (a, b) => `Did you say ${a} or ${b}?`,
  hotGtAtt: (hot, att) => `Hot meals is ${hot} but attendance is ${att}. Which is correct? Say, for example, "attendance ${hot}" or "hot meals ${att}".`,
  implausible: (field, v) => `${field} ${v} looks unusual. Please say the ${field.toLowerCase()} again.`,
  isCorrect: 'Is this correct?',
  sayYesOrChange: 'Please say yes, or tell me what to change.',
  whichField: 'What should I change? For example, "change hot meals to 14".',
  saved: 'Saved on phone.',
  flagged: 'Flagged for supervisor review.',
  labels: {
    date: 'Date', attendance: 'Attendance', hotMeals: 'Hot meals',
    thrChildren: 'Take-home ration · children', thrPregnant: 'Take-home ration · pregnant women', thrLactating: 'Take-home ration · lactating mothers',
    name: 'Name', beneficiaryType: 'Type', weightKg: 'Weight', visitDate: 'Visit date', note: 'Note', concerns: 'Reported', registeredOn: 'Registered',
  },
  types: { child: 'Child', pregnant: 'Pregnant woman', lactating: 'Lactating mother' },
  kg: 'kg',
  noVoice: 'This phone has no English voice. Please read the text.',
};

const hi: Strings = {
  ...en,
  langName: 'हिंदी',
  speechLang: 'hi-IN',
  daily: 'रोज़ का रिकॉर्ड',
  visit: 'गृह भेंट',
  records: 'रिकॉर्ड',
  tapToSpeak: 'बोलने के लिए दबाएँ',
  listening: 'सुन रही हूँ…',
  understanding: 'समझ रही हूँ…',
  playSample: 'नमूना चलाएँ',
  typeInstead: 'टाइप या डिक्टेट करें',
  dictationHint: 'यहाँ दबाएँ, फिर अपने डिक्टेशन ऐप (जैसे Wispr Flow) से बोलें या टाइप करें।',
  useText: 'यह लिखा हुआ लें',
  yesSave: 'हाँ, सेव करें',
  changeByVoice: 'बोलकर बदलें',
  cancel: 'रद्द करें',
  newRecord: 'नया रिकॉर्ड',
  savedOnPhone: 'फ़ोन में सेव',
  syncedSim: 'सिंक हुआ (नकली)',
  sync: 'सिंक',
  offline: 'ऑफ़लाइन',
  online: 'ऑनलाइन',
  notSaid: 'नहीं बताया',
  waiting: 'इंतज़ार कर रही हूँ। तैयार हों तो माइक दबाएँ।',
  initial: {
    daily: 'आज के बारे में बताइए: हाज़िरी, गरम खाना और टेक-होम राशन।',
    visit: 'भेंट के बारे में बताइए: नाम, बच्चा या माँ, और वज़न।',
    person: 'नए लाभार्थी का नाम बताइए, और बताइए कि बच्चा है, गर्भवती महिला है या धात्री माँ।',
  },
  couldntHear: 'मुझे साफ़ सुनाई नहीं दिया। फ़ोन के पास आकर फिर से बोलिए।',
  guidedIntro: 'चलिए एक-एक करके करते हैं।',
  ask: {
    attendance: 'आज कितने बच्चे आए?',
    hotMeals: 'कितने बच्चों ने गरम खाना खाया?',
    thrChildren: 'कितने बच्चों को टेक-होम राशन मिला?',
    thrPregnant: 'कितनी गर्भवती महिलाओं को टेक-होम राशन मिला?',
    thrLactating: 'कितनी धात्री माताओं को टेक-होम राशन मिला?',
    name: 'नाम क्या है?',
    beneficiaryType: 'यह बच्चा है, गर्भवती महिला है, या धात्री माँ?',
    weightKg: 'वज़न कितने किलो है?',
  },
  didYouSay: (a, b) => `आपने ${a} कहा या ${b}?`,
  hotGtAtt: (hot, att) => `गरम खाना ${hot} है पर हाज़िरी ${att} है। कौन सा सही है? जैसे बोलिए "हाज़िरी ${hot}" या "गरम खाना ${att}"।`,
  implausible: (field, v) => `${field} ${v} सही नहीं लग रहा। कृपया ${field} फिर से बोलिए।`,
  isCorrect: 'क्या यह सही है?',
  sayYesOrChange: 'हाँ बोलिए, या बताइए क्या बदलना है।',
  whichField: 'क्या बदलना है? जैसे, "गरम खाना 14 कर दो"।',
  saved: 'फ़ोन में सेव हो गया।',
  flagged: 'सुपरवाइज़र की जाँच के लिए चिह्नित।',
  labels: {
    date: 'तारीख', attendance: 'हाज़िरी', hotMeals: 'गरम खाना',
    thrChildren: 'टेक-होम राशन · बच्चे', thrPregnant: 'टेक-होम राशन · गर्भवती महिलाएँ', thrLactating: 'टेक-होम राशन · धात्री माताएँ',
    name: 'नाम', beneficiaryType: 'प्रकार', weightKg: 'वज़न', visitDate: 'भेंट की तारीख', note: 'नोट', concerns: 'बताया गया', registeredOn: 'पंजीकरण',
  },
  types: { child: 'बच्चा', pregnant: 'गर्भवती महिला', lactating: 'धात्री माँ' },
  kg: 'किलो',
  noVoice: 'इस फ़ोन में हिंदी आवाज़ नहीं है। कृपया लिखा हुआ पढ़ें।',
};

const ta: Strings = {
  ...en,
  langName: 'தமிழ்',
  speechLang: 'ta-IN',
  daily: 'தினசரி பதிவு',
  visit: 'வீட்டு வருகை',
  records: 'பதிவுகள்',
  tapToSpeak: 'பேச அழுத்தவும்',
  listening: 'கேட்கிறேன்…',
  understanding: 'புரிந்துகொள்கிறேன்…',
  playSample: 'மாதிரி இயக்கு',
  typeInstead: 'தட்டச்சு அல்லது டிக்டேட் செய்யவும்',
  dictationHint: 'இங்கே அழுத்தி, உங்கள் டிக்டேஷன் செயலியில் (உதா. Wispr Flow) பேசவும் அல்லது தட்டச்சு செய்யவும்.',
  useText: 'இந்த உரையைப் பயன்படுத்து',
  yesSave: 'ஆமா, சேமி',
  changeByVoice: 'குரலில் மாற்று',
  cancel: 'ரத்து',
  newRecord: 'புதிய பதிவு',
  savedOnPhone: 'போனில் சேமிக்கப்பட்டது',
  syncedSim: 'ஒத்திசைந்தது (மாதிரி)',
  sync: 'ஒத்திசை',
  offline: 'ஆஃப்லைன்',
  online: 'ஆன்லைன்',
  notSaid: 'சொல்லவில்லை',
  waiting: 'காத்திருக்கிறேன். தயாரானதும் மைக்கை அழுத்தவும்.',
  initial: {
    daily: 'இன்றைய விவரம் சொல்லுங்கள்: வருகை, சூடான உணவு, வீட்டுக்கு ரேஷன்.',
    visit: 'வருகை பற்றி சொல்லுங்கள்: பெயர், குழந்தையா தாயா, எடை.',
    person: 'புதியவரின் பெயர் சொல்லுங்கள், குழந்தையா, கர்ப்பிணியா, பாலூட்டும் தாயா என்றும் சொல்லுங்கள்.',
  },
  couldntHear: 'சரியாகக் கேட்கவில்லை. போனுக்கு அருகில் வந்து மீண்டும் சொல்லுங்கள்.',
  guidedIntro: 'ஒவ்வொன்றாகச் செய்வோம்.',
  ask: {
    attendance: 'இன்று எத்தனை குழந்தைகள் வந்தனர்?',
    hotMeals: 'எத்தனை குழந்தைகள் சூடான உணவு சாப்பிட்டனர்?',
    thrChildren: 'எத்தனை குழந்தைகளுக்கு வீட்டுக்கு ரேஷன் கொடுத்தீர்கள்?',
    thrPregnant: 'எத்தனை கர்ப்பிணிகளுக்கு ரேஷன் கொடுத்தீர்கள்?',
    thrLactating: 'எத்தனை பாலூட்டும் தாய்மார்களுக்கு ரேஷன் கொடுத்தீர்கள்?',
    name: 'பெயர் என்ன?',
    beneficiaryType: 'குழந்தையா, கர்ப்பிணியா, பாலூட்டும் தாயா?',
    weightKg: 'எடை எத்தனை கிலோ?',
  },
  didYouSay: (a, b) => `நீங்கள் ${a} சொன்னீர்களா, ${b} சொன்னீர்களா?`,
  hotGtAtt: (hot, att) => `சூடான உணவு ${hot}, ஆனால் வருகை ${att}. எது சரி? உதாரணமாக "வருகை ${hot}" அல்லது "சூடான உணவு ${att}" என்று சொல்லுங்கள்.`,
  implausible: (field, v) => `${field} ${v} சரியாகத் தெரியவில்லை. ${field} மீண்டும் சொல்லுங்கள்.`,
  isCorrect: 'இது சரியா?',
  sayYesOrChange: 'ஆமா என்று சொல்லுங்கள், அல்லது எதை மாற்ற வேண்டும் என்று சொல்லுங்கள்.',
  whichField: 'எதை மாற்ற வேண்டும்? உதாரணமாக, "சூடான உணவு 14 ஆக மாற்று".',
  saved: 'போனில் சேமிக்கப்பட்டது.',
  flagged: 'மேற்பார்வையாளர் பார்வைக்குக் குறிக்கப்பட்டது.',
  labels: {
    date: 'தேதி', attendance: 'வருகை', hotMeals: 'சூடான உணவு',
    thrChildren: 'வீட்டுக்கு ரேஷன் · குழந்தைகள்', thrPregnant: 'வீட்டுக்கு ரேஷன் · கர்ப்பிணிகள்', thrLactating: 'வீட்டுக்கு ரேஷன் · பாலூட்டும் தாய்மார்கள்',
    name: 'பெயர்', beneficiaryType: 'வகை', weightKg: 'எடை', visitDate: 'வருகை தேதி', note: 'குறிப்பு', concerns: 'சொன்னது', registeredOn: 'பதிவு செய்தது',
  },
  types: { child: 'குழந்தை', pregnant: 'கர்ப்பிணி', lactating: 'பாலூட்டும் தாய்' },
  kg: 'கிலோ',
  noVoice: 'இந்த போனில் தமிழ் குரல் இல்லை. உரையைப் படிக்கவும்.',
};

const te: Strings = {
  ...en,
  langName: 'తెలుగు',
  speechLang: 'te-IN',
  daily: 'రోజువారీ నమోదు',
  visit: 'గృహ సందర్శన',
  records: 'నమోదులు',
  tapToSpeak: 'మాట్లాడటానికి నొక్కండి',
  listening: 'వింటున్నాను…',
  understanding: 'అర్థం చేసుకుంటున్నాను…',
  playSample: 'నమూనా ప్లే చేయండి',
  typeInstead: 'టైప్ లేదా డిక్టేట్ చేయండి',
  dictationHint: 'ఇక్కడ నొక్కి, మీ డిక్టేషన్ యాప్ (ఉదా. Wispr Flow)తో మాట్లాడండి లేదా టైప్ చేయండి.',
  useText: 'ఈ వచనం వాడండి',
  yesSave: 'అవును, సేవ్ చేయండి',
  changeByVoice: 'మాటతో మార్చండి',
  cancel: 'రద్దు',
  newRecord: 'కొత్త నమోదు',
  savedOnPhone: 'ఫోన్‌లో సేవ్ అయింది',
  syncedSim: 'సింక్ అయింది (నమూనా)',
  sync: 'సింక్',
  offline: 'ఆఫ్‌లైన్',
  online: 'ఆన్‌లైన్',
  notSaid: 'చెప్పలేదు',
  waiting: 'వేచి ఉన్నాను. సిద్ధమైనప్పుడు మైక్ నొక్కండి.',
  initial: {
    daily: 'ఈరోజు గురించి చెప్పండి: హాజరు, వేడి భోజనం, టేక్-హోమ్ రేషన్.',
    visit: 'సందర్శన గురించి చెప్పండి: పేరు, పిల్లలా తల్లా, బరువు.',
    person: 'కొత్త వ్యక్తి పేరు చెప్పండి, పిల్లలా, గర్భిణీనా, బాలింతనా అని కూడా చెప్పండి.',
  },
  couldntHear: 'స్పష్టంగా వినబడలేదు. ఫోన్ దగ్గరగా వచ్చి మళ్ళీ చెప్పండి.',
  guidedIntro: 'ఒక్కొక్కటిగా చేద్దాం.',
  ask: {
    attendance: 'ఈరోజు ఎంత మంది పిల్లలు వచ్చారు?',
    hotMeals: 'ఎంత మంది పిల్లలు వేడి భోజనం తిన్నారు?',
    thrChildren: 'ఎంత మంది పిల్లలకు టేక్-హోమ్ రేషన్ ఇచ్చారు?',
    thrPregnant: 'ఎంత మంది గర్భిణీలకు రేషన్ ఇచ్చారు?',
    thrLactating: 'ఎంత మంది బాలింతలకు రేషన్ ఇచ్చారు?',
    name: 'పేరు ఏమిటి?',
    beneficiaryType: 'పిల్లలా, గర్భిణీనా, బాలింతనా?',
    weightKg: 'బరువు ఎన్ని కిలోలు?',
  },
  didYouSay: (a, b) => `మీరు ${a} అన్నారా, ${b} అన్నారా?`,
  hotGtAtt: (hot, att) => `వేడి భోజనం ${hot}, కానీ హాజరు ${att}. ఏది సరైనది? ఉదాహరణకు "హాజరు ${hot}" లేదా "వేడి భోజనం ${att}" అని చెప్పండి.`,
  implausible: (field, v) => `${field} ${v} అసాధారణంగా ఉంది. ${field} మళ్ళీ చెప్పండి.`,
  isCorrect: 'ఇది సరైనదేనా?',
  sayYesOrChange: 'అవును అనండి, లేదా ఏమి మార్చాలో చెప్పండి.',
  whichField: 'ఏమి మార్చాలి? ఉదాహరణకు, "వేడి భోజనం 14 గా మార్చు".',
  saved: 'ఫోన్‌లో సేవ్ అయింది.',
  flagged: 'సూపర్‌వైజర్ సమీక్ష కోసం గుర్తించబడింది.',
  labels: {
    date: 'తేదీ', attendance: 'హాజరు', hotMeals: 'వేడి భోజనం',
    thrChildren: 'టేక్-హోమ్ రేషన్ · పిల్లలు', thrPregnant: 'టేక్-హోమ్ రేషన్ · గర్భిణీలు', thrLactating: 'టేక్-హోమ్ రేషన్ · బాలింతలు',
    name: 'పేరు', beneficiaryType: 'రకం', weightKg: 'బరువు', visitDate: 'సందర్శన తేదీ', note: 'గమనిక', concerns: 'చెప్పినది', registeredOn: 'నమోదు తేదీ',
  },
  types: { child: 'పిల్లలు', pregnant: 'గర్భిణీ', lactating: 'బాలింత' },
  kg: 'కిలో',
  noVoice: 'ఈ ఫోన్‌లో తెలుగు స్వరం లేదు. దయచేసి వచనం చదవండి.',
};

export const STRINGS: Record<Lang, Strings> = { en, hi, ta, te };

export type AllStrings = Strings & AppStrings;
const MERGED = Object.fromEntries((['en', 'hi', 'ta', 'te'] as Lang[]).map((l) => [l, { ...STRINGS[l], ...APP[l] }])) as Record<Lang, AllStrings>;
/** All strings for a language: v1 prompts (this file) + v2 app screens (app.ts). */
export const t = (lang: Lang): AllStrings => MERGED[lang];
