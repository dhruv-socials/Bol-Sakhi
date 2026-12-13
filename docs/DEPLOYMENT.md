# Deployment

## Current status

**Not deployed yet.** There is no live URL. Do not treat any URL as real until it passes the
checklist below.

- The Neon database exists, is migrated and holds the synthetic demo data (8 demo accounts), so
  steps 1, 4 and 5 below are already done.
- Sarvam and Groq keys are configured locally and were checked with synthetic audio
  (see [VERIFICATION.md](VERIFICATION.md)).
- Lighthouse Memory has a working key but no storage attached; it is optional and non-blocking.

What remains: import the repository into Vercel, set the environment variables, deploy and run
the checklist.

Some networks' DNS refuses to resolve `*.neon.tech` (`nslookup` reports `Query refused`). Local
database scripts (`db:migrate`, `db:seed`) then cannot reach Neon. Set the network adapter's DNS
to `1.1.1.1` or `8.8.8.8` before running them. Vercel resolves Neon normally.

## Environments

| Environment | Database | How |
|---|---|---|
| Local development | PGlite directory `./.pglite` | `DATABASE_URL` unset |
| Unit/integration tests | In-memory PGlite | `PGLITE_MEMORY=1` |
| Playwright E2E | PGlite `./.pglite-e2e` on port 3300 | `npm run test:e2e` |
| Production/preview | Neon PostgreSQL | `DATABASE_URL` set; required on Vercel |

If `VERCEL` is set and `DATABASE_URL` is missing, the server throws
`DATABASE_URL is required in deployed environments` rather than silently creating a local
database.

## Environment variables

Server-side only. Never prefix a secret with `NEXT_PUBLIC_`.

### Required

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | Neon PostgreSQL connection string used by `@neondatabase/serverless` `Pool` |
| `BETTER_AUTH_SECRET` | Session signing secret; long random string (`npx @better-auth/cli secret`) |
| `BETTER_AUTH_URL` | Public origin, e.g. `https://bol-sakhi.example.org`; used for trusted origins and cookies |

### Optional — voice providers

Unconfigured providers report `isConfigured() === false` and are skipped; the deterministic
engine and typed input still work.

| Variable | Default / notes |
|---|---|
| `SARVAM_API_KEY` | Sarvam STT/TTS/LLM |
| `GROQ_API_KEY` | Groq STT/LLM |
| `OPENAI_API_KEY` | OpenAI STT/TTS/LLM |
| `ANTHROPIC_API_KEY` | Recognised in diagnostics; no adapter is registered by default |
| `GNANI_API_KEY` | Recognised in diagnostics; no adapter is registered by default |
| `STT_ORDER` | `sarvam,groq,openai` |
| `TTS_ORDER` | `sarvam,openai` |
| `LLM_ORDER` | `sarvam,openai,anthropic` (code default is `sarvam,groq,openai`) |

Model and endpoint overrides (all optional, defaults in `src/lib/voice/server/config.ts`):

`SARVAM_BASE_URL`, `SARVAM_STT_MODEL` (`saaras:v4`), `SARVAM_STT_MODE` (`codemix`),
`SARVAM_TTS_MODEL` (`bulbul:v3`), `SARVAM_TTS_SPEAKER`, `SARVAM_TTS_SAMPLE_RATE`,
`SARVAM_TTS_PACE`, `SARVAM_LLM_MODEL`;
`GROQ_BASE_URL`, `GROQ_STT_MODEL` (`whisper-large-v3`), `GROQ_LLM_MODEL`;
`OPENAI_BASE_URL`, `OPENAI_STT_MODEL`, `OPENAI_TTS_MODEL`, `OPENAI_TTS_VOICE`,
`OPENAI_LLM_MODEL`, `OPENAI_LLM_REASONING_EFFORT`.

### Optional — voice limits and timeouts

| Variable | Default |
|---|---|
| `VOICE_MAX_REQUESTS_PER_MINUTE` | 30 (per user, per server instance) |
| `VOICE_MAX_AUDIO_SECONDS` | 30 |
| `VOICE_MAX_AUDIO_BYTES` | 4,000,000 |
| `VOICE_MAX_TTS_CHARS` | 600 |
| `VOICE_STT_TIMEOUT_MS` | 12,000 |
| `VOICE_TTS_TIMEOUT_MS` | 8,000 |
| `VOICE_LLM_TIMEOUT_MS` | 8,000 |
| `VOICE_MAX_RETRIES` | 1 (capped at 1, same provider, retryable errors only) |
| `VOICE_BREAKER_THRESHOLD` | 3 consecutive failures |
| `VOICE_BREAKER_COOLDOWN_MS` | 60,000 |

