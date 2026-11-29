/** Strings for the v2 app screens (Today, Visits, People, Records, settings). Merged into t() in index.ts. */
import type { Lang } from '../types';

export interface AppStrings {
  nav: { today: string; visits: string; people: string; records: string };
  addPerson: string;
  initialFor: (name: string) => string;
  concernLabels: Record<string, string>;
  // Today
  dailyTask: string;
  notDone: string;
  visitsTaskTitle: string;
  visitsTask: (due: number, done: number) => string;
  flagsTaskTitle: string;
  flagsTask: (open: number, reviewed: number) => string;
  syncTask: (n: number) => string;
  allSynced: string;
  syncNow: string;
  // Visits
  due: string;
  done: string;
  missed: string;
  visitNow: string;
  lastVisit: string;
  never: string;
  scheduleNote: string;
  emptyList: string;
  // People
  searchPeople: string;
  addPersonByVoice: string;
  noPeople: string;
  weightHistory: string;
  noWeights: string;
  visitsCount: (n: number) => string;
  thisMonthDone: string;
  thisMonthDue: string;
  back: string;
  trendNote: string;
  // Records
  all: string;
  flagsTitle: string;
  entrySheet: string;
  entrySheetNote: string;
  copy: string;
  copyAll: string;
  copied: string;
  whatYouSaid: string;
  understood: string;
  reviewedBySupervisor: string;
  syncNote: string;
  sampleHistory: string;
  thr: string;
  offlineQueued: string;
  syncFailed: string;
  // Settings, sample, mic, AI
  settings: string;
  language: string;
  centreName: string;
  workerName: string;
  close: string;
  samplePlaying: string;
  stop: string;
  micUnsupported: string;
  micDenied: string;
  micNetwork: string;
  micOther: string;
  aiReady: string;
  aiKeyNotSet: string;
  aiOffline: string;
  supervisorLink: string;
  flagHint: string;
}

const en: AppStrings = {
  nav: { today: 'Today', visits: 'Visits', people: 'People', records: 'Records' },
  addPerson: 'Add person',
  initialFor: (name) => `Visit for ${name}: tell me the weight and anything you noticed.`,
  concernLabels: {
    'not eating': 'not eating', fever: 'fever', diarrhoea: 'diarrhoea', vomiting: 'vomiting',
    'cough or cold': 'cough or cold', weakness: 'weakness', swelling: 'swelling', bleeding: 'bleeding',
  },
  dailyTask: 'Daily centre record',
  notDone: 'Not done yet',
  visitsTaskTitle: 'Home visits',
  visitsTask: (due, done) => `${due} due · ${done} done this month`,
  flagsTaskTitle: 'Follow-up flags',
  flagsTask: (open, reviewed) => `${open} open · ${reviewed} reviewed`,
  syncTask: (n) => `${n} waiting to sync`,
  allSynced: 'Everything synced',
  syncNow: 'Sync now',
  due: 'Due',
  done: 'Done',
  missed: 'Missed',
  visitNow: 'Visit',
  lastVisit: 'Last visit',
  never: 'No visit yet',
  scheduleNote: 'Simplified rule for this prototype: everyone in your list should get one visit with a weight each month. Missed = no visit last month.',
  emptyList: 'Nobody here.',
  searchPeople: 'Search by name',
  addPersonByVoice: 'Add person by voice',
  noPeople: 'No one yet. Add a person, or save a home visit.',
  weightHistory: 'Weight history',
  noWeights: 'No weights recorded yet.',
  visitsCount: (n) => `${n} ${n === 1 ? 'visit' : 'visits'}`,
  thisMonthDone: 'Visited this month',
  thisMonthDue: 'Visit due this month',
  back: 'Back',
  trendNote: 'Shows recorded weights only. No growth classification.',
  all: 'All',
  flagsTitle: 'Flags',
  entrySheet: 'Entry sheet',
  entrySheetNote: 'Manual copy aid: the values in a fixed order, to type into Poshan Tracker / TN ICDS. Not connected to those apps.',
  copy: 'Copy',
  copyAll: 'Copy all',
  copied: 'Copied',
  whatYouSaid: 'What you said',
  understood: 'What I understood',
  reviewedBySupervisor: 'Reviewed by supervisor',
  syncNote: 'Synced records go to the demo server. Poshan Tracker / TN ICDS are not connected.',
  sampleHistory: 'Sample history (added by Play sample)',
  thr: 'THR',
  offlineQueued: "You're offline. Records will sync when you're back online.",
  syncFailed: "Sync didn't work. Records are safe on the phone; try again later.",
  settings: 'Settings',
  language: 'Language',
  centreName: 'Anganwadi centre',
  workerName: 'Your name',
  close: 'Done',
  samplePlaying: 'Sample is playing',
  stop: 'Stop',
  micUnsupported: 'This browser cannot listen. Use "Type or dictate" below, or Play sample.',
  micDenied: 'The microphone is blocked. Allow it in browser settings, or use "Type or dictate" below.',
  micNetwork: 'Voice recognition needs internet in this browser. Use "Type or dictate" below.',
  micOther: 'Voice input stopped. Use "Type or dictate" below, or try the microphone again.',
  aiReady: 'AI ready',
  aiKeyNotSet: 'AI: key not set · rules',
  aiOffline: 'AI offline · rules',
  supervisorLink: 'Supervisor console',
  flagHint: 'Your supervisor sees flags after you sync.',
};

