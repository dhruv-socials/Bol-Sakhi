import type { Lang } from "@/lib/domain/types";

/** Copy for the always-present Sakhi command dock (worker app). */
export interface DockCopy {
  /** Capsule label, e.g. "Sakhi से पूछें…" */
  ask: string;
  speaking: string;
  stop: string;
  pause: string;
  tapToSpeak: string;
  listening: string;
  thinking: string;
  typeInstead: string;
  placeholder: string;
  send: string;
  close: string;
  heard: string;
  tryThese: string;
  whichOne: (name: string) => string;
  noVisits: string;
  visitsIntro: (count: number, names: string) => string;
  opening: (what: string) => string;
  starting: string;
  resuming: string;
  places: Record<"home" | "tasks" | "followups" | "beneficiaries" | "records" | "settings", string>;
  languageSet: string;
  quietOn: string;
  quietOff: string;
  help: string;
  unknown: string;
  micDenied: string;
  sttFailed: string;
  offline: string;
  failed: string;
  nothingToRepeat: string;
}

const join = (lang: Lang, names: string[]) => {
  if (names.length <= 1) return names.join("");
  const and = { en: "and", hi: "और", ta: "மற்றும்", te: "మరియు" }[lang];
  return `${names.slice(0, -1).join(", ")} ${and} ${names[names.length - 1]}`;
};