### Optional — demo plausibility limits

Not official ICDS rules.

| Variable | Default |
|---|---|
| `LIMIT_MAX_ATTENDANCE` | 80 |
| `LIMIT_MAX_THR` | 300 |
| `LIMIT_CHILD_MIN_KG` / `LIMIT_CHILD_MAX_KG` | 1.5 / 30 |
| `LIMIT_ADULT_MIN_KG` / `LIMIT_ADULT_MAX_KG` | 30 / 130 |
| `LIMIT_WEIGHT_DROP_KG` | 0.3 |

### Optional — Memory, local DB and tests

| Variable | Purpose |
|---|---|
| `LIGHTHOUSE_API_KEY` | Enables the optional Memory mirror |
| `LIGHTHOUSE_MEMORY_URL` | Override the MCP endpoint (default `https://memory-api.lighthouse.storage/mcp`) |
| `PGLITE_DIR` | Local PGlite directory (default `./.pglite`) |
| `PGLITE_MEMORY` | `1` → in-memory PGlite (tests) |
| `E2E_PORT` / `E2E_BASE_URL` | Playwright target (default 3300 / `http://localhost:3300`) |

Vercel supplies `VERCEL_URL` and `VERCEL_PROJECT_PRODUCTION_URL`; both are added to trusted
origins automatically.

## Deploy to Vercel + Neon

### 1. Create the database

Create a Neon PostgreSQL project (Neon console or the Vercel Marketplace integration). Copy a
connection string that works with the serverless **WebSocket** driver used by the code
(`new Pool({ connectionString })`), including TLS parameters. Do not use a local Postgres
assumption: PGlite is only the fallback when `DATABASE_URL` is empty.

### 2. Import the repository into Vercel

- Framework preset: Next.js.
- Build command: `npm run build`; install command: `npm install`.
- Node version: the version used by the lockfile/team standard (Next 16 requires a supported
  Node release).
- Do not add a custom output directory.

### 3. Set environment variables

In Vercel → Project → Settings → Environment Variables, add at least `DATABASE_URL`,
`BETTER_AUTH_SECRET`, `BETTER_AUTH_URL` for Production (and Preview if you will test there).
Add voice keys only when you have them. Changing `BETTER_AUTH_URL` later invalidates the
trusted-origin assumption for old links; set it to the final domain before the demo.

### 4. Apply migrations to Neon

From a trusted machine, with the Neon URL in the environment (PowerShell):

```powershell
$env:DATABASE_URL = "postgres://USER:PASSWORD@HOST/DB?sslmode=require"
npm run db:migrate
```

`runMigrations()` detects Neon and applies `drizzle/0000_init.sql` through the Drizzle Neon
migrator. Run it once per database; it is not part of the Vercel build.

### 5. Seed only a demo database

```powershell
$env:DATABASE_URL = "postgres://…"
npm run db:seed
```

**This truncates every application table and creates accounts with the published demo password
`sakhi-demo-2026`.** Never run it against a database containing real data, and never leave a
production deployment with demo accounts enabled for public access.

### 6. Deploy and verify

Deploy from Vercel (or `vercel --prod` if you use the CLI). The app must not be considered live
until every item in the checklist passes.

## Verification checklist

Run against the deployed URL (replace `$base`). The session cookie is stored in `$session` by
`-SessionVariable`.

```powershell
$base = "https://YOUR-DEPLOYMENT"
Invoke-RestMethod "$base/api/health"
# expect ok:true, db:"neon"
```

