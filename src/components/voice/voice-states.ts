import type { FlowState, Lang } from "@/lib/domain/types";
import { t } from "@/lib/i18n";

/** Everything the voice control can show. FlowState plus two UI-only states. */
export type SakhiState = FlowState | "speaking" | "offline";

export type SakhiMode = "hands_free" | "push_to_talk";

type L4 = Record<Lang, string>;

/*
 * Labels the i18n catalogue doesn't have yet. Short, spoken-style.
 * REVIEW: a native speaker should check the hi/ta/te strings below.
 */
const extra = {
  idleHint: {
    en: "Say what you did, in your own words",
    hi: "अपने शब्दों में बताइए आपने क्या किया",
    ta: "நீங்கள் செய்ததை உங்கள் வார்த்தைகளில் சொல்லுங்கள்",
    te: "మీరు చేసిన పనిని మీ మాటల్లో చెప్పండి",
  },
  stopListening: { en: "Stop listening", hi: "सुनना बंद करें", ta: "கேட்பதை நிறுத்து", te: "వినడం ఆపండి" },
  clarifying: { en: "Answer Sakhi's question", hi: "सखी के सवाल का जवाब दें", ta: "சகியின் கேள்விக்கு பதில் சொல்லுங்கள்", te: "సఖి ప్రశ్నకు జవాబు చెప్పండి" },
  disambiguating: { en: "Say who you mean", hi: "बताइए कौन", ta: "யார் என்று சொல்லுங்கள்", te: "ఎవరో చెప్పండి" },
  awaiting: { en: "Say “yes” or tap Confirm", hi: "“हाँ” कहें या पक्का करें दबाएँ", ta: "“ஆம்” சொல்லுங்கள் அல்லது உறுதிசெய் தட்டவும்", te: "“అవును” అనండి లేదా నిర్ధారించు నొక్కండి" },
  stopSpeaking: { en: "Stop speaking", hi: "बोलना बंद करें", ta: "பேசுவதை நிறுத்து", te: "మాట్లాడటం ఆపండి" },
  recovering: { en: "Didn't catch that. Tap and say it again", hi: "समझ नहीं आया। दबाकर फिर से बोलें", ta: "புரியவில்லை. தட்டி மீண்டும் சொல்லுங்கள்", te: "అర్థం కాలేదు. నొక్కి మళ్ళీ చెప్పండి" },
  offline: { en: "Offline. Tap to speak; saves on this phone", hi: "ऑफ़लाइन। बोलें, फ़ोन में सेव होगा", ta: "ஆஃப்லைன். பேசுங்கள், இந்த போனில் சேமிக்கப்படும்", te: "ఆఫ్‌లైన్. మాట్లాడండి, ఈ ఫోన్‌లో సేవ్ అవుతుంది" },
  cancelled: { en: "Cancelled. Nothing was saved", hi: "रद्द किया। कुछ सेव नहीं हुआ", ta: "ரத்து செய்யப்பட்டது. எதுவும் சேமிக்கப்படவில்லை", te: "రద్దు చేశారు. ఏదీ సేవ్ కాలేదు" },
  paused: { en: "Paused. Tap to continue", hi: "रुका है। जारी रखने के लिए दबाएँ", ta: "நிறுத்தப்பட்டது. தொடர தட்டவும்", te: "ఆపబడింది. కొనసాగించడానికి నొక్కండి" },
  speakAgain: { en: "Tap to speak again", hi: "फिर बोलने के लिए दबाएँ", ta: "மீண்டும் பேச தட்டவும்", te: "మళ్ళీ మాట్లాడటానికి నొక్కండి" },
  check: { en: "Please check", hi: "जाँच लें", ta: "சரிபார்க்கவும்", te: "సరిచూడండి" },
  heard: { en: "Heard values", hi: "सुनी गई बातें", ta: "கேட்ட மதிப்புகள்", te: "విన్న విలువలు" },
  micLevel: { en: "Microphone level", hi: "माइक की आवाज़", ta: "மைக் அளவு", te: "మైక్ స్థాయి" },
} satisfies Record<string, L4>;

export function voiceText(lang: Lang, key: keyof typeof extra): string {
  return extra[key][lang] ?? extra[key].en;
}

export type DiscTone = "haldi" | "ink" | "success" | "warning" | "offline" | "muted";

export interface StateMeta {
  /** Status line shown under the disc (and announced). */
  label: string;
  /** Accessible name of the disc button = what pressing does. */
  action: string;
  tone: DiscTone;
  /** Disc is not pressable in this state. */
  inert?: boolean;
  /** Show the Cancel button. */
  cancellable?: boolean;
}

export function stateMeta(state: SakhiState, mode: SakhiMode, lang: Lang): StateMeta {
  const tap = mode === "push_to_talk" ? t(lang, "voice.holdToTalk") : t(lang, "voice.tapToSpeak");
  switch (state) {
    case "idle":
      return { label: tap, action: tap, tone: "haldi" };
    case "listening":
      return { label: t(lang, "voice.listening"), action: voiceText(lang, "stopListening"), tone: "haldi", cancellable: true };
    case "processing":
      return { label: t(lang, "voice.understanding"), action: t(lang, "voice.understanding"), tone: "ink", inert: true, cancellable: true };
    case "clarifying":
      return { label: voiceText(lang, "clarifying"), action: tap, tone: "haldi", cancellable: true };
    case "disambiguating":
      return { label: voiceText(lang, "disambiguating"), action: tap, tone: "haldi", cancellable: true };
    case "speaking":
      return { label: t(lang, "voice.speaking"), action: voiceText(lang, "stopSpeaking"), tone: "ink", cancellable: true };
    case "awaiting_confirmation":
      return { label: voiceText(lang, "awaiting"), action: tap, tone: "haldi", cancellable: true };
    case "saving":
      return { label: t(lang, "common.saving"), action: t(lang, "common.saving"), tone: "ink", inert: true };
    case "saved":
      return { label: t(lang, "common.saved"), action: voiceText(lang, "speakAgain"), tone: "success" };
    case "recovering":
      return { label: voiceText(lang, "recovering"), action: tap, tone: "warning", cancellable: true };
    case "offline":
      return { label: voiceText(lang, "offline"), action: tap, tone: "offline" };
    case "cancelled":
      return { label: voiceText(lang, "cancelled"), action: voiceText(lang, "speakAgain"), tone: "muted" };
    case "paused":
      return { label: voiceText(lang, "paused"), action: voiceText(lang, "paused"), tone: "muted", cancellable: true };
  }
}

/** Guarded haptics. Short and distinct per meaning. */
export function haptic(kind: "tick" | "success" | "warning") {
  if (typeof navigator === "undefined" || typeof navigator.vibrate !== "function") return;
  try {
    navigator.vibrate(kind === "tick" ? 12 : kind === "success" ? [18, 60, 18] : [40, 50, 40]);
  } catch {
    /* some browsers throw without a user gesture */
  }
}
