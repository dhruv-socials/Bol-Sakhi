import express from 'express';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { extractRoute, type Extractor } from './extract';
import { llmConfigured } from './llm';
import { DataStore } from './store';
import { supervisorRoutes } from './supervisor';

function findWebDir(): string | null {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const candidates = [
    process.env.WEB_DIR,
    path.resolve(here, '../web'), // bundled: dist/server → dist/web
    path.resolve(here, '../dist/web'), // dev: server/ → dist/web
  ].filter((p): p is string => Boolean(p));
  return candidates.find((p) => existsSync(path.join(p, 'index.html'))) ?? null;
}

export interface AppOptions {
  extractor?: Extractor;
  /** Where the demo server keeps synced records (default: $DATA_DIR or ./data). */
  dataDir?: string;
  now?: () => Date;
}

export function createApp(opts: AppOptions = {}) {
  const app = express();
  app.disable('x-powered-by');
  // Sync batches can hold a few hundred small records; each field is length-limited by Zod.
  app.use(express.json({ limit: '1mb' }));
  const store = new DataStore(opts.dataDir ?? process.env.DATA_DIR ?? path.resolve('data'));

  app.get('/api/status', (_req, res) => {
    res.set('cache-control', 'no-store');
    res.json({ llm: llmConfigured() ? 'ready' : 'key not set', sync: 'simulated', version: '0.3.0' });
  });
  app.post('/api/extract', extractRoute(opts.extractor));
  app.use('/api', supervisorRoutes(store, opts.now));
  app.use('/api', (_req, res) => { res.status(404).json({ ok: false, reason: 'not found' }); });
  // Malformed JSON and other errors: answer in JSON, never crash. The client falls back to rules.
  app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    const status = typeof err === 'object' && err && 'status' in err && typeof err.status === 'number' ? err.status : 500;
    if (status >= 500) console.error('[server]', err);
    res.status(status).json({ ok: false, reason: status === 400 ? 'bad request' : 'server error' });
  });

  const webDir = findWebDir();
  if (webDir) {
    app.use(express.static(webDir, {
      index: 'index.html',
      setHeaders: (res, file) => {
        if (file.endsWith('sw.js') || file.endsWith('index.html')) res.setHeader('cache-control', 'no-cache');
        else if (file.includes(`${path.sep}assets${path.sep}`)) res.setHeader('cache-control', 'public, max-age=31536000, immutable');
      },
    }));
    app.get(/^\/(?!api\/).*/, (_req, res) => { res.sendFile(path.join(webDir, 'index.html')); });
  } else {
    app.get('/', (_req, res) => {
      res.type('text').send('Frontend not built. Run "npm run build", or use "npm run dev" for the Vite dev server.');
    });
  }
  return app;
}
