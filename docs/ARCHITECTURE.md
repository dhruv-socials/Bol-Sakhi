# Architecture

> The full, current technical reference (voice mode, wake word, assistant layer, performance, deployment) is [TECHNICAL.md](TECHNICAL.md). This page is the request-flow and module overview.

Bol Sakhi 2.0 is a single Next.js 16 application. It serves server-rendered route handlers,
runs the domain engine and voice providers on the server, and keeps a worker's device usable
offline with IndexedDB and a service-worker shell.

Status labels used here: **Implemented** (code exists and is exercised by tests), **Implemented
(not externally verified)** (code exists, but the external service was never reachable with a
real key), **Planned** (specified, not in this branch), **Blocked** (waiting on an external
account/credential).

## Runtime shape

```
Browser (worker / supervisor)
  ├─ React pages: /login, /w/* (worker), /s/* (supervisor), /design
  ├─ src/lib/client/*        API wrapper, worker data provider, draft→op conversion
  ├─ src/lib/offline/*       Dexie queue + snapshot cache, sync driver
  ├─ src/lib/domain/*        pure extraction/confirmation/prompt/flow engine (no IO)
  ├─ src/lib/voice/client/*  microphone capture, VAD, browser STT, TTS playback
  └─ public/sw.js            app-shell cache (never caches /api)

HTTP (same origin, cookie session)
  └─ src/app/api/**/route.ts
       └─ requireActor / getActor            (Better Auth session → DB role + centres)
            └─ src/server/services/*         business rules, transactions
                 ├─ src/server/db/*          Drizzle; Neon in prod, PGlite locally
                 └─ src/lib/voice/server/*   provider router (STT/TTS/LLM) + telemetry
```

The important boundary: **React components never talk to the database.** Every read and write
goes through a route handler that re-derives the actor from the session and the database.

## Request flow

### Read request

1. The browser calls a route with the session cookie.
2. `route()` (`src/server/http/errors.ts`) wraps the handler. It maps `HttpError` and
   `ZodError` to a JSON envelope and turns anything else into a generic 500.
3. `requireActor(req, roles?)` (`src/server/auth/guard.ts`) calls Better Auth
   `getSession({ headers })`, then `loadActor(db, userId)`.
4. `loadActor` reads `users.role`, `users.preferredLang`, `users.active`, and the actor's
   active memberships. Admin gets every centre; everyone else gets the centres where they
   hold an active membership with their own role. A deactivated user resolves to `null` →
   401.
5. The service performs queries scoped with `inArray(centreId, actor.centreIds)`; a specific
   `centre` query parameter is checked with `assertCentre`.
6. The handler returns `{ ok: true, data }`. Worker bootstrap and a few lists set
   `cache-control: private, no-store`; auth responses are never shared.

### Write request (`POST /api/ops`)

Every worker write — online or later from the offline queue — uses one envelope:

```
{ ops: [ { clientOpId: uuid, type, payload, createdAt? }, ... ] }   // 1..50 ops
```

`applyOps` runs **one transaction per operation**:

1. Insert the `client_op_id` into `sync_ops` with `ON CONFLICT DO NOTHING`. This is the
   idempotency claim; a concurrent duplicate cannot run domain writes.
2. If the claim is lost, return the stored result with status `duplicate`. Reusing another
   user's or another op type's id is rejected with `op_id_reused`.
3. Otherwise dispatch to `createDailyRecord`, `createHomeVisit`, `createBeneficiary`,
   `correctRecord`, `startTask` or `markFeedbackSeen`.
4. Store the result on the `sync_ops` row and return it.

Operation results are **per op**, not per HTTP request: a batch can contain applied,
duplicate, conflict and rejected results together, and the HTTP status stays 200.

Conflicts and rejections are deliberately not persisted as "applied": a corrected retry with a
new `clientOpId` works, and replaying the same id re-evaluates the current state.