export const DOCK_COPY: Record<Lang, DockCopy> = {
  en: {
    ask: "Ask Sakhi…",
    speaking: "Sakhi is speaking",
    stop: "Stop",
    pause: "Pause",
    tapToSpeak: "Tap and speak",
    listening: "Listening…",
    thinking: "One moment…",
    typeInstead: "Type instead",
    placeholder: "Type what you want to do",
    send: "Go",
    close: "Close",
    heard: "You said",
    tryThese: "Try saying",
    whichOne: (name) => `There is more than one ${name}. Which one?`,
    noVisits: "No visits are due today.",
    visitsIntro: (count, names) => `${count} ${count === 1 ? "visit is" : "visits are"} due: ${names}.`,
    opening: (what) => `Opening ${what}.`,
    starting: "Starting the record.",
    resuming: "Opening your unfinished record.",
    places: { home: "home", tasks: "your tasks", followups: "follow-ups", beneficiaries: "beneficiaries", records: "your records", settings: "settings" },
    languageSet: "I will speak in English now.",
    quietOn: "Quiet mode is on. I will show answers instead of speaking.",
    quietOff: "Sound is on. I will speak my answers.",
    help: "You can record, visit, ask what is due, or open a page.",
    unknown: "Sorry, I can't do that. Try one of these.",
    micDenied: "Microphone access is off. You can type instead.",
    sttFailed: "I couldn't hear that clearly. Please try again or type.",
    offline: "Offline — type instead",
    failed: "That didn't work. Please try again.",
    nothingToRepeat: "There is nothing to repeat yet.",
  },
  hi: {
    ask: "Sakhi से पूछें…",
    speaking: "Sakhi बोल रही है",
    stop: "रोकें",
    pause: "रोकें",
    tapToSpeak: "दबाएँ और बोलें",
    listening: "सुन रही हूँ…",
    thinking: "एक पल…",
    typeInstead: "लिखकर बताएँ",
    placeholder: "लिखें आप क्या करना चाहती हैं",
    send: "चलें",
    close: "बंद करें",
    heard: "आपने कहा",
    tryThese: "ऐसे बोलकर देखें",
    whichOne: (name) => `${name} नाम के एक से ज़्यादा लोग हैं। कौन सी?`,
    noVisits: "आज कोई विज़िट बाकी नहीं है।",
    visitsIntro: (count, names) => `आज ${count} विज़िट बाकी हैं: ${names}।`,
    opening: (what) => `${what} खोल रही हूँ।`,
    starting: "रिकॉर्ड शुरू कर रही हूँ।",
    resuming: "आपका अधूरा रिकॉर्ड खोल रही हूँ।",
    places: { home: "होम", tasks: "आपके काम", followups: "फॉलो-अप", beneficiaries: "लाभार्थी", records: "आपके रिकॉर्ड", settings: "सेटिंग्स" },
    languageSet: "अब मैं हिंदी में बोलूँगी।",
    quietOn: "शांत मोड चालू है। मैं बोलने की जगह जवाब दिखाऊँगी।",
    quietOff: "आवाज़ चालू है। मैं जवाब बोलकर दूँगी।",
    help: "आप रिकॉर्ड भर सकती हैं, विज़िट कर सकती हैं, आज का काम पूछ सकती हैं या कोई पेज खोल सकती हैं।",
    unknown: "माफ़ कीजिए, यह मैं नहीं कर सकती। इनमें से कुछ बोलकर देखें।",
    micDenied: "माइक की अनुमति बंद है। आप लिखकर बता सकती हैं।",
    sttFailed: "मैं ठीक से सुन नहीं पाई। फिर से बोलें या लिखें।",
    offline: "ऑफ़लाइन — लिखकर बताएँ",
    failed: "यह नहीं हो पाया। फिर से कोशिश करें।",
    nothingToRepeat: "अभी दोहराने के लिए कुछ नहीं है।",
  },
  ta: {
    ask: "Sakhi-யிடம் கேளுங்கள்…",
    speaking: "Sakhi பேசுகிறார்",
    stop: "நிறுத்து",
    pause: "இடைநிறுத்து",
    tapToSpeak: "தொட்டு பேசுங்கள்",
    listening: "கேட்கிறேன்…",
    thinking: "ஒரு நிமிடம்…",
    typeInstead: "தட்டச்சு செய்யுங்கள்",
    placeholder: "என்ன செய்ய வேண்டும் என்று எழுதுங்கள்",
    send: "செல்",
    close: "மூடு",
    heard: "நீங்கள் சொன்னது",
    tryThese: "இப்படிச் சொல்லிப் பாருங்கள்",
    whichOne: (name) => `${name} என்ற பெயரில் ஒருவருக்கு மேல் இருக்கிறார்கள். யார்?`,
    noVisits: "இன்று பார்க்க வேண்டிய விசிட் இல்லை.",
    visitsIntro: (count, names) => `இன்று ${count} விசிட் உள்ளன: ${names}.`,
    opening: (what) => `${what} திறக்கிறேன்.`,
    starting: "பதிவைத் தொடங்குகிறேன்.",
    resuming: "பாதியில் விட்ட பதிவைத் திறக்கிறேன்.",
    places: { home: "முகப்பு", tasks: "உங்கள் பணிகள்", followups: "பின்தொடர்வுகள்", beneficiaries: "பயனாளிகள்", records: "உங்கள் பதிவுகள்", settings: "அமைப்புகள்" },
    languageSet: "இனி தமிழில் பேசுவேன்.",
    quietOn: "அமைதி முறை இயக்கப்பட்டது. பேசாமல் பதிலைக் காட்டுவேன்.",
    quietOff: "ஒலி இயக்கப்பட்டது. பதிலைப் பேசுவேன்.",
    help: "நீங்கள் பதிவு செய்யலாம், விசிட் செய்யலாம், இன்றைய வேலையைக் கேட்கலாம், அல்லது ஒரு பக்கத்தைத் திறக்கலாம்.",
    unknown: "மன்னிக்கவும், அதைச் செய்ய முடியாது. இவற்றில் ஒன்றைச் சொல்லிப் பாருங்கள்.",
    micDenied: "மைக் அனுமதி இல்லை. நீங்கள் தட்டச்சு செய்யலாம்.",
    sttFailed: "தெளிவாகக் கேட்கவில்லை. மீண்டும் சொல்லுங்கள் அல்லது எழுதுங்கள்.",
    offline: "நீங்கள் ஆஃப்லைனில் உள்ளீர்கள். என்ன செய்ய வேண்டும் என்று எழுதுங்கள்.",
    failed: "அது நடக்கவில்லை. மீண்டும் முயற்சிக்கவும்.",
    nothingToRepeat: "மீண்டும் சொல்ல எதுவும் இல்லை.",
  },
  te: {
    ask: "Sakhi ని అడగండి…",
    speaking: "Sakhi మాట్లాడుతోంది",
    stop: "ఆపు",
    pause: "ఆపు",
    tapToSpeak: "నొక్కి మాట్లాడండి",
    listening: "వింటున్నాను…",
    thinking: "ఒక్క క్షణం…",
    typeInstead: "టైప్ చేయండి",
    placeholder: "మీరు ఏమి చేయాలనుకుంటున్నారో రాయండి",
    send: "వెళ్ళు",
    close: "మూసివేయి",
    heard: "మీరు చెప్పింది",
    tryThese: "ఇలా చెప్పి చూడండి",
    whichOne: (name) => `${name} పేరుతో ఒకరికంటే ఎక్కువ మంది ఉన్నారు. ఎవరు?`,
    noVisits: "ఈరోజు చేయాల్సిన విజిట్‌లు లేవు.",
    visitsIntro: (count, names) => `ఈరోజు ${count} విజిట్‌లు ఉన్నాయి: ${names}.`,
    opening: (what) => `${what} తెరుస్తున్నాను.`,
    starting: "రికార్డు మొదలుపెడుతున్నాను.",
    resuming: "మీ అసంపూర్తి రికార్డు తెరుస్తున్నాను.",
    places: { home: "హోమ్", tasks: "మీ పనులు", followups: "ఫాలో-అప్‌లు", beneficiaries: "లబ్ధిదారులు", records: "మీ రికార్డులు", settings: "సెట్టింగ్‌లు" },
    languageSet: "ఇకపై తెలుగులో మాట్లాడతాను.",
    quietOn: "నిశ్శబ్ద మోడ్ ఆన్ అయింది. మాట్లాడకుండా జవాబు చూపిస్తాను.",
    quietOff: "శబ్దం ఆన్ అయింది. జవాబు చెప్తాను.",
    help: "మీరు రికార్డు చేయవచ్చు, విజిట్ చేయవచ్చు, ఈరోజు పని అడగవచ్చు లేదా ఒక పేజీ తెరవవచ్చు.",
    unknown: "క్షమించండి, అది చేయలేను. వీటిలో ఒకటి చెప్పి చూడండి.",
    micDenied: "మైక్ అనుమతి లేదు. మీరు టైప్ చేయవచ్చు.",
    sttFailed: "స్పష్టంగా వినబడలేదు. మళ్ళీ చెప్పండి లేదా రాయండి.",
    offline: "మీరు ఆఫ్‌లైన్‌లో ఉన్నారు. ఏమి చేయాలో రాయండి.",
    failed: "అది కాలేదు. మళ్ళీ ప్రయత్నించండి.",
    nothingToRepeat: "మళ్ళీ చెప్పడానికి ఏమీ లేదు.",
  },
};

