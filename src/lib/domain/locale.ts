import type { Lang } from "./types";

/** BCP-47 India locale for each app language (Intl formatting, speech APIs, provider language codes). */
export const LOCALE_TAG: Readonly<Record<Lang, string>> = { en: "en-IN", hi: "hi-IN", ta: "ta-IN", te: "te-IN" };
