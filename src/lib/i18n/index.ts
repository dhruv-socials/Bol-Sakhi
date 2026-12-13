/**
 * UI copy lookup for Bol Sakhi.
 *
 * - `Lang` is the four interface languages.
 * - `MessageKey` is the dotted-path union derived from the English catalogue
 *   (for example `"home.visitsDue"`).
 * - `t(lang, key, params)` interpolates `{name}` style placeholders and falls
 *   back to English (and finally to the key itself) so a translation gap never
 *   renders as a blank element.
 *
 * The catalogue files are typed as `typeof en`, so a missing key is already a
 * build error. The `MessageKeyParity` check below makes the same guarantee for
 * the dotted-key surface consumed by the app, and the runtime fallback in `t`
 * covers data that somehow arrives from outside the typed bundle.
 */

import { messages } from "./messages";

export type Lang = "en" | "hi" | "ta" | "te";

/** Every supported language, in display order. */
export const LANGS = ["en", "hi", "ta", "te"] as const satisfies readonly Lang[];

export const DEFAULT_LANG: Lang = "en";

/** Each language's name in its own script. */
export const LANG_LABELS: Record<Lang, string> = {
  en: "English",
  hi: "हिन्दी",
  ta: "தமிழ்",
  te: "తెలుగు",
};

/** Shape of one language's catalogue. */
export type Catalogue = typeof messages.en;

type DottedKeys<T> = {
  [K in keyof T & string]: T[K] extends string
    ? K
    : `${K}.${DottedKeys<T[K]>}`;
}[keyof T & string];

/** Every translatable message, as a dotted path such as `"tasks.empty"`. */
export type MessageKey = DottedKeys<Catalogue>;

type SameKeySet<A extends string, B extends string> = Exclude<A, B> extends never
  ? Exclude<B, A> extends never
    ? true
    : false
  : false;

type MustBeTrue<T extends true> = T;

/**
 * Type-level parity check: `false` here is a compile error, which is what
 * happens if any language drifts from the English key set.
 */
export type MessageKeyParity = [
  MustBeTrue<SameKeySet<Lang, keyof typeof messages>>,
  MustBeTrue<SameKeySet<MessageKey, DottedKeys<typeof messages.hi>>>,
  MustBeTrue<SameKeySet<MessageKey, DottedKeys<typeof messages.ta>>>,
  MustBeTrue<SameKeySet<MessageKey, DottedKeys<typeof messages.te>>>,
];

/** Replace `{name}` placeholders. Unknown placeholders are left untouched. */
export function interpolate(
  template: string,
  params?: Record<string, string | number>,
): string {
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    Object.prototype.hasOwnProperty.call(params, name)
      ? String(params[name])
      : match,
  );
}

/** Read a dotted path out of a catalogue. Returns undefined when absent. */
function readPath(table: unknown, key: string): string | undefined {
  let node: unknown = table;
  for (const part of key.split(".")) {
    if (typeof node !== "object" || node === null || !(part in node)) {
      return undefined;
    }
    node = (node as Record<string, unknown>)[part];
  }
  return typeof node === "string" ? node : undefined;
}

/**
 * Translate `key` into `lang`.
 *
 * Order of resolution: requested language, English, then the key itself. An
 * empty translation is treated as missing so a partially translated file never
 * shows a blank label.
 */
export function t(
  lang: Lang,
  key: MessageKey,
  params?: Record<string, string | number>,
): string {
  const requested = readPath(messages[lang], key);
  const resolved = requested?.trim() ? requested : readPath(messages.en, key);
  return interpolate(resolved ?? key, params);
}

/** True when `key` exists in the English catalogue (runtime guard for data). */
export function isMessageKey(key: string): key is MessageKey {
  return readPath(messages.en, key) !== undefined;
}
