import type { BeneficiaryCategory, Lang, ObservationCode } from "@/lib/domain/types";
import { t, type MessageKey } from "@/lib/i18n";
import type { Tone } from "@/components/ui/status";
import type { Priority, ReviewStatus, SyncState, TaskStatus, TaskType } from "./types";

const locale: Record<Lang, string> = { en: "en-IN", hi: "hi-IN", ta: "ta-IN", te: "te-IN" };

/** "13 Dec" style short date in the user's language. */
export function fmtDate(lang: Lang, iso: string, opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" }) {
  const d = new Date(iso.length === 10 ? `${iso}T00:00:00` : iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat(locale[lang], opts).format(d);
}

export function fmtTime(lang: Lang, ms: number) {
  return new Intl.DateTimeFormat(locale[lang], { hour: "numeric", minute: "2-digit" }).format(new Date(ms));
}

export const taskTypeKey: Record<TaskType, MessageKey> = {
  home_visit: "tasks.typeHomeVisit",
  follow_up: "tasks.typeFollowUp",
  verification: "tasks.typeVerification",
  record_clarification: "tasks.typeRecordClarification",
  daily_record: "tasks.typeDailyRecord",
};

export const taskStatus: Record<TaskStatus, { key: MessageKey; tone: Tone }> = {
  assigned: { key: "tasks.statusAssigned", tone: "accent" },
  in_progress: { key: "tasks.statusInProgress", tone: "info" },
  completed: { key: "tasks.statusCompleted", tone: "success" },
  reviewed: { key: "tasks.statusReviewed", tone: "success" },
  reopened: { key: "tasks.statusReopened", tone: "warning" },
  cancelled: { key: "tasks.statusCancelled", tone: "neutral" },
};

export const priority: Record<Priority, { key: MessageKey; tone: Tone }> = {
  routine: { key: "tasks.priorityRoutine", tone: "neutral" },
  soon: { key: "tasks.prioritySoon", tone: "warning" },
  urgent: { key: "tasks.priorityUrgent", tone: "danger" },
};

export const reviewStatus: Record<ReviewStatus, { key: MessageKey | null; en: string; tone: Tone }> = {
  pending: { key: "records.reviewStatusPending", en: "Waiting for review", tone: "neutral" },
  reviewed: { key: "records.reviewStatusReviewed", en: "Reviewed", tone: "success" },
  clarification_requested: { key: "records.reviewStatusClarification", en: "Clarification requested", tone: "warning" },
  changed_after_review: { key: null, en: "Changed after review", tone: "info" },
};

export function reviewLabel(lang: Lang, s: ReviewStatus) {
  const r = reviewStatus[s];
  return r.key ? t(lang, r.key) : r.en;
}

export function syncLabel(lang: Lang, s: SyncState): { label: string; tone: Tone; busy?: boolean } {
  switch (s) {
    case "synced":
      return { label: t(lang, "common.saved"), tone: "success" };
    case "pending":
      return { label: t(lang, "sync.queued"), tone: "pending" };
    case "syncing":
      return { label: t(lang, "sync.syncing"), tone: "info", busy: true };
    case "failed":
      return { label: t(lang, "sync.retrySync"), tone: "danger" };
    case "needs_attention":
      return { label: t(lang, "sync.conflict"), tone: "warning" };
  }
}

export const categoryKey: Record<BeneficiaryCategory, MessageKey> = {
  child: "beneficiaries.categoryChild",
  pregnant: "beneficiaries.categoryPregnant",
  lactating: "beneficiaries.categoryLactating",
};

/** Age in months → "2 yr 4 mo" / "9 mo". */
const AGE_WORDS: Record<Lang, { y: string; m: string }> = {
  en: { y: "yr", m: "mo" },
  hi: { y: "साल", m: "महीने" },
  ta: { y: "வயது", m: "மாதம்" },
  te: { y: "సం.", m: "నెలలు" },
};

export function fmtAge(months?: number, lang: Lang = "en") {
  if (months === undefined) return undefined;
  const w = AGE_WORDS[lang];
  if (months < 24) return `${months} ${w.m}`;
  const y = Math.floor(months / 12);
  const m = months % 12;
  return m ? `${y} ${w.y} ${m} ${w.m}` : `${y} ${w.y}`;
}

/** Observation labels. Plain words, not clinical terms. REVIEW: native speaker. */
const obs: Record<ObservationCode, Record<Lang, string>> = {
  fever: { en: "Fever", hi: "बुखार", ta: "காய்ச்சல்", te: "జ్వరం" },
  cough: { en: "Cough", hi: "खाँसी", ta: "இருமல்", te: "దగ్గు" },
  diarrhoea: { en: "Loose motions", hi: "दस्त", ta: "வயிற்றுப்போக்கு", te: "విరేచనాలు" },
  vomiting: { en: "Vomiting", hi: "उल्टी", ta: "வாந்தி", te: "వాంతులు" },
  not_eating: { en: "Not eating well", hi: "ठीक से नहीं खा रहा", ta: "சரியாக சாப்பிடவில்லை", te: "సరిగా తినడం లేదు" },
  swelling: { en: "Swelling", hi: "सूजन", ta: "வீக்கம்", te: "వాపు" },
  weakness: { en: "Weakness", hi: "कमज़ोरी", ta: "பலவீனம்", te: "బలహీనత" },
  rash: { en: "Rash", hi: "दाने", ta: "தடிப்பு", te: "దద్దుర్లు" },
  missed_checkup: { en: "Missed check-up", hi: "जाँच छूटी", ta: "பரிசோதனை தவறியது", te: "తనిఖీ తప్పింది" },
  missed_thr: { en: "Missed ration", hi: "राशन छूटा", ta: "ரேஷன் தவறியது", te: "రేషన్ తప్పింది" },
  other_concern: { en: "Other concern", hi: "अन्य चिंता", ta: "மற்ற கவலை", te: "ఇతర ఆందోళన" },
};

export function obsLabel(lang: Lang, code: ObservationCode) {
  return obs[code][lang] ?? obs[code].en;
}