export function listNames(lang: Lang, names: string[]) {
  return join(lang, names);
}

// ---------------------------------------------------------------------------
// Voice mode: the app driven hands-free (dock copy + spoken screen summaries)
// ---------------------------------------------------------------------------

export interface VoiceModeCopy {
  /** Toggle label. */
  voiceMode: string;
  on: string;
  off: string;
  /** Spoken when Voice mode is switched on / off. */
  turnedOn: string;
  turnedOff: string;
  /** Said before going to sleep, and when woken by name. */
  sleepNow: string;
  /** The person named is not in the worker's list. */
  notFound: (name: string) => string;
  awake: string;
  noisyOn: string;
  noisyOff: string;
  nothingToRead: string;
  /** Capsule label while Sakhi sleeps (wake word available / tap only). */
  asleep: string;
  asleepTap: string;
  goingBack: string;
  noItem: string;
  noNext: string;
  /** Tail added to every screen summary. */
  sayNext: (label: string) => string;
  sayWhat: string;
  home: (p: { visits: number; followUps: number; dailyPending: boolean }) => string;
  tasks: (p: { count: number; names: string[] }) => string;
  task: (p: { what: string; name?: string }) => string;
  people: (p: { count: number }) => string;
  person: (p: { name: string; category: string }) => string;
  records: (p: { count: number }) => string;
  profile: string;
  dailyRecord: string;
  visitTo: (name: string) => string;
}