const hi: AppStrings = {
  nav: { today: 'आज', visits: 'भेंट', people: 'लाभार्थी', records: 'रिकॉर्ड' },
  addPerson: 'नया लाभार्थी',
  initialFor: (name) => `${name} की भेंट: वज़न और जो भी देखा, बताइए।`,
  concernLabels: {
    'not eating': 'खाना नहीं खा रहा', fever: 'बुखार', diarrhoea: 'दस्त', vomiting: 'उल्टी',
    'cough or cold': 'खांसी या जुकाम', weakness: 'कमज़ोरी', swelling: 'सूजन', bleeding: 'खून बहना',
  },
  dailyTask: 'आज का केंद्र रिकॉर्ड',
  notDone: 'अभी बाकी',
  visitsTaskTitle: 'गृह भेंट',
  visitsTask: (due, done) => `इस महीने ${due} बाकी · ${done} पूरी`,
  flagsTaskTitle: 'फ़ॉलो-अप फ़्लैग',
  flagsTask: (open, reviewed) => `${open} खुले · ${reviewed} देखे गए`,
  syncTask: (n) => `${n} सिंक के लिए बाकी`,
  allSynced: 'सब सिंक हो गया',
  syncNow: 'अभी सिंक करें',
  due: 'बाकी',
  done: 'पूरी',
  missed: 'छूटी',
  visitNow: 'भेंट करें',
  lastVisit: 'पिछली भेंट',
  never: 'अभी कोई भेंट नहीं',
  scheduleNote: 'इस प्रोटोटाइप का सरल नियम: आपकी सूची में हर व्यक्ति की हर महीने एक भेंट, वज़न के साथ। छूटी = पिछले महीने भेंट नहीं हुई।',
  emptyList: 'यहाँ कोई नहीं।',
  searchPeople: 'नाम से खोजें',
  addPersonByVoice: 'बोलकर नया लाभार्थी जोड़ें',
  noPeople: 'अभी कोई नहीं। नया लाभार्थी जोड़ें या गृह भेंट सेव करें।',
  weightHistory: 'वज़न का इतिहास',
  noWeights: 'अभी कोई वज़न दर्ज नहीं।',
  visitsCount: (n) => `${n} भेंट`,
  thisMonthDone: 'इस महीने भेंट हो गई',
  thisMonthDue: 'इस महीने भेंट बाकी',
  back: 'वापस',
  trendNote: 'सिर्फ़ दर्ज वज़न दिखाता है। कोई वृद्धि वर्गीकरण नहीं।',
  all: 'सब',
  flagsTitle: 'फ़्लैग',
  entrySheet: 'एंट्री शीट',
  entrySheetNote: 'हाथ से कॉपी करने में मदद: पोषण ट्रैकर / TN ICDS में टाइप करने के लिए मान तय क्रम में। उन ऐप से जुड़ा नहीं।',
  copy: 'कॉपी',
  copyAll: 'सब कॉपी करें',
  copied: 'कॉपी हो गया',
  whatYouSaid: 'आपने क्या कहा',
  understood: 'मैंने क्या समझा',
  reviewedBySupervisor: 'सुपरवाइज़र ने देख लिया',
  syncNote: 'सिंक हुए रिकॉर्ड डेमो सर्वर पर जाते हैं। पोषण ट्रैकर / TN ICDS जुड़े नहीं हैं।',
  sampleHistory: 'नमूना इतिहास (नमूना चलाने से जोड़ा गया)',
  thr: 'राशन',
  offlineQueued: 'आप ऑफ़लाइन हैं। ऑनलाइन होने पर रिकॉर्ड सिंक होंगे।',
  syncFailed: 'सिंक नहीं हुआ। रिकॉर्ड फ़ोन में सुरक्षित हैं; बाद में फिर कोशिश करें।',
  settings: 'सेटिंग्स',
  language: 'भाषा',
  centreName: 'आंगनवाड़ी केंद्र',
  workerName: 'आपका नाम',
  close: 'हो गया',
  samplePlaying: 'नमूना चल रहा है',
  stop: 'रोकें',
  micUnsupported: 'यह ब्राउज़र सुन नहीं सकता। नीचे "टाइप या डिक्टेट करें" या नमूना चलाएँ।',
  micDenied: 'माइक बंद है। ब्राउज़र सेटिंग में अनुमति दें, या नीचे "टाइप या डिक्टेट करें"।',
  micNetwork: 'इस ब्राउज़र में आवाज़ पहचानने के लिए इंटरनेट चाहिए। नीचे "टाइप या डिक्टेट करें"।',
  micOther: 'आवाज़ इनपुट रुक गया। नीचे "टाइप या डिक्टेट करें", या माइक फिर दबाएँ।',
  aiReady: 'AI तैयार',
  aiKeyNotSet: 'AI: key not set · नियम',
  aiOffline: 'AI ऑफ़लाइन · नियम',
  supervisorLink: 'सुपरवाइज़र कंसोल',
  flagHint: 'सिंक करने के बाद सुपरवाइज़र फ़्लैग देखती हैं।',
};