Authorization, limits and conflict rules are described in
[docs/API.md](API.md) and [docs/PRIVACY_SECURITY.md](PRIVACY_SECURITY.md).

## Modules

### Domain engine — `src/lib/domain/` (Implemented + tested)

Pure TypeScript with no runtime dependencies, so it runs in the browser, in Node tests and on
the server.

| File | Responsibility |
|---|---|
| `types.ts` | Shared contracts: languages, intents, drafts, extraction results, flow events/effects |
| `extract.ts` | Deterministic extraction of attendance, meals, THR, weights, visits, beneficiaries, observations, self-corrections |
| `numbers.ts` | Digits and number words in en/hi/ta/te, units, decimals |
| `lexicon.ts`, `script.ts`, `match.ts` | Keyword lexicon, script detection, beneficiary name matching and disambiguation |
| `confirm.ts` | Confirmation/denial classification (never treats unclear text as "yes") |
| `validate.ts` | Field validation and limits |
| `prompts.ts` | Read-back and question rendering in the four languages |
| `flow.ts` | Pure reducer `step(ctx, event, deps) → { ctx, effects }` |
| `concerns.ts`, `bench.ts` | Concern derivation and benchmark fixtures |

`flow.ts` encodes the safety invariant: a `save` effect is produced only from
`awaiting_confirmation` on an explicit confirmation, and only when validation has no errors.
Silence, unclear replies and STT failures never save. Only fields with evidence spans are
merged into a draft.

### Server services — `src/server/services/` (Implemented + tested)

| File | Responsibility |
|---|---|
| `ops.ts` | Idempotent op application, record creation/correction, task completion, versioning |
| `worker.ts` | `workerBootstrap` snapshot, `recordDetail`, worker-safe concern redaction |
| `supervisor.ts` | Dashboard, lists, assignments, tasks, review queue/actions |
| `concerns.ts` | Recompute concern flags after visit create/correct (weight decrease, observations) |
| `limits.ts` | Env-configurable demo plausibility limits |
| `sim.ts` | Per-user failure-simulation flags, only settable by supervisors of that worker |
| `memory.ts` | Optional Lighthouse Memory mirroring of non-sensitive preferences |

### Auth and HTTP — `src/server/auth/`, `src/server/http/`

- `auth/config.ts`: Better Auth with the Drizzle adapter (`usePlural: true`), email/password,
  `disableSignUp: true`, 14-day sessions, 5-minute cookie cache, rate limit 30 requests per
  60 s, secure cookies in production, `nextCookies()` plugin.
- `auth/guard.ts`: `getActor`, `loadActor`, `requireActor`, `assertCentre`,
  `assertManagedWorker`, plus `requireSession` for voice routes.
- `http/errors.ts`: `HttpError` + helpers and the route wrapper. Error envelope is
  `{ ok: false, error, message, details? }`.

Better Auth owns `/api/auth/[...all]`; the app never implements its own password handling.

### Voice layer — `src/lib/voice/` (Implemented, not externally verified)

- **Server router** (`server/router.ts`): env-ordered fallback chains for STT, TTS and LLM,
  per-attempt timeouts, at most one retry for retryable errors, per-provider circuit breaker
  (`VOICE_BREAKER_THRESHOLD`, `VOICE_BREAKER_COOLDOWN_MS`), health metrics. It never fabricates
  output: if every provider fails it throws `AllProvidersFailedError` with the attempt list.
- **Providers**: Sarvam (STT/TTS/LLM), Gnani Vachana (STT), Groq (STT/LLM), OpenAI (STT/TTS/LLM). A provider
  without its key reports `isConfigured() === false` and is skipped. Model ids are
  env-overridable; defaults and doc verification are recorded in `src/lib/voice/PROVIDERS.md`.
- **LLM assist** (`server/llm-extract.ts`): only used when the deterministic result is
  ambiguous. Every LLM value is re-verified against the transcript; unsupported values are
  dropped. The LLM never receives instructions from the transcript.
