/**
 * Optional LLM extractor. Runs only when ANTHROPIC_API_KEY is set. Returns strict JSON
 * (structured outputs), and the caller passes it through the "never invent values" guard.
 * Any failure returns null so the client falls back to the rule-based extractor.
 */
import Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { z } from 'zod';
import { CONCERN_LABELS } from '../web/src/extract/guard';
import type { Lang, RecordType } from '../web/src/types';

export const DEFAULT_MODEL = 'claude-opus-5-5';

const count = z.number().nullable();

const DailySchema = z.object({
  date: z.string().nullable().describe('YYYY-MM-DD; null unless a day was said (today/yesterday)'),
  attendance: count.describe('children who attended'),
  hotMeals: count.describe('children who had the hot cooked meal'),
  thrChildren: count.describe('take-home ration given to children'),
  thrPregnant: count.describe('take-home ration given to pregnant women'),
  thrLactating: count.describe('take-home ration given to lactating mothers'),
});

const VisitSchema = z.object({
  name: z.string().nullable().describe('beneficiary name exactly as written in the transcript'),
  beneficiaryType: z.enum(['child', 'pregnant', 'lactating']).nullable(),
  weightKg: z.number().nullable(),
  visitDate: z.string().nullable().describe('YYYY-MM-DD; null unless a day was said'),
  note: z.string().nullable().describe("the worker's own words about any concern, copied from the transcript"),
  concerns: z.array(z.enum(CONCERN_LABELS as [string, ...string[]])).describe('only concerns the worker actually said'),
});

const SYSTEM = `You turn a spoken report from an Anganwadi worker into a structured record.
The transcript may mix Tamil, Hindi, Telugu and English, in native script or romanised, and numbers may be spoken as words.
Rules:
- Copy only values the worker explicitly said. If a value was not said, return null. Never estimate, compute, or fill in a value.
- Numbers must be numbers she spoke (convert number words to digits, e.g. "barah" -> 12, "இருபது" -> 20).
- A concern is recorded only if she said it, and is not recorded if she negated it ("no fever", "bukhar nahi hai").
- Do not add advice, diagnoses or classifications.`;

let client: Anthropic | null = null;
function getClient(): Anthropic {
  client ??= new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY, timeout: 15_000, maxRetries: 1 });
  return client;
}

export function llmConfigured(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY?.trim());
}

export async function llmExtract(
  transcript: string, mode: RecordType, lang: Lang, today: string, knownNames: string[],
): Promise<Record<string, unknown> | null> {
  if (!llmConfigured()) return null;
  const schema = mode === 'daily' ? DailySchema : VisitSchema;
  const user = [
    `Today is ${today}. Record type: ${mode === 'daily' ? 'daily centre record' : 'home visit'}. Selected language: ${lang}.`,
    knownNames.length ? `Names already in her records: ${knownNames.slice(0, 50).join(', ')}.` : '',
    `<transcript>\n${transcript}\n</transcript>`,
  ].filter(Boolean).join('\n');
  try {
    const response = await getClient().messages.parse({
      model: process.env.ANTHROPIC_MODEL?.trim() || DEFAULT_MODEL,
      max_tokens: 4000,
      system: SYSTEM,
      output_config: { effort: 'low', format: zodOutputFormat(schema) },
      messages: [{ role: 'user', content: user }],
    });
    if (response.stop_reason === 'refusal' || !response.parsed_output) return null;
    return response.parsed_output as Record<string, unknown>;
  } catch (err) {
    console.warn('[llm] extraction failed, client will use rules:', err instanceof Error ? err.message : err);
    return null;
  }
}