const ta: AppStrings = {
  nav: { today: 'இன்று', visits: 'வருகைகள்', people: 'நபர்கள்', records: 'பதிவுகள்' },
  addPerson: 'புதிய நபர்',
  initialFor: (name) => `${name} வருகை: எடையும், நீங்கள் கவனித்ததையும் சொல்லுங்கள்.`,
  concernLabels: {
    'not eating': 'சாப்பிடவில்லை', fever: 'காய்ச்சல்', diarrhoea: 'வயிற்றுப்போக்கு', vomiting: 'வாந்தி',
    'cough or cold': 'இருமல் அல்லது சளி', weakness: 'சோர்வு', swelling: 'வீக்கம்', bleeding: 'இரத்தப்போக்கு',
  },
  dailyTask: 'இன்றைய மையப் பதிவு',
  notDone: 'இன்னும் செய்யவில்லை',
  visitsTaskTitle: 'வீட்டு வருகைகள்',
  visitsTask: (due, done) => `இந்த மாதம் ${due} நிலுவை · ${done} முடிந்தது`,
  flagsTaskTitle: 'பின்தொடர் குறிப்புகள்',
  flagsTask: (open, reviewed) => `${open} திறந்தவை · ${reviewed} பார்க்கப்பட்டவை`,
  syncTask: (n) => `${n} ஒத்திசைக்கக் காத்திருக்கின்றன`,
  allSynced: 'அனைத்தும் ஒத்திசைந்தன',
  syncNow: 'இப்போது ஒத்திசை',
  due: 'நிலுவை',
  done: 'முடிந்தது',
  missed: 'தவறியது',
  visitNow: 'வருகை',
  lastVisit: 'கடைசி வருகை',
  never: 'இன்னும் வருகை இல்லை',
  scheduleNote: 'இந்த முன்மாதிரியின் எளிய விதி: உங்கள் பட்டியலில் உள்ள ஒவ்வொருவருக்கும் மாதம் ஒரு வருகை, எடையுடன். தவறியது = கடந்த மாதம் வருகை இல்லை.',
  emptyList: 'இங்கே யாரும் இல்லை.',
  searchPeople: 'பெயரால் தேடு',
  addPersonByVoice: 'குரலில் புதிய நபரைச் சேர்',
  noPeople: 'இன்னும் யாரும் இல்லை. புதிய நபரைச் சேர்க்கவும் அல்லது வீட்டு வருகையைச் சேமிக்கவும்.',
  weightHistory: 'எடை வரலாறு',
  noWeights: 'இன்னும் எடை பதிவு இல்லை.',
  visitsCount: (n) => `${n} வருகைகள்`,
  thisMonthDone: 'இந்த மாதம் வருகை முடிந்தது',
  thisMonthDue: 'இந்த மாதம் வருகை நிலுவை',
  back: 'பின்',
  trendNote: 'பதிவான எடைகளை மட்டும் காட்டுகிறது. வளர்ச்சி வகைப்படுத்தல் இல்லை.',
  all: 'அனைத்தும்',
  flagsTitle: 'குறிப்புகள்',
  entrySheet: 'பதிவுத் தாள்',
  entrySheetNote: 'கைமுறை நகல் உதவி: போஷன் டிராக்கர் / TN ICDS-ல் தட்டச்சு செய்ய மதிப்புகள் ஒரே வரிசையில். அந்தச் செயலிகளுடன் இணைக்கப்படவில்லை.',
  copy: 'நகலெடு',
  copyAll: 'அனைத்தையும் நகலெடு',
  copied: 'நகலெடுக்கப்பட்டது',
  whatYouSaid: 'நீங்கள் சொன்னது',
  understood: 'நான் புரிந்துகொண்டது',
  reviewedBySupervisor: 'மேற்பார்வையாளர் பார்த்தார்',
  syncNote: 'ஒத்திசைந்த பதிவுகள் டெமோ சர்வருக்குச் செல்லும். போஷன் டிராக்கர் / TN ICDS இணைக்கப்படவில்லை.',
  sampleHistory: 'மாதிரி வரலாறு (மாதிரி இயக்கியதால் சேர்க்கப்பட்டது)',
  thr: 'ரேஷன்',
  offlineQueued: 'நீங்கள் ஆஃப்லைனில் உள்ளீர்கள். மீண்டும் ஆன்லைன் ஆனதும் ஒத்திசையும்.',
  syncFailed: 'ஒத்திசைவு நடக்கவில்லை. பதிவுகள் போனில் பாதுகாப்பாக உள்ளன; பிறகு முயற்சிக்கவும்.',
  settings: 'அமைப்புகள்',
  language: 'மொழி',
  centreName: 'அங்கன்வாடி மையம்',
  workerName: 'உங்கள் பெயர்',
  close: 'முடிந்தது',
  samplePlaying: 'மாதிரி இயங்குகிறது',
  stop: 'நிறுத்து',
  micUnsupported: 'இந்த உலாவி கேட்க முடியாது. கீழே "தட்டச்சு அல்லது டிக்டேட்" அல்லது மாதிரி இயக்கு.',
  micDenied: 'மைக் தடுக்கப்பட்டுள்ளது. உலாவி அமைப்பில் அனுமதிக்கவும், அல்லது கீழே "தட்டச்சு அல்லது டிக்டேட்".',
  micNetwork: 'இந்த உலாவியில் குரல் அறிதலுக்கு இணையம் தேவை. கீழே "தட்டச்சு அல்லது டிக்டேட்".',
  micOther: 'குரல் உள்ளீடு நின்றது. கீழே "தட்டச்சு அல்லது டிக்டேட்", அல்லது மைக்கை மீண்டும் அழுத்தவும்.',
  aiReady: 'AI தயார்',
  aiKeyNotSet: 'AI: key not set · விதிகள்',
  aiOffline: 'AI ஆஃப்லைன் · விதிகள்',
  supervisorLink: 'மேற்பார்வையாளர் பலகை',
  flagHint: 'ஒத்திசைத்த பிறகு மேற்பார்வையாளர் குறிப்புகளைப் பார்ப்பார்.',
};