| # | Check | How | Pass condition |
|---|---|---|---|
| 1 | Health | `GET /api/health` | 200, `db: "neon"` |
| 2 | Unauthenticated denial | `GET /api/worker/bootstrap` with no session | 401 `unauthenticated` |
| 3 | Sign-in | `POST /api/auth/sign-in/email` as `sunita@demo.bolsakhi.in` | 200, session cookie set |
| 4 | Worker snapshot | `GET /api/worker/bootstrap` | 200, centre AWC-12, beneficiaries and tasks present |
| 5 | Worker cannot supervise | `GET /api/sup/dashboard` as Sunita | 403 `forbidden` |
| 6 | Supervisor dashboard | Sign in as `meena@demo.bolsakhi.in`; `GET /api/sup/dashboard` | 200, 3 centres, metrics/trend/workload |
| 7 | Cross-centre denial | As `rekha@demo.bolsakhi.in`, `GET /api/sup/beneficiaries?centre=ctr_rampur` | 403 `forbidden` |
| 8 | Write + idempotency | As a worker, `POST /api/ops` once with a new `clientOpId`; repeat the same body | First `applied`, second `duplicate`; only one record |
| 9 | Duplicate day | Create a second daily record for the same centre/date with a new op id | Op result `conflict` / `duplicate_record` |
| 10 | Review locking | Submit a review with an old `recordVersion` | 409 `conflict`, `details.currentVersion` |
| 11 | CSV export | `GET /api/export/daily` as Meena | 200 `text/csv`, BOM, synthetic-data comment line |
| 12 | Diagnostics | `GET /api/diagnostics` as Meena | 200, no key values, DB latency, provider stats |
| 13 | Voice without keys | `POST /api/voice/speak` with text | 502 `not_configured` (expected) |
| 14 | Voice health | `GET /api/voice/health` | 200, providers show configured:false |
| 15 | Memory status | `GET /api/diagnostics` → `memory` | `storage_not_attached` until storage is attached |
| 16 | Offline queue | Load the worker app, go offline, save, reconnect | Queued op syncs once; no duplicate row |
| 17 | Service worker | Production load of `/w` (once screens exist), then offline reload | Cached shell renders; `/api/*` never served from cache |
| 18 | Sign-out clears data | Sign out, inspect IndexedDB/Cache Storage | Snapshots/drafts/caches cleared; only non-done queue rows remain |

Items 16–17 require the worker screens, which are **not on `feature-bol-sakhi-2`** yet. Until
they merge, verify the queue at the unit level (`npm test`) and the APIs with the commands
above.

## Local and CI commands

```powershell
npm install
Copy-Item .env.example .env.local   # set BETTER_AUTH_SECRET
npm run db:migrate
npm run db:seed
npm run dev                          # http://localhost:3000
```

| Command | Notes |
|---|---|
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | ESLint |
| `npm test` | Vitest: domain, server, voice, i18n. Uses in-memory PGlite and fake IndexedDB |
| `npm run test:e2e` | Playwright on port 3300, seeds `./.pglite-e2e`, mobile + desktop projects |
| `npm run build` | Production build |
| `npm run bench` | Broken: `scripts/benchmark.ts` is missing; use `src/lib/domain/bench.ts` if you add a runner |

`playwright.config.ts` starts `next dev` on port 3300 when `E2E_BASE_URL` is unset; it reuses an
existing server on that port and seeds before the run. The supervisor/desktop project matches
only `supervisor|layout|api` spec files.

## Troubleshooting

| Symptom | Cause / fix |
|---|---|
| `DATABASE_URL is required in deployed environments` | Vercel environment without `DATABASE_URL`; set it and redeploy |
| `relation "users" does not exist` | Migrations were not applied to that database; run `npm run db:migrate` with the same URL |
| Sign-in returns 403/invalid origin | Send an `Origin` header in scripts, and set `BETTER_AUTH_URL` to the deployed origin |
| PGlite error about a locked directory | Two dev servers share `./.pglite`; stop one or set a different `PGLITE_DIR` |
| Port already in use | Find the owner with `Get-NetTCPConnection -LocalPort 3000`; use another port rather than killing all Node processes |
| Voice returns 502 `not_configured` | Expected without provider keys; configure a key or use typed input |
| Memory returns `storage_not_attached` | Attach storage in the Lighthouse dashboard; optional |
| E2E uses old data | Delete only the project-local `./.pglite-e2e` directory and re-run; the global setup reseeds |
| `npm run bench` fails | Known broken script path (see above) |

## Rollback and data

- **App rollback**: promote the previous Vercel deployment (or redeploy the previous commit).
- **Migrations**: only `0000_init.sql` exists, so there is no down migration. Schema changes in
  this prototype are forward-only; restore a Neon branch/snapshot if needed.
- **Data reset**: `npm run db:seed` destroys and recreates the demo world. There is no backup
  or retention automation in the app.
- **Secrets**: rotate `BETTER_AUTH_SECRET` only deliberately — it invalidates existing sessions
  and the Memory pseudonym tags (old tags become unreachable).
