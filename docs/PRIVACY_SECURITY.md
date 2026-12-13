# Privacy and security

This document describes what the code actually enforces, and where the remaining gaps are. It
is written for a prototype handling **synthetic demo data**. Do not treat it as a compliance
statement for real ICDS or personal data.

Status: authentication, authorization and data minimisation described here are
**Implemented** and partly covered by `tests/e2e/api-security.spec.ts` and
`tests/server/*`. Items under [Known gaps](#known-gaps) are **not implemented**.

## 1. Authentication

| Control | Implementation |
|---|---|
| Method | Better Auth email + password (`/api/auth/[...all]`) |
| Self sign-up | Disabled (`disableSignUp: true`); accounts come from the seed or provisioning |
| Password length | Minimum 8 characters (Better Auth `minPasswordLength`) |
| Password storage | Better Auth credential account rows (`accounts.password`, hashed by Better Auth) |
| Sessions | 14-day expiry, refreshed at most once per day (`updateAge` 24 h) |
| Cookie cache | 5 minutes (session payload only, not role decisions) |
| Session cookie | Secure cookies in production (`useSecureCookies`) |
| Auth rate limit | 30 requests / 60 s window (Better Auth rate limit) |
| Trusted origins | Localhost in development; `BETTER_AUTH_URL`, `VERCEL_URL`, `VERCEL_PROJECT_PRODUCTION_URL` in deployment |
| Deactivated users | `users.active = false` makes `loadActor` return `null` → 401 on every route |

`BETTER_AUTH_SECRET` signs sessions. A deployment without it is misconfigured; generate one with
`npx @better-auth/cli secret` (or `openssl rand -base64 32`) and keep it server-side.

There is no MFA, no password reset flow in this branch, and no device-bound credential.

## 2. Authorization

Every application route calls `requireActor`. Role and jurisdiction are loaded **from the
database on every request** (`loadActor`), not from the cookie payload, a header, local storage
or a request body. The 5-minute cookie cache only avoids re-reading the session; it does not
cache the role.

| Rule | Code |
|---|---|
| Unauthenticated or deactivated | 401 `unauthenticated` |
| Role not allowed for the route | 403 `forbidden` |
| Specific `centre` outside jurisdiction | 403 `forbidden` (`assertCentre`) |
| Worker reading another worker's record/beneficiary | 404 `not_found` (existence not disclosed) |
| Supervisor managing a worker | `assertManagedWorker`: every active worker membership must be inside the supervisor's centres, else 403 |
| Worker writes | `workerCentre` requires the worker role and an active membership; ops are scoped to that centre |
| Home visit | Beneficiary must be active, in the worker's centre, and actively assigned to that worker (`not_assigned`) |
| Corrections | Worker may correct only records they recorded; supervisors/admins only within jurisdiction |
| Simulation flags | Supervisor/admin, and only for self or a fully managed worker |
| Admin | Implicitly holds every centre (read/write across the demo district) |

Cross-centre denial is tested: Rekha (east block) cannot read Rampur data, and a worker cannot
call supervisor endpoints (`tests/e2e/api-security.spec.ts`).

## 3. Data minimisation

| Data | Where it lives | Notes |
|---|---|---|
| Account identity | `users`, `accounts` | Name, email, optional phone, language, role, active flag |
| Organisation | `blocks`, `centres`, `memberships` | Synthetic demo org |
| Beneficiary | `beneficiaries` | Name, aliases, category, DOB/EDD, guardian name, display id |
| Field records | `daily_records`, `home_visits` | Counts, weights, observation codes, free-text notes |
| Evidence | `evidence` jsonb on records | Transcript text and evidence spans; **no audio** |
| Versions | `record_versions` | Every version with actor and reason (append-only) |
| Reviews/concerns | `reviews`, `concern_flags` | Supervisor feedback, review status, observation codes |
| Audit | `audit_logs` | Actor, action, entity, centre, small meta |
| Telemetry | `provider_events` | Provider, layer, ok/latency, error kind — no content |
| Preferences | `user_preferences` | Language, quiet/noisy/hands-free, memory opt-in, sim flags |
| Local device | IndexedDB + Cache Storage | Snapshot, drafts, queue, app shell; see §6 |

Deliberate minimisation choices in the code:

- Raw audio is never written to disk or the database. `/api/voice/transcribe` forwards it to the
  provider and returns text.
- Transcripts are capped (20 turns × 2000 chars per record) and stored only as evidence for a
  record, not as a separate conversation log.
- Provider telemetry stores no transcript and no key.
- `GET /api/diagnostics` returns booleans for configured keys, never values.
- The worker-facing API redacts weight-decrease details to the current weight only, because the
  previous weight may belong to another worker's visit.
- Error responses never include stack traces or database messages; unexpected errors return
  `{ error: "internal", message: "Something went wrong" }`.

## 4. Voice privacy

When a provider key is configured, audio and/or transcript text leaves the server:

| Route | Sent to provider | Stored by Bol Sakhi |
|---|---|---|
| `POST /api/voice/transcribe` | Audio blob, MIME type, language hint | Returned transcript; if the client saves a record, that transcript becomes evidence text |
| `POST /api/voice/speak` | Text to speak, language | Nothing |
| `POST /api/voice/interpret` | Transcript, language, deterministic extraction | Only the verified values the client then saves |
| `GET /api/voice/health` | Nothing | Nothing |

Additional controls:

- Per-user, per-instance sliding-window limit (`VOICE_MAX_REQUESTS_PER_MINUTE`, default 30/min)
  with `retry-after`. This is abuse damping, not a global quota: each warm server instance has
  its own map, and a cold start resets it.
- Audio size/time caps (`VOICE_MAX_AUDIO_BYTES` ≈ 4 MB, `VOICE_MAX_AUDIO_SECONDS` 30) prevent
  unbounded uploads.
- The router never fabricates a transcript. If every provider fails, the route returns 502 with
  the attempt list and the client must fall back to browser STT, typed input, or retry.
- The LLM assist receives the transcript but is instructed to return only field values; every
  proposed value is re-verified against the transcript and unsupported values are dropped.
- Provider failures are classified (`not_configured`, `timeout`, `rate_limited`,
  `quota_exhausted`, `auth_failed`, `network`, `invalid_response`, `unsupported`,
  `simulated_failure`) without exposing credentials.

What is **not** handled here: provider-side retention, data-processing agreements, regional
storage, or consent for sending voice audio to a third party. Those are deployment/legal
prerequisites before real use.

## 5. Lighthouse Memory boundary

`src/server/services/memory.ts` mirrors **non-sensitive interaction preferences only** to an
optional Lighthouse Memory MCP endpoint.

Allowed payload (the exact text is built by `preferenceMemoryText`):

- interface language,
- spoken reply language,
- quiet mode on/off,
- noisy-place mode on/off,
- hands-free listening on/off.

Never sent: beneficiary names or ids, transcripts, observations, weights, notes, audio, dates of
birth, centre names, emails, session data or any credential.

Additional properties:

- **Opt-in per user** (`user_preferences.memory_opt_in`, default false). Opting out also deletes
  anything previously stored for that user.
- **Pseudonymous tag**: `u-` + first 16 hex chars of `sha256(BETTER_AUTH_SECRET + ":" + userId)`.
  No raw user id or name is sent.
- **Source of truth is PostgreSQL** (`user_preferences`). The Memory write is best-effort,
  non-blocking, with a 4 s timeout; failures are returned as a status, never thrown into the
  request path.
- **Deletion** lists memories by tag and forgets each id; `memoryOptIn: false` triggers it
  automatically.
- Statuses returned: `not_configured`, `user_not_opted_in`, `storage_not_attached`,
  `unreachable`, `error`, `deleted`.

Current blocker: the key authenticates, but the Lighthouse account has **no storage attached**,
so `memoryHealth()` reports `enabled: true, synced: false, reason: "storage_not_attached"`.
Nothing about this is required for the app to work.

## 6. On-device storage and sign-out

| Item | Behaviour |
|---|---|
| `localStorage["bolsakhi:lastUser"]` | Last signed-in user id; used to load the cached snapshot instantly |
| IndexedDB `snapshots` / `drafts` / `meta` | Cleared on sign-out and when a different account signs in on the same device |
| IndexedDB `queue` | **Preserved** across sign-out; only `done` rows are deleted. Pending/failed work is user-scoped and only flushed for its owner |
| Cache Storage | `postMessage("clear")` deletes all service-worker caches on sign-out |
| Service worker | Registered only in production; never caches `/api/*` |

Implication: a lost or shared device can contain a snapshot of beneficiary data and unsent ops
for the last user until that user signs out or the browser storage is cleared. There is no
remote wipe, device lock, or encryption-at-rest implemented by the app (browser storage is not
encrypted by Bol Sakhi).

## 7. Other protections

- **Idempotency** prevents duplicate records from retries (`sync_ops` claim, unique indexes).
- **Optimistic locking** (`version` / `baseVersion`) prevents a supervisor review or worker
  correction from overwriting a concurrent change; stale writes return 409 with the current
  version.
- **Server-side plausibility checks** (attendance, meals vs attendance, THR, weight ranges,
  future dates) reject likely mis-hearings before storage. These are demo limits, not official
  rules.
- **CSV export** neutralises spreadsheet formula injection (`=`, `+`, `-`, `@`, fullwidth
  variants) and marks the file as synthetic in the first line.
- **Audit trail** records creates, corrections, assignments, task changes and reviews with the
  actor and centre.
- **Transaction boundaries** mean a failed assignment/task/review leaves no partial state.

## 8. Known gaps

| Gap | Impact / mitigation |
|---|---|
| No consent capture or privacy notice in-app | Must be added before real beneficiary data |
| No retention or deletion job | Records, versions, audit and telemetry grow indefinitely |
| No field-level encryption | Relies on database/provider encryption; PGlite is a plain local directory |
| Third-party voice processing | Audio/transcripts go to Sarvam/Groq/OpenAI when keys are configured; no DPA or region control in code |
| Rate limiting is per instance | Not a global quota; cold starts reset it |
| No MFA, no password reset | Accounts are provisioned; a stolen password is usable until deactivated |
| Shared-device residue | Queue and caches can outlive sign-out (see §6); no remote wipe |
| Admin is all-powerful | Admin holds every centre implicitly; no separation of duties |
| No audit UI | Audit rows are written but not surfaced in a screen |
| Synthetic data only | The seed truncates tables; never point it at real data |
| Screens not on this branch | No login UI yet, so browser-level session UX is unverified |

## 9. Reporting a problem

Do not open a public issue containing a credential, beneficiary data, transcript or the master
prompt. Remove secrets from logs and report the class of issue (route, role, expected vs actual)
without the sensitive payload.
