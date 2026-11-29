/** POST /api/extract — optional LLM extraction, guarded so it cannot invent values. */
import type { Request, Response } from 'express';
import { z } from 'zod';
import { guardDaily, guardVisit } from '../web/src/extract/guard';
import { llmConfigured, llmExtract } from './llm';

const Body = z.object({
  transcript: z.string().min(1).max(2000),
  mode: z.enum(['daily', 'visit']),
  lang: z.enum(['ta', 'hi', 'te', 'en']),
  today: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  knownNames: z.array(z.string().max(80)).max(200).optional(),
});

export type Extractor = typeof llmExtract;

export function extractRoute(extract: Extractor = llmExtract) {
  return async (req: Request, res: Response) => {
    const parsed = Body.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ ok: false, reason: 'bad request', issues: parsed.error.issues.map((i) => i.message) });
      return;
    }
    const { transcript, mode, lang, today, knownNames = [] } = parsed.data;
    if (!llmConfigured() && extract === llmExtract) {
      res.json({ ok: false, reason: 'key not set' });
      return;
    }
    const raw = await extract(transcript, mode, lang, today, knownNames);
    if (!raw) {
      res.json({ ok: false, reason: 'llm unavailable' });
      return;
    }
    const result = mode === 'daily' ? guardDaily(raw, transcript, lang, today) : guardVisit(raw, transcript, lang, today);
    res.json({ ok: true, result });
  };
}
