/**
 * Demo data for the supervisor console: three fictional Anganwadi centres with a month of
 * records. Every record is produced by running a spoken-style sentence through the REAL
 * extraction and flag code, so demo records look exactly like ones a phone would sync.
 * Everything seeded here is marked `demo: true` and can be removed with one call.
 */
import { computeVisitFlags, lastVisitFor } from '../web/src/extract/flags';
import { extractDaily, extractVisit } from '../web/src/extract/rules';
import { shiftDays, type BeneficiaryType, type Lang, type StoredRecord, type VisitFields } from '../web/src/types';
import type { DataFile, ServerRecord } from './store';

interface DemoCentre {
  centreId: string;
  centreName: string;
  workerName: string;
  lang: Lang;
  people: { name: string; type: BeneficiaryType }[];
  visit: (name: string, kg: number, concern: string) => string;
  daily: (att: number, hot: number) => string;
  concerns: string[];
  skipToday?: boolean;
}

const CENTRES: DemoCentre[] = [
  {
    centreId: 'demo-tiruvallur-12', centreName: 'AWC 12 · Tiruvallur (demo)', workerName: 'Selvi', lang: 'ta',
    people: [
      { name: 'மீனா', type: 'child' }, { name: 'லட்சுமி', type: 'pregnant' }, { name: 'ரம்யா', type: 'child' },
      { name: 'தேவி', type: 'lactating' }, { name: 'பிரியா', type: 'child' },
    ],
    visit: (n, kg, c) => `இன்று ${n} வீட்டுக்கு போனேன். எடை ${kg} கிலோ. ${c}`,
    daily: (a, h) => `இன்று ${a} குழந்தைகள் வந்தனர் ${h} பேர் சூடான உணவு சாப்பிட்டனர்`,
    concerns: ['காய்ச்சல் இருக்கு.', 'சரியா சாப்பிடல.'],
  },
  {
    centreId: 'demo-rampur-07', centreName: 'AWC 7 · Rampur (demo)', workerName: 'Sunita', lang: 'hi',
    people: [
      { name: 'Anjali', type: 'child' }, { name: 'Pooja', type: 'pregnant' }, { name: 'Kavya', type: 'child' },
      { name: 'Meera', type: 'lactating' }, { name: 'Rani', type: 'child' }, { name: 'Gudiya', type: 'child' },
    ],
    visit: (n, kg, c) => `Aaj ${n} ke ghar gayi, wazan ${kg} kilo hai. ${c}`,
    daily: (a, h) => `Aaj ${a} bachche aaye, garam khana ${h} bachchon ne khaya`,
    concerns: ['Bukhar hai.', 'Khana nahi kha rahi.'],
    skipToday: true,
  },
  {
    centreId: 'demo-kurnool-03', centreName: 'AWC 3 · Kurnool (demo)', workerName: 'Padma', lang: 'te',
    people: [
      { name: 'సుజాత', type: 'pregnant' }, { name: 'రాధ', type: 'child' }, { name: 'స్వప్న', type: 'child' },
      { name: 'అనిత', type: 'lactating' },
    ],
    visit: (n, kg, c) => `ఈరోజు ${n} ఇంటికి వెళ్ళాను, బరువు ${kg} కిలో. ${c}`,
    daily: (a, h) => `ఈరోజు ${a} మంది పిల్లలు వచ్చారు ${h} మంది భోజనం తిన్నారు`,
    concerns: ['జ్వరం ఉంది.', 'తినడం లేదు.'],
  },
];

/** Small deterministic generator so the demo looks the same every time. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32; };
}

const BASE_KG: Record<BeneficiaryType, [number, number]> = { child: [8, 14], pregnant: [50, 60], lactating: [48, 58] };
const round1 = (n: number) => Math.round(n * 10) / 10;

export function seedDemo(d: DataFile, today: string, nowIso: string): number {
  removeDemo(d);
  let count = 0;
  const dayOfMonth = Number(today.slice(8, 10));
  CENTRES.forEach((c, ci) => {
    const rand = rng(97 + ci * 31);
    d.centres[c.centreId] = { centreId: c.centreId, centreName: c.centreName, workerName: c.workerName, lastSyncAt: nowIso, demo: true };
    const records: StoredRecord[] = [];
    const add = (r: Omit<StoredRecord, 'id' | 'status' | 'syncedAt'>) => {
      const rec: ServerRecord = {
        ...r, id: `demo-${c.centreId}-${records.length}`, status: 'synced', syncedAt: nowIso,
        centreId: c.centreId, centreName: c.centreName, receivedAt: nowIso, demo: true,
      };
      records.push(rec);
      d.records[rec.id] = rec;
      count++;
    };

    // Daily centre records for the last 10 days (one centre has not submitted today yet).
    for (let k = c.skipToday ? 1 : 0; k < 10; k++) {
      const date = shiftDays(today, -k);
      const att = 14 + Math.floor(rand() * 10);
      const hot = att - Math.floor(rand() * 3);
      const said = c.daily(att, hot);
      const x = extractDaily(said, c.lang, date);
      add({ type: 'daily', fields: x.fields, flags: [], createdAt: `${date}T10:30:00.000Z`, transcript: said, cleaned: x.cleaned, evidence: x.evidence, source: 'rules' });
    }

    // Home visits: one last month for everyone; this month for most, some with drops or concerns.
    const known = c.people.map((p) => ({ name: p.name, beneficiaryType: p.type }));
    c.people.forEach((p, pi) => {
      const [lo, hi] = BASE_KG[p.type];
      const first = round1(lo + rand() * (hi - lo));
      const lastPerson = pi === c.people.length - 1;
      // One person in Rampur was last seen two months ago, so the console shows a "missed last month" case.
      const lastMonthDate = shiftDays(today, -(dayOfMonth + 3 + pi + (ci === 1 && lastPerson ? 35 : 0)));
      const visits: { date: string; kg: number; concern: string }[] = [{ date: lastMonthDate, kg: first, concern: '' }];
      if (pi !== c.people.length - 1) {
        const drop = pi === 0 || (pi === 2 && ci !== 1);
        const thisMonthDate = shiftDays(today, -Math.min(pi, dayOfMonth - 1));
        const kg = drop ? round1(first - 0.4 - rand() * 0.4) : round1(first + 0.1 + rand() * 0.4);
        visits.push({ date: thisMonthDate, kg, concern: pi === 1 || drop ? c.concerns[pi % 2] : '' });
      }
      for (const v of visits) {
        const said = c.visit(p.name, v.kg, v.concern).trim();
        const x = extractVisit(said, c.lang, v.date, known);
        const fields: VisitFields = { ...x.fields, visitDate: v.date, beneficiaryType: x.fields.beneficiaryType ?? p.type, name: x.fields.name ?? p.name };
        const flags = computeVisitFlags(fields, lastVisitFor(records, fields.name));
        add({ type: 'visit', fields, flags, createdAt: `${v.date}T12:00:00.000Z`, transcript: said, cleaned: x.cleaned, evidence: x.evidence, source: 'rules' });
      }
    });
  });
  return count;
}

export function removeDemo(d: DataFile): number {
  let n = 0;
  for (const [id, r] of Object.entries(d.records)) if (r.demo) { delete d.records[id]; n++; }
  for (const [id, c] of Object.entries(d.centres)) if (c.demo) delete d.centres[id];
  return n;
}