export const VOICE_MODE_COPY: Record<Lang, VoiceModeCopy> = {
  en: {
    voiceMode: "Voice mode", on: "On", off: "Off",
    turnedOn: "Voice mode on. Tell me what to do.",
    notFound: (name) => `I couldn’t find ${name} in your list.`,
    sleepNow: "Okay. Say “Sakhi” when you need me.", awake: "Yes, tell me.",
    noisyOn: "Noisy place mode is on. I will listen more carefully.", noisyOff: "Noisy place mode is off.", nothingToRead: "There is nothing to read on this screen.",
    turnedOff: "Voice mode is off. Tap the capsule when you need me.",
    asleep: "Say “Sakhi” or tap", asleepTap: "Tap to talk",
    goingBack: "Going back.",
    noItem: "There is no item with that number here.",
    noNext: "There is nothing to start here. Tell me what to do.",
    sayNext: (label) => `Next: ${label}. Say yes to start, or tell me what to do.`,
    sayWhat: "What would you like to do?",
    home: ({ visits, followUps, dailyPending }) => `${visits} home visit${visits === 1 ? "" : "s"} and ${followUps} follow-up${followUps === 1 ? "" : "s"} due.${dailyPending ? " Today's daily record is not done yet." : ""}`,
    tasks: ({ count, names }) => count ? `${count} open task${count === 1 ? "" : "s"}${names.length ? `: ${join("en", names)}` : ""}. Say first, second, or a name.` : "No open tasks.",
    task: ({ what, name }) => `${what}${name ? ` for ${name}` : ""}.`,
    people: ({ count }) => `${count} people in your list. Say a name to open, or say add a new person.`,
    person: ({ name, category }) => `${name}, ${category}.`,
    records: ({ count }) => `${count} saved records. Say first or second to open one.`,
    profile: "Your profile and settings. You can say Hindi, Tamil, Telugu or English to change the language.",
    dailyRecord: "today's daily record",
    visitTo: (name) => `the visit to ${name}`,
  },
  hi: {
    voiceMode: "आवाज़ मोड", on: "चालू", off: "बंद",
    turnedOn: "आवाज़ मोड चालू। बताइए क्या करना है।",
    notFound: (name) => `${name} आपकी सूची में नहीं मिलीं।`,
    sleepNow: "ठीक है। ज़रूरत हो तो “सखी” बोलिए।", awake: "हाँ, बताइए।",
    noisyOn: "शोर वाली जगह का मोड चालू है। मैं ध्यान से सुनूँगी।", noisyOff: "शोर वाली जगह का मोड बंद है।", nothingToRead: "इस पेज पर पढ़ने को कुछ नहीं है।",
    turnedOff: "आवाज़ मोड बंद है। ज़रूरत हो तो बटन दबाइए।",
    asleep: "“सखी” बोलें या दबाएँ", asleepTap: "बोलने के लिए दबाएँ",
    goingBack: "वापस जा रही हूँ।",
    noItem: "इस नंबर का कुछ यहाँ नहीं है।",
    noNext: "यहाँ शुरू करने को कुछ नहीं है। बताइए क्या करना है।",
    sayNext: (label) => `अगला: ${label}। शुरू करने के लिए 'हाँ' बोलिए, या बताइए क्या करना है।`,
    sayWhat: "बताइए, क्या करना है?",
    home: ({ visits, followUps, dailyPending }) => `${visits} घर के दौरे और ${followUps} फ़ॉलो-अप बाकी हैं।${dailyPending ? " आज का दैनिक रिकॉर्ड अभी नहीं भरा।" : ""}`,
    tasks: ({ count, names }) => count ? `${count} काम बाकी हैं${names.length ? `: ${join("hi", names)}` : ""}। पहला, दूसरा, या नाम बोलिए।` : "कोई काम बाकी नहीं है।",
    task: ({ what, name }) => `${name ? `${name} — ` : ""}${what}।`,
    people: ({ count }) => `आपकी सूची में ${count} लोग हैं। खोलने के लिए नाम बोलिए, या 'नया व्यक्ति जोड़ो' बोलिए।`,
    person: ({ name, category }) => `${name}, ${category}।`,
    records: ({ count }) => `${count} रिकॉर्ड सेव हैं। खोलने के लिए पहला या दूसरा बोलिए।`,
    profile: "आपकी प्रोफ़ाइल और सेटिंग। भाषा बदलने के लिए हिंदी, तमिल, तेलुगु या अंग्रेज़ी बोलिए।",
    dailyRecord: "आज का दैनिक रिकॉर्ड",
    visitTo: (name) => `${name} के घर का दौरा`,
  },
  ta: {
    // REVIEW
    voiceMode: "குரல் முறை", on: "இயக்கம்", off: "நிறுத்தம்",
    turnedOn: "குரல் முறை இயக்கம். என்ன செய்யணும்னு சொல்லுங்க.",
    notFound: (name) => `${name} உங்கள் பட்டியலில் இல்லை.`,
    sleepNow: "சரி. தேவைப்பட்டால் “சகி” சொல்லுங்க.", awake: "சொல்லுங்க.",
    noisyOn: "சத்தமான இடம் முறை இயக்கம். கவனமா கேட்பேன்.", noisyOff: "சத்தமான இடம் முறை நிறுத்தம்.", nothingToRead: "இந்தப் பக்கத்தில் படிக்க எதுவும் இல்லை.",
    turnedOff: "குரல் முறை நிறுத்தப்பட்டது. தேவைப்படும்போது தொடுங்கள்.",
    asleep: "“சகி” சொல்லுங்கள் அல்லது தொடுங்கள்", asleepTap: "பேச தொடுங்கள்",
    goingBack: "பின்னால் போகிறேன்.",
    noItem: "அந்த எண்ணில் இங்கு எதுவும் இல்லை.",
    noNext: "இங்கு தொடங்க எதுவும் இல்லை. என்ன செய்யணும்னு சொல்லுங்க.",
    sayNext: (label) => `அடுத்து: ${label}. தொடங்க 'ஆமா' சொல்லுங்க, இல்லன்னா என்ன செய்யணும்னு சொல்லுங்க.`,
    sayWhat: "என்ன செய்யணும்?",
    home: ({ visits, followUps, dailyPending }) => `${visits} வீட்டு வருகை, ${followUps} பின்தொடர்வு பாக்கி.${dailyPending ? " இன்றைய தினசரி பதிவு இன்னும் செய்யல." : ""}`,
    tasks: ({ count, names }) => count ? `${count} பணிகள் பாக்கி${names.length ? `: ${join("ta", names)}` : ""}. முதல், இரண்டாவது, அல்லது பெயர் சொல்லுங்க.` : "பாக்கி பணி இல்லை.",
    task: ({ what, name }) => `${name ? `${name} — ` : ""}${what}.`,
    people: ({ count }) => `உங்க பட்டியலில் ${count} பேர். திறக்க பெயர் சொல்லுங்க, அல்லது 'புதிய பதிவு' சொல்லுங்க.`,
    person: ({ name, category }) => `${name}, ${category}.`,
    records: ({ count }) => `${count} பதிவுகள் சேமிச்சிருக்கு. திறக்க முதல் அல்லது இரண்டாவது சொல்லுங்க.`,
    profile: "உங்க சுயவிவரம், அமைப்புகள். மொழி மாத்த தமிழ், இந்தி, தெலுங்கு அல்லது ஆங்கிலம் சொல்லுங்க.",
    dailyRecord: "இன்றைய தினசரி பதிவு",
    visitTo: (name) => `${name} வீட்டு வருகை`,
  },
  te: {
    // REVIEW
    voiceMode: "వాయిస్ మోడ్", on: "ఆన్", off: "ఆఫ్",
    turnedOn: "వాయిస్ మోడ్ ఆన్. ఏమి చేయాలో చెప్పండి.",
    notFound: (name) => `${name} మీ జాబితాలో లేరు.`,
    sleepNow: "సరే. అవసరమైతే “సఖి” అనండి.", awake: "చెప్పండి.",
    noisyOn: "శబ్దం ఉన్న చోటు మోడ్ ఆన్. జాగ్రత్తగా వింటాను.", noisyOff: "శబ్దం ఉన్న చోటు మోడ్ ఆఫ్.", nothingToRead: "ఈ పేజీలో చదవడానికి ఏమీ లేదు.",
    turnedOff: "వాయిస్ మోడ్ ఆఫ్ అయింది. అవసరమైతే నొక్కండి.",
    asleep: "“సఖి” అనండి లేదా నొక్కండి", asleepTap: "మాట్లాడటానికి నొక్కండి",
    goingBack: "వెనక్కి వెళ్తున్నాను.",
    noItem: "ఆ నంబర్‌తో ఇక్కడ ఏమీ లేదు.",
    noNext: "ఇక్కడ మొదలుపెట్టడానికి ఏమీ లేదు. ఏమి చేయాలో చెప్పండి.",
    sayNext: (label) => `తర్వాత: ${label}. మొదలుపెట్టడానికి 'అవును' అనండి, లేదా ఏమి చేయాలో చెప్పండి.`,
    sayWhat: "ఏమి చేయాలి?",
    home: ({ visits, followUps, dailyPending }) => `${visits} ఇంటి సందర్శనలు, ${followUps} ఫాలో-అప్‌లు ఉన్నాయి.${dailyPending ? " ఈరోజు రోజువారీ నమోదు ఇంకా చేయలేదు." : ""}`,
    tasks: ({ count, names }) => count ? `${count} పనులు ఉన్నాయి${names.length ? `: ${join("te", names)}` : ""}. మొదటి, రెండో, లేదా పేరు చెప్పండి.` : "పనులు ఏమీ లేవు.",
    task: ({ what, name }) => `${name ? `${name} — ` : ""}${what}.`,
    people: ({ count }) => `మీ జాబితాలో ${count} మంది. తెరవడానికి పేరు చెప్పండి, లేదా 'కొత్త నమోదు' అనండి.`,
    person: ({ name, category }) => `${name}, ${category}.`,
    records: ({ count }) => `${count} రికార్డులు సేవ్ అయ్యాయి. తెరవడానికి మొదటి లేదా రెండో అనండి.`,
    profile: "మీ ప్రొఫైల్, సెట్టింగ్‌లు. భాష మార్చడానికి తెలుగు, హిందీ, తమిళం లేదా ఇంగ్లీష్ అనండి.",
    dailyRecord: "ఈరోజు రోజువారీ నమోదు",
    visitTo: (name) => `${name} ఇంటి సందర్శన`,
  },
};