const te: AppStrings = {
  nav: { today: 'ఈరోజు', visits: 'సందర్శనలు', people: 'వ్యక్తులు', records: 'నమోదులు' },
  addPerson: 'కొత్త వ్యక్తి',
  initialFor: (name) => `${name} సందర్శన: బరువు, మీరు గమనించినది చెప్పండి.`,
  concernLabels: {
    'not eating': 'తినడం లేదు', fever: 'జ్వరం', diarrhoea: 'విరేచనాలు', vomiting: 'వాంతులు',
    'cough or cold': 'దగ్గు లేదా జలుబు', weakness: 'నీరసం', swelling: 'వాపు', bleeding: 'రక్తస్రావం',
  },
  dailyTask: 'ఈరోజు కేంద్ర నమోదు',
  notDone: 'ఇంకా చేయలేదు',
  visitsTaskTitle: 'గృహ సందర్శనలు',
  visitsTask: (due, done) => `ఈ నెల ${due} మిగిలినవి · ${done} పూర్తి`,
  flagsTaskTitle: 'ఫాలో-అప్ ఫ్లాగ్‌లు',
  flagsTask: (open, reviewed) => `${open} తెరిచినవి · ${reviewed} పరిశీలించినవి`,
  syncTask: (n) => `${n} సింక్ కోసం వేచి ఉన్నాయి`,
  allSynced: 'అన్నీ సింక్ అయ్యాయి',
  syncNow: 'ఇప్పుడు సింక్ చేయండి',
  due: 'మిగిలినవి',
  done: 'పూర్తి',
  missed: 'తప్పినవి',
  visitNow: 'సందర్శించు',
  lastVisit: 'చివరి సందర్శన',
  never: 'ఇంకా సందర్శన లేదు',
  scheduleNote: 'ఈ నమూనాలో సరళమైన నియమం: మీ జాబితాలో ప్రతి ఒక్కరికి నెలకు ఒక సందర్శన, బరువుతో. తప్పినవి = గత నెల సందర్శన లేదు.',
  emptyList: 'ఇక్కడ ఎవరూ లేరు.',
  searchPeople: 'పేరుతో వెతకండి',
  addPersonByVoice: 'మాటతో కొత్త వ్యక్తిని జోడించండి',
  noPeople: 'ఇంకా ఎవరూ లేరు. కొత్త వ్యక్తిని జోడించండి లేదా గృహ సందర్శనను సేవ్ చేయండి.',
  weightHistory: 'బరువు చరిత్ర',
  noWeights: 'ఇంకా బరువు నమోదు కాలేదు.',
  visitsCount: (n) => `${n} సందర్శనలు`,
  thisMonthDone: 'ఈ నెల సందర్శన పూర్తి',
  thisMonthDue: 'ఈ నెల సందర్శన మిగిలి ఉంది',
  back: 'వెనుకకు',
  trendNote: 'నమోదైన బరువులు మాత్రమే చూపిస్తుంది. పెరుగుదల వర్గీకరణ లేదు.',
  all: 'అన్నీ',
  flagsTitle: 'ఫ్లాగ్‌లు',
  entrySheet: 'ఎంట్రీ షీట్',
  entrySheetNote: 'చేతితో కాపీ చేయడానికి సహాయం: పోషణ్ ట్రాకర్ / TN ICDSలో టైప్ చేయడానికి విలువలు ఒకే క్రమంలో. ఆ యాప్‌లతో అనుసంధానం లేదు.',
  copy: 'కాపీ',
  copyAll: 'అన్నీ కాపీ చేయండి',
  copied: 'కాపీ అయింది',
  whatYouSaid: 'మీరు చెప్పినది',
  understood: 'నేను అర్థం చేసుకున్నది',
  reviewedBySupervisor: 'సూపర్‌వైజర్ పరిశీలించారు',
  syncNote: 'సింక్ అయిన నమోదులు డెమో సర్వర్‌కు వెళ్తాయి. పోషణ్ ట్రాకర్ / TN ICDS అనుసంధానం లేదు.',
  sampleHistory: 'నమూనా చరిత్ర (నమూనా ప్లే ద్వారా జోడించబడింది)',
  thr: 'రేషన్',
  offlineQueued: 'మీరు ఆఫ్‌లైన్‌లో ఉన్నారు. మళ్ళీ ఆన్‌లైన్ అయినప్పుడు సింక్ అవుతాయి.',
  syncFailed: 'సింక్ కాలేదు. నమోదులు ఫోన్‌లో సురక్షితంగా ఉన్నాయి; తర్వాత మళ్ళీ ప్రయత్నించండి.',
  settings: 'సెట్టింగ్‌లు',
  language: 'భాష',
  centreName: 'అంగన్‌వాడీ కేంద్రం',
  workerName: 'మీ పేరు',
  close: 'పూర్తి',
  samplePlaying: 'నమూనా ప్లే అవుతోంది',
  stop: 'ఆపు',
  micUnsupported: 'ఈ బ్రౌజర్ వినలేదు. కింద "టైప్ లేదా డిక్టేట్" లేదా నమూనా ప్లే చేయండి.',
  micDenied: 'మైక్ బ్లాక్ అయింది. బ్రౌజర్ సెట్టింగ్‌లో అనుమతించండి, లేదా కింద "టైప్ లేదా డిక్టేట్".',
  micNetwork: 'ఈ బ్రౌజర్‌లో మాట గుర్తింపుకు ఇంటర్నెట్ కావాలి. కింద "టైప్ లేదా డిక్టేట్".',
  micOther: 'మాట ఇన్‌పుట్ ఆగిపోయింది. కింద "టైప్ లేదా డిక్టేట్", లేదా మైక్ మళ్ళీ నొక్కండి.',
  aiReady: 'AI సిద్ధం',
  aiKeyNotSet: 'AI: key not set · నియమాలు',
  aiOffline: 'AI ఆఫ్‌లైన్ · నియమాలు',
  supervisorLink: 'సూపర్‌వైజర్ కన్సోల్',
  flagHint: 'సింక్ చేసిన తర్వాత సూపర్‌వైజర్ ఫ్లాగ్‌లను చూస్తారు.',
};

export const APP: Record<Lang, AppStrings> = { en, hi, ta, te };