- **Telemetry** (`server/telemetry.ts`): provider events (provider, layer, ok/latency,
  error kind) persisted to `provider_events`. No transcripts, no secrets.
- **Client**: `client/capture.ts` (MediaRecorder), `vad.ts`, `browser-stt.ts` (Web Speech
  fallback), `transcribe-client.ts`, `speak.ts`, plus `hooks/voice/useVoiceCapture.ts` and
  `useSpeaker.ts`.
- **Simulation** (`server/simulation.ts`, `services/sim.ts`): per-user flags for STT timeout /
  total STT failure / LLM failure / TTS failure / sync failure, toggled from diagnostics.
- **Session controller**: `src/lib/client/use-sakhi-session.ts` (Implemented) joins capture →
  transcribe → domain `step` → speech/draft/save on `/w/talk`.
- **Dock and assistant**: `src/lib/client/use-voice-command.ts` drives the app by voice
  (grammar → screen words → `/api/voice/assist`); wake word in `client/wake-word.ts` +
  `src/lib/domain/wake.ts`. See [TECHNICAL.md §10](TECHNICAL.md#10-the-voice-system).

### Offline layer — `src/lib/offline/`, `public/sw.js` (Implemented)

See [docs/OFFLINE_SYNC.md](OFFLINE_SYNC.md) for the full contract. Summary:

- All writes are enqueued in Dexie first, then flushed to `/api/ops`; `clientOpId` makes
  retries exactly-once.
- Exponential backoff with jitter, automatic retry on `online`, manual retry, 401 pauses the
  queue without dropping work, conflicts/rejections become `needs_attention`.
- The service worker caches the worker app shell and immutable build assets; it never caches
  `/api/*`.

### UI — `src/app/`, `src/components/`

- `/login` signs in with Better Auth and sends workers to `/w` and supervisors to `/s`.
- Worker app `src/app/w/`: home with daily briefing, `talk` (voice session), `tasks`,
  `beneficiaries`, `records` (history, versions, corrections, printable entry sheet), `settings`.
- Supervisor app `src/app/s/`: dashboard, centres, workers, beneficiaries, assignments, tasks,
  reviews, diagnostics and CSV export.
- `src/components/{worker,supervisor,voice,ui,brand}` hold the shared design system; the
  `/design` routes document it.

The Playwright specs in `tests/e2e/` exercise these screens on mobile and desktop.

### i18n — `src/lib/i18n/` (Implemented + tested)

`t(lang, key, params)` with typed catalogues for en/hi/ta/te, dotted keys derived from the
English catalogue, English fallback, then the key itself. The four `locales/*.ts` files are
typed as `typeof en`, so a missing key is a build error.

## Design and data decisions

- **One write path.** There is no per-screen write endpoint; `POST /api/ops` is the only worker
  write API. This is what makes offline replay safe.
- **Server-owned identity.** Role, jurisdiction and language always come from `users` and
  `memberships`, never from a request body or client store.
- **Append-only history.** `record_versions` keeps every version with the actor and reason;
  current rows carry `version`, and corrections use `baseVersion` optimistic locking.
- **Concerns, not diagnoses.** `concern_flags` stores the observation codes/numbers that
  triggered review, with `superseded_at` when a correction removes the reason.
- **Synthetic data by construction.** `db:seed` truncates the demo tables and rebuilds a world
  relative to today's IST date. It is not a production provisioning tool.
- **No audio retention.** The server transcribes audio and stores text evidence, not the
  recording.

## Non-goals on this branch

- Native mobile apps, SMS/IVR channels, and government-system integrations.
- Real-time collaboration (the client polls on an interval; there are no websockets).
- Automated retention/deletion jobs, consent capture and DPDP paperwork.
- Any claim of clinical accuracy: concern flags are review prompts for a human.
