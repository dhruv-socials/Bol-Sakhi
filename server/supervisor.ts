/**
 * Demo sync + supervisor console API.
 *   POST   /api/sync                         phone → demo server (upsert), returns supervisor reviews
 *   GET    /api/supervisor/overview?today=   per-centre summary + flag queue
 *   GET    /api/supervisor/records?centre=&type=
 *   POST   /api/supervisor/flags/:recordId/review   { flagIndex?, note? }
 *   POST   /api/supervisor/demo   seed three demo centres      DELETE /api/supervisor/demo   remove them
 * No login: this is a clearly labelled demo console (login is out of scope for the prototype).
 */
import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import { buildPeople, scheduleFor } from '../web/src/extract/schedule';
import { monthOf, todayISO, type DailyFields, type StoredRecord, type VisitFields } from '../web/src/types';
import { removeDemo, seedDemo } from './demo';
import { reviewsFor, upsertRecords, type DataStore, type ServerRecord } from './store';

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const text = (max: number) => z.string().max(max);

const FlagSchema = z.object({
  kind: z.enum(['weight_drop', 'concern']),
  text: z.literal('Flagged for supervisor review'),
  detail: text(500),
  review: z.object({ reviewedAt: text(40), note: text(500).nullable() }).optional(),
});

const FieldValue = z.union([z.string().max(300), z.number(), z.null(), z.array(z.string().max(60)).max(20)]);

const RecordSchema = z.object({
  id: text(100).min(1),
  type: z.enum(['daily', 'visit', 'person']),
  fields: z.record(z.string().max(40), FieldValue),
  flags: z.array(FlagSchema).max(10),
  status: z.enum(['local', 'synced']),
  createdAt: text(40),
  syncedAt: text(40).nullable(),
  sample: z.boolean().optional(),
  transcript: text(2000).optional(),
  cleaned: text(2000).optional(),
  evidence: z.array(z.object({ field: text(40), spans: z.array(z.tuple([z.number(), z.number()])).max(40) })).max(20).optional(),
  source: z.enum(['rules', 'llm']).optional(),
  centreId: text(100).optional(),
  centreName: text(120).optional(),
});

const SyncBody = z.object({
  centre: z.object({ centreId: text(100).min(1), centreName: text(120), workerName: text(120) }),
  records: z.array(RecordSchema).max(500),
});

const ReviewBody = z.object({ flagIndex: z.number().int().min(0).max(9).optional(), note: text(500).optional() });

function badRequest(res: Response, err: z.ZodError) {
  res.status(400).json({ ok: false, reason: 'bad request', issues: err.issues.slice(0, 5).map((i) => `${i.path.join('.')}: ${i.message}`) });
}

export function supervisorRoutes(store: DataStore, now: () => Date = () => new Date()) {
  const r = Router();

  r.post('/sync', async (req: Request, res: Response) => {
    const body = SyncBody.safeParse(req.body);
    if (!body.success) return badRequest(res, body.error);
    const { centre, records } = body.data;
    const out = await store.update((d) => {
      const syncedIds = upsertRecords(d, centre, records as unknown as StoredRecord[], now().toISOString());
      return { syncedIds, reviews: reviewsFor(d, centre.centreId) };
    });
    res.json({ ok: true, ...out });
  });

  r.get('/supervisor/overview', async (req: Request, res: Response) => {
    const today = isoDate.safeParse(req.query.today).success ? String(req.query.today) : todayISO(now());
    const d = await store.get();
    const month = monthOf(today);
    const all = Object.values(d.records);
    const centres = Object.values(d.centres).map((c) => {
      const mine = all.filter((x) => x.centreId === c.centreId);
      const daily = mine.find((x) => x.type === 'daily' && (x.fields as DailyFields).date === today);
      const people = buildPeople(mine);
      const sched = scheduleFor(people, today);
      const flags = mine.flatMap((x) => x.flags);
      return {
        centreId: c.centreId,
        centreName: c.centreName,
        workerName: c.workerName,
        lastSyncAt: c.lastSyncAt,
        demo: Boolean(c.demo),
        today: daily ? { attendance: (daily.fields as DailyFields).attendance, hotMeals: (daily.fields as DailyFields).hotMeals } : null,
        people: people.length,
        visitsThisMonth: mine.filter((x) => x.type === 'visit' && monthOf((x.fields as VisitFields).visitDate) === month).length,
        due: sched.due.length,
        missed: sched.missed.length,
        openFlags: flags.filter((f) => !f.review).length,
        reviewedFlags: flags.filter((f) => f.review).length,
      };
    }).sort((a, b) => b.openFlags - a.openFlags || a.centreName.localeCompare(b.centreName));

    const queue = all
      .filter((x) => x.flags.length)
      .map((x) => ({ ...x, open: x.flags.some((f) => !f.review) }))
      .sort((a, b) => Number(b.open) - Number(a.open) || b.createdAt.localeCompare(a.createdAt));

    res.json({
      ok: true,
      today,
      totals: {
        centres: centres.length,
        submittedToday: centres.filter((c) => c.today).length,
        openFlags: centres.reduce((s, c) => s + c.openFlags, 0),
        visitsThisMonth: centres.reduce((s, c) => s + c.visitsThisMonth, 0),
      },
      centres,
      flags: queue,
    });
  });

  r.get('/supervisor/records', async (req: Request, res: Response) => {
    const d = await store.get();
    const centre = typeof req.query.centre === 'string' ? req.query.centre : null;
    const type = typeof req.query.type === 'string' ? req.query.type : null;
    const records: ServerRecord[] = Object.values(d.records)
      .filter((x) => (!centre || x.centreId === centre) && (!type || x.type === type))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 300);
    res.json({ ok: true, records });
  });

  r.post('/supervisor/flags/:recordId/review', async (req: Request, res: Response) => {
    const body = ReviewBody.safeParse(req.body ?? {});
    if (!body.success) return badRequest(res, body.error);
    const id = String(req.params.recordId);
    const result = await store.update((d) => {
      const rec = d.records[id];
      if (!rec || !rec.flags.length) return null;
      const review = { reviewedAt: now().toISOString(), note: body.data.note?.trim() || null };
      rec.flags.forEach((f, i) => {
        if (body.data.flagIndex === undefined || body.data.flagIndex === i) f.review = review;
      });
      return rec;
    });
    if (!result) { res.status(404).json({ ok: false, reason: 'not found' }); return; }
    res.json({ ok: true, record: result });
  });

  r.post('/supervisor/demo', async (req: Request, res: Response) => {
    const today = isoDate.safeParse(req.body?.today).success ? String(req.body.today) : todayISO(now());
    const added = await store.update((d) => seedDemo(d, today, now().toISOString()));
    res.json({ ok: true, added });
  });

  r.delete('/supervisor/demo', async (_req: Request, res: Response) => {
    const removed = await store.update((d) => removeDemo(d));
    res.json({ ok: true, removed });
  });

  return r;
}
