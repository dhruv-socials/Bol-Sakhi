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
