/**
 * The demo server's storage: one JSON file in DATA_DIR. This stands in for Poshan Tracker
 * so the supervisor console has something to read. It is NOT Poshan Tracker and is not a
 * production database: one Node process, writes serialised through a single promise chain,
 * each write goes to a temp file and is renamed into place (atomic on the same disk).
 */
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { CentreProfile, FlagReview, StoredRecord } from '../web/src/types';

export interface CentreInfo extends CentreProfile {
  lastSyncAt: string;
  demo?: boolean;
}

export interface ServerRecord extends StoredRecord {
  centreId: string;
  receivedAt: string;
  demo?: boolean;
}

export interface DataFile {
  version: 1;
  centres: Record<string, CentreInfo>;
  records: Record<string, ServerRecord>;
}

const empty = (): DataFile => ({ version: 1, centres: {}, records: {} });

export class DataStore {
  private data: DataFile | null = null;
  private loading: Promise<DataFile> | null = null;
  private queue: Promise<void> = Promise.resolve();
  readonly file: string;

  constructor(readonly dir: string) {
    this.file = path.join(dir, 'bolsakhi-data.json');
  }

  /** Lazily loads the file (missing or unreadable file → empty data, never a crash). */
  async get(): Promise<DataFile> {
    if (this.data) return this.data;
    this.loading ??= (async () => {
      try {
        const parsed = JSON.parse(await readFile(this.file, 'utf8')) as DataFile;
        this.data = parsed && parsed.version === 1 ? parsed : empty();
      } catch {
        this.data = empty();
      }
      return this.data;
    })();
    return this.loading;
  }

  /** Runs `change` on the data and persists it. Changes are applied one at a time. */
  update<T>(change: (d: DataFile) => T): Promise<T> {
    const run = this.queue.then(async () => {
      const d = await this.get();
      const result = change(d);
      await this.persist(d);
      return result;
    });
    this.queue = run.then(() => undefined, () => undefined);
    return run;
  }

  private async persist(d: DataFile) {
    await mkdir(this.dir, { recursive: true });
    const tmp = `${this.file}.${process.pid}.tmp`;
    await writeFile(tmp, JSON.stringify(d), 'utf8');
    await rename(tmp, this.file);
  }
}

/** Upsert synced records. A supervisor's review on the server wins over the phone's copy. */
export function upsertRecords(d: DataFile, centre: CentreProfile, records: StoredRecord[], now: string): string[] {
  // A pull-only request from a phone that never sent anything doesn't create an empty centre.
  if (!records.length && !d.centres[centre.centreId]) return [];
  d.centres[centre.centreId] = { ...d.centres[centre.centreId], ...centre, lastSyncAt: now };
  const ids: string[] = [];
  for (const r of records) {
    const existing = d.records[r.id];
    if (existing && existing.centreId !== centre.centreId) continue; // never let one phone overwrite another centre's record
    const flags = r.flags.map((f, i) => ({ ...f, review: existing?.flags[i]?.review ?? f.review }));
    d.records[r.id] = {
      ...r,
      flags,
      status: 'synced',
      syncedAt: now,
      centreId: centre.centreId,
      centreName: centre.centreName,
      receivedAt: existing?.receivedAt ?? now,
    };
    ids.push(r.id);
  }
  return ids;
}

export interface ReviewOut {
  recordId: string;
  flagIndex: number;
  review: FlagReview;
}

/** Every review the supervisor has made on this centre's records. */
export function reviewsFor(d: DataFile, centreId: string): ReviewOut[] {
  const out: ReviewOut[] = [];
  for (const r of Object.values(d.records)) {
    if (r.centreId !== centreId) continue;
    r.flags.forEach((f, flagIndex) => { if (f.review) out.push({ recordId: r.id, flagIndex, review: f.review }); });
  }
  return out;
}
