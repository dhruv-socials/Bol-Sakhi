/**
 * Bol Sakhi UI copy catalogue, grouped by namespace.
 *
 * `en` is the source of truth. Every other language is annotated with
 * `typeof en` in its own locale file, so a missing, extra or misspelt key is a
 * TypeScript error rather than a missing label in the interface.
 *
 * This module holds only visible interface text. Spoken prompts are handled by
 * the voice stream (`PromptKey` in `src/lib/domain/types.ts`).
 */

import { en } from "./locales/en";
import { hi } from "./locales/hi";
import { ta } from "./locales/ta";
import { te } from "./locales/te";

export const messages = { en, hi, ta, te } as const;
