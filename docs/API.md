# API reference

Everything is served by the Next.js app under `/api`. Requests and responses are JSON unless
noted. Status labels: **Implemented** routes exist in `src/app/api`; **tested** routes are
covered by `tests/server/*` or `tests/e2e/api-security.spec.ts`.

## Conventions

### Authentication

Better Auth cookie sessions. Sign in with `POST /api/auth/sign-in/email`; the browser then sends
the session cookie automatically. There is no bearer-token or API-key path for application
routes. All application routes except `/api/health` and the Better Auth handler require a
session.

### Success envelope

Most application routes return:

```json
{ "ok": true, "data": { } }
```

`/api/ops` returns `{ "ok": true, "results": [ ... ] }`, `/api/export/daily` returns CSV, and
voice routes return their own shapes (§7).

### Error envelope

```json
{
  "ok": false,
  "error": "conflict",
  "message": "A daily record already exists for this date",
  "details": { "recordId": "...", "version": 1 }
}
```

| `error` | HTTP | Typical cause |
|---|---|---|
| `unauthenticated` | 401 | No/expired session, or a deactivated user |
| `forbidden` | 403 | Wrong role, centre outside jurisdiction, worker outside jurisdiction, inactive worker target |
| `not_found` | 404 | Unknown id, record outside your centres, a worker reading another worker's record |
| `bad_request` | 400 | Business-rule rejection (date range, missing follow-up details, mismatched centre, invalid JSON body) |
| `validation` | 400 | Zod schema failure; `details` is `[{ path, message }]` |
| `conflict` | 409 | Stale review version, beneficiary already assigned to another worker |
| `internal` | 500 | Unexpected error; message is always `"Something went wrong"` |
| `simulated_sync_failure` | 503 | Diagnostics flag `syncFail` is on for the caller |

Zod errors are produced for any body/query that fails the schema in `src/lib/api/ops.ts`,
`src/server/services/supervisor.ts` or the route file.

### Roles

`worker`, `supervisor`, `admin`. Role and centres are always loaded from the database, never
from the request. `admin` implicitly holds every centre.

---

## 1. Auth — `/api/auth/[...all]` (Implemented + tested)

Better Auth's Next.js handler. Relevant endpoints:

| Method | Path | Notes |
|---|---|---|
| POST | `/api/auth/sign-in/email` | `{ email, password }`; sets the session cookie. Send `Origin` in tests |
| POST | `/api/auth/sign-out` | Clears the session |
| GET | `/api/auth/get-session` | Current session or `null` |

Sign-up is disabled (`disableSignUp: true`), so `POST /api/auth/sign-up/email` is rejected by
Better Auth. Accounts are created by the seed, or by a supervisor/admin provisioning process
(not implemented as an endpoint).

Demo credentials: see the README table; password `sakhi-demo-2026`.

---

## 2. Worker data

### `GET /api/worker/bootstrap` (Implemented + tested)

Role: **worker** only.

Returns the complete offline snapshot. Response `data`:

| Field | Shape |
|---|---|
| `me` | `{ id, name, role, lang }` |
| `centre` | `{ id, code, name, village }` or `null` |
| `summary` | `{ today, visitsDue, followUps, overdue, upcoming, dailyRecordDone, unseenFeedback }` |
| `beneficiaries[]` | `{ id, displayId, name, aliases[], category, dateOfBirth, expectedDeliveryDate, guardianName, assignedAt, ageMonths?, lastVisit: { date, weightKg } \| null }` |
| `tasks[]` | Open/recent tasks assigned to the worker, with `createdByName` |
| `visits[]` | First 60 of the worker's visits |
| `visitHistory[]` | Up to 300 of the worker's visits |
| `dailyRecords[]` | Worker's latest 30 daily records at their centre |
| `feedback[]` | Latest 30 reviews of the worker's records, with `supervisorName`, `seenByWorkerAt` |
| `prefs` | `user_preferences` row or `null` |
| `generatedAt` | ISO timestamp |

Behaviour: only beneficiaries with an **active assignment** to this worker are included;
records are limited to the worker's own centre and own `workerId`; weight-decrease concern
details are redacted for workers (they see only the current weight).

Errors: 401, 403 (non-worker).

### `POST /api/ops` (Implemented + tested)

Role: any authenticated actor; only workers can create field data (the ops themselves reject
other roles with `forbidden` as an op result).

Body: `{ ops: ClientOp[] }`, 1–50 entries. Common envelope:

```json
{
  "ops": [{
    "clientOpId": "0b6f3c1e-7a1e-4f1e-9f3e-2c1b0a9d8e7f",
    "type": "daily_record.create",
    "payload": { },
    "createdAt": "2026-12-13T06:00:00.000Z"
  }]
}
```

`clientOpId` must be a UUID. It is the idempotency key: replaying the same id returns the
stored result with status `duplicate`.

Success: HTTP 200

```json
{
  "ok": true,
  "results": [{
    "clientOpId": "…",
    "status": "applied",
    "entityId": "…",
    "version": 1
  }]
}
```

`status` is one of `applied`, `duplicate`, `conflict`, `rejected`. Non-applied results carry
`error: { code, message, details? }`. A batch can mix statuses.

HTTP-level errors: 400 `validation` (bad envelope), 401, 503 `simulated_sync_failure`.

#### Operation types

**`daily_record.create`**

```json
{
  "date": "2026-12-13",
  "attendance": 28,
  "hotMeals": 26,
  "thrDistributed": 14,
  "taskId": "optional task id",
  "evidence": { "transcripts": [], "fields": {} }
}
```

Rules and op errors (`error.code`):

| Code | Status | When |
|---|---|---|
| `forbidden` | rejected | Actor is not a worker |
| `no_centre` | rejected | Worker has no active membership |
| `future_date` | rejected | Date later than tomorrow (IST) |
| `meals_exceed_attendance` | rejected | `hotMeals > attendance` |
| `implausible` | rejected | `attendance > LIMIT_MAX_ATTENDANCE` (default 80) |
| `thr_exceeds_limit` | rejected | `thrDistributed > LIMIT_MAX_THR` (default 300) |
| `duplicate_record` | conflict | A record already exists for that centre+date; `details` contains `recordId`/`version` only if the caller recorded it |
| `task_not_found`, `task_mismatch`, `task_unavailable` | rejected/conflict | The supplied/completed task is not the worker's, does not match, or is closed |

Creates version 1 in `record_versions`, completes a linked daily-record/clarification task,
writes an audit row. One record per centre per date is enforced by a unique index.

**`home_visit.create`**

```json
{
  "beneficiaryId": "ben_priya_r",
  "visitDate": "2026-12-13",
  "weightKg": 14.1,
  "observations": [{ "code": "cough", "negated": false, "evidence": { "start": 10, "end": 15, "text": "khansi" } }],
  "notes": "Mother reports cough for three days",
  "taskId": "optional task id",
  "evidence": { "transcripts": [], "fields": {} }
}
```

Observation codes: `fever`, `cough`, `diarrhoea`, `vomiting`, `not_eating`, `swelling`,
`weakness`, `rash`, `missed_checkup`, `missed_thr`, `other_concern`. Max 20.

Rules: beneficiary must be active, in the worker's centre, and **actively assigned to this
worker**; date not in the future; weight within the category range (child 1.5–30 kg, adult
30–130 kg, env-overridable). If no `taskId` is given, the worker's next open
`home_visit`/`follow_up`/`verification` task for that beneficiary is completed automatically.

Op errors: `unknown_beneficiary`, `not_assigned`, `weight_out_of_range`, `future_date`,
`task_*`.

Side effects: version 1, concern recomputation for the visit, weight-decrease checks for later
visits of the same beneficiary, audit row.

**`beneficiary.create`**

```json
{
  "id": "uuid supplied by the client",
  "name": "Priya R.",
  "category": "child",
  "dateOfBirth": "2022-10-01",
  "expectedDeliveryDate": null,
  "guardianName": "Rukmini",
  "aliases": ["Priya"]
}
```

Rules: `dateOfBirth` required for `child`; not in the future. Creates an `active` assignment to
the registering worker. Same names are allowed (names are not identities); if another
beneficiary at the centre has the same name, the result is still `applied` with
`error: { code: "same_name_exists", … }` so the UI can warn.

Op errors: `missing_required`, `id_conflict` (conflict), `future_date`.

**`record.correct`**

```json
{
  "recordType": "daily_record",
  "recordId": "…",
  "baseVersion": 1,
  "changes": { "attendance": 27 },
  "reason": "Recounted children",
  "evidence": { "transcripts": [], "fields": {} }
}
```

`changes` must match the record type and be non-empty. Daily records accept
`date`/`attendance`/`hotMeals`/`thrDistributed`; visits accept
`visitDate`/`weightKg`/`observations`/`notes`/`beneficiaryId`.

Rules: the actor must have centre access; a worker may correct only their own record. The row
is updated with `version = baseVersion + 1` and a `WHERE version = baseVersion` guard.

Op errors: `not_found`, `forbidden`, `version_conflict` (conflict; `details.currentVersion`),
`unknown_beneficiary`, `task_mismatch` (a task-linked visit cannot change beneficiary),
`future_date`, `weight_out_of_range`, plus daily-record validation codes.

Side effects: new `record_versions` row including `previous`; `reviewed` becomes
`changed_after_review`; concerns are recomputed/superseded for visits; audit row.

**`task.status`**

```json
{ "taskId": "tsk_priya_r", "status": "in_progress" }
```

Only `in_progress` is accepted; completing a task happens through the record that fulfils it.
Op errors: `task_not_found`, `task_unavailable` (conflict).

**`feedback.seen`**

```json
{ "reviewIds": ["rev_1"] }
```

Marks the worker's own reviews as seen. Unknown/foreign ids are ignored. Returns `{}`.

### `GET /api/records/{type}/{id}` (Implemented + tested)

Role: any authenticated actor with access. `type` is `daily_record` or `home_visit`.

Returns `{ recordType, record, beneficiary, previousVisits[], versions[], reviews[], concerns[], worker }`.
Workers may read only their own records (404 otherwise); the last 10 previous visits of the
same beneficiary are included for context; weight-decrease details are redacted for workers.
Errors: 400 unknown type, 404 not found/out of scope.

### `GET /api/beneficiaries/{id}` (Implemented + tested)

Role: any authenticated actor. Workers must be actively assigned to the beneficiary (404
otherwise). Returns `{ beneficiary, assignments[], visits[], tasks[], concerns[] }`.
Assignments are empty for workers. Concerns are worker-redacted.

### `GET /api/me` (Implemented)

Returns the resolved actor: `{ id, name, email, role, lang, centreIds[] }`.

### `PUT /api/me/preferences` (Implemented)

Any authenticated actor. Body (all optional):

```json
{ "uiLang": "hi", "responseLang": "hi", "quietMode": false, "noisyMode": true, "handsFree": true, "memoryOptIn": false }
```

Upserts `user_preferences` and optionally updates `users.preferred_lang`. Returns
`{ ok: true, data: <prefs row>, memory: <MemoryStatus> }`. The Memory call is optional,
non-blocking, and only mirrors non-sensitive preferences (see
[docs/PRIVACY_SECURITY.md](PRIVACY_SECURITY.md#lighthouse-memory-boundary)).

---

## 3. Supervisor

All routes in this section require **supervisor** or **admin**. `centre` query parameters are
checked with `assertCentre`; omitting them means "all my centres". Empty jurisdiction returns
empty lists/zeroed dashboard, not an error.

### `GET /api/sup/dashboard?from&to&centre` (Implemented + tested)

Defaults: `to` = today (IST), `from` = `to − 13 days`. Range may be at most 366 days and
`from ≤ to`, otherwise 400 `bad_request`.

Response `data`:

```json
{
  "range": { "from": "2026-11-30", "to": "2026-12-13" },
  "centres": 3,
  "metrics": {
    "activeWorkers": 4, "beneficiaries": 20,
    "dailySubmissionsToday": 0, "dailySubmissionsInRange": 33,
    "pendingVisits": 3, "completedVisits": 5,
    "overdueTasks": 2, "openConcerns": 2, "pendingReviews": 4
  },
  "trend": [{ "date": "2026-11-30", "submissions": 3, "expected": 3, "visits": 0, "attendance": 80, "hotMeals": 78 }],
  "workload": [{ "workerId": "usr_sunita", "name": "Sunita Devi", "active": true, "centreId": "ctr_rampur", "openTasks": 1, "overdue": 1, "visitsInRange": 3, "completedInRange": 1 }],
  "syntheticData": true
}
```

All values are computed from stored rows (no precomputed dashboard table). "Pending visits" is
the count of open non-daily-record tasks, not a separate visit table.

### `GET /api/sup/centres` (Implemented)

Returns centres in jurisdiction with `workers`, `beneficiaries`, `submittedToday`, `openConcerns`
added.

### `GET /api/sup/workers?centre` (Implemented)

Returns worker rows: `{ id, name, email, phone, active, lang, centreId, membershipActive,
assignedBeneficiaries, openTasks, overdue, completed }`.

### `PATCH /api/sup/workers/{id}` (Implemented + tested)

Body `{ "active": false }`. Deactivates/activates the user. The target must be a worker whose
**every** active worker membership is inside the actor's jurisdiction
(`assertManagedWorker`), otherwise 403. Writes `worker.activate` / `worker.deactivate` to
`audit_logs`. Returns `{ ok: true }`.

Errors: 401, 403, 404 (not a worker), 400 validation.

### `GET /api/sup/beneficiaries?centre&q&category` (Implemented + tested)

`category` is `child|pregnant|lactating` (invalid → 400 validation); `q` is a case-insensitive
match on name or display id. Returns rows with `workerId`, `workerName`, `ageMonths`,
`lastVisit`, `openTasks`.

### `POST /api/sup/assignments` (Implemented + tested)

Body `{ beneficiaryId, workerId, reason? }`.

Reassigns a beneficiary: closes the current assignment (`endedAt = now`), inserts a new one,
moves open tasks for that beneficiary to the new worker, writes an audit row. If the worker is
already current, returns `{ ok: true, assignmentId, unchanged: true }` without changes.

Returns `{ ok: true, assignmentId, unchanged }`.

Errors: 400 validation, 403 (worker not active at that centre / outside jurisdiction),
404 (beneficiary unknown or inactive).

### `GET /api/sup/tasks?centre&status` (Implemented + tested)

Returns up to 300 tasks ordered by due date, with `assigneeName`, `beneficiaryName`,
`beneficiaryDisplayId`, completion fields. `status` is one of
`assigned|in_progress|completed|reviewed|reopened|cancelled` (invalid → 400 validation).

### `POST /api/sup/tasks` (Implemented + tested)

```json
{
  "type": "home_visit",
  "assigneeId": "usr_sunita",
  "beneficiaryId": "ben_priya_r",
  "centreId": "ctr_rampur",
  "dueDate": "2026-12-14",
  "priority": "soon",
  "instructions": "Record weight",
  "assignBeneficiary": true
}
```

Rules: `home_visit`, `follow_up`, `verification` require a beneficiary; `daily_record` requires a
centre and no beneficiary; a beneficiary's centre wins over `centreId`. The worker must be
active at that centre. If the beneficiary is assigned to a different worker and
`assignBeneficiary` is not true, the request fails 409 `conflict` with
`details.assignedWorkerId`. With `assignBeneficiary`, the assignment moves in the same
transaction.

Returns `{ ok: true, taskId }`.

### `PATCH /api/sup/tasks/{id}` (Implemented + tested)

Body `{ "status": "cancelled" | "reopened" | "reviewed" }`. Reopening clears completion fields
and re-checks the current beneficiary assignment. Returns `{ ok: true }`.
Errors: 404, 403, 400 validation.

### `GET /api/sup/reviews?centre` (Implemented + tested)

Review queue, limited to 100 each:

- `visits[]`: records with status `pending|changed_after_review|clarification_requested`, joined
  with worker, beneficiary and active concerns. Sorted so records with open concerns come first.
- `daily[]`: daily records with the same statuses.

Response `{ visits: [...], daily: [...] }`.

### `POST /api/sup/reviews` (Implemented + tested)

```json
{
  "recordType": "home_visit",
  "recordId": "vis_aarav_1",
  "recordVersion": 1,
  "action": "follow_up_assigned",
  "feedback": "Please check again in three days",
  "concernIds": ["flag_aarav"],
  "followUp": { "dueDate": "2026-12-16", "priority": "soon", "instructions": "Check cough" }
}
```

Actions: `reviewed`, `feedback`, `clarification_requested`, `follow_up_assigned`, `closed`.

Rules:

- `recordVersion` must equal the current version, otherwise 409 `conflict` with
  `details.currentVersion` (optimistic locking against a worker correction).
- `feedback` and `clarification_requested` require non-empty `feedback`.
- `follow_up_assigned` requires `followUp`.
- Concern ids must belong to this record/version and still be active, otherwise 409.
- The follow-up assignee is the beneficiary's current worker, else the recording worker; that
  worker must still be active at the centre (403 otherwise).

One transaction writes: record `reviewStatus`, concern statuses, the optional follow-up task,
the `reviews` row, and marks a completed task `reviewed` when the reviewed record completed it.
Returns `{ ok: true, reviewId, followUpTaskId }`.

Errors: 400 (`bad_request` / `validation`), 403, 404, 409.

---

## 4. Export

### `GET /api/export/daily?from&to` (Implemented + tested)

Any authenticated actor. `to` defaults to today, `from` to `to − 30 days`; range at most 366
days, else 400.

Returns `text/csv; charset=utf-8` with a UTF-8 BOM, CRLF line endings, quoted cells, and a
leading comment line marking the data synthetic. Columns: centre code, centre, date, attendance,
hot meals, THR packets, version, review status, recorded by. Workers export only their own
records; supervisors/admins export all records in jurisdiction. `content-disposition` names the
file `bol-sakhi-daily-<from>-to-<to>.csv`; `cache-control: private, no-store`.

Cells beginning with `= + - @` (and fullwidth variants) are prefixed with `'` to neutralise
spreadsheet formula injection.

---

## 5. Diagnostics

### `GET /api/diagnostics` (Implemented + tested for auth)

Role: supervisor/admin. Returns:

- `database: { kind: "neon" | "pglite", latencyMs }`
- `configured`: booleans for Sarvam/Groq/OpenAI/Anthropic/Gnani keys (never the values)
- `order`: configured STT/TTS/LLM order strings
- `deterministicEngine`: availability note
- `stats[]`: last 24 h provider events grouped by provider+layer with requests, failures, p50,
  p95, last success/error
- `recentErrors[]`: last 10 failed provider events (provider, layer, kind, timestamp)
- `memory`: Lighthouse Memory health (enabled/reachable/synced/reason)
- `mySimFlags`: the caller's simulation flags

No secrets, no transcripts.

### `GET /api/diagnostics/sim` (Implemented)

Any authenticated actor. Returns the caller's simulation flags:

```json
{ "sttPrimaryTimeout": false, "sttAllFail": false, "llmFail": false, "ttsFail": false, "syncFail": false }
```

### `PUT /api/diagnostics/sim` (Implemented + tested for auth)

Role: supervisor/admin. Body `{ userId, flags: { … } }`. A supervisor may set flags for
themselves or for a worker whose active memberships are all in their jurisdiction
(`assertManagedWorker`, 403 otherwise). Flags are stored server-side in
`user_preferences.sim_flags` and merged with any existing flags. Returns the merged flags.

---

## 6. Health

### `GET /api/health` (Implemented + tested)

Public. Runs `select 1`.

- 200 `{ "ok": true, "db": "neon"|"pglite", "latencyMs": 3 }`
- 503 `{ "ok": false, "db": "…", "error": "database_unreachable" }`

---

## 7. Voice

Role: any authenticated actor. Per-user sliding-window rate limit
(`VOICE_MAX_REQUESTS_PER_MINUTE`, default 30/min, per server instance). Voice errors use a
**different** envelope:

```json
{ "ok": false, "error": "timeout", "message": "…", "attempts": [ … ] }
```

`error` kinds: `not_configured`, `timeout`, `rate_limited`, `quota_exhausted`, `auth_failed`,
`network`, `invalid_response`, `unsupported`, `simulated_failure`, `unknown`.
Rate-limited responses also send `retry-after`.

These routes are Implemented but **not externally verified**: there are no provider keys in the
environment.

### `POST /api/voice/transcribe` (Implemented)

`multipart/form-data`:

| Field | Required | Notes |
|---|---|---|
| `audio` | yes | File/Blob; audio or video container; max `VOICE_MAX_AUDIO_BYTES` (default 4 MB) |
| `lang` | no | `en|hi|ta|te|auto`; defaults to the actor's language |
| `durationMs` | no | Rejected if > `VOICE_MAX_AUDIO_SECONDS` (default 30 s) |

200:

```json
{ "ok": true, "transcript": "…", "detectedLang": "hi", "provider": "sarvam", "model": "saaras:v4", "latencyMs": 900, "attempts": [] }
```

Errors: 400 missing/empty audio or wrong content type shape, 413 too large/too long,
415 unsupported MIME, 429, 502 with attempts. Transcripts are not logged.

### `POST /api/voice/speak` (Implemented)

Body `{ "text": "…", "lang": "hi" }`. Text max `VOICE_MAX_TTS_CHARS` (default 600), else 413.

200 returns raw audio bytes with the provider's content type and headers `x-provider`,
`x-model`, `x-latency-ms`, `x-attempts`; `cache-control: no-store`.

Errors: 400 validation, 413, 429, 502. The client is expected to fall back to
`speechSynthesis` or a visual read-back.

### `POST /api/voice/interpret` (Implemented)

Body:

```json
{
  "transcript": "…",
  "lang": "hi",
  "deterministic": { "transcript": "…", "intent": "home_visit", "intentConfidence": 0.6, "fields": {}, "unassignedNumbers": [] },
  "force": false
}
```

- 200 `{ ok: true, used: false, reason: "not_needed" | "empty_transcript" | "llm_unavailable" }`
- 200 `{ ok: true, used: true, provider, model, latencyMs, refined, dropped, attempts }`

The deterministic result is the source of truth; `refined` contains only values re-verified
against the transcript, and `dropped` lists values the LLM proposed but verification rejected.
An unavailable LLM never fails the conversation: it returns `used: false`.

### `POST /api/voice/assist` (Implemented)

Sakhi's assistant layer for requests the command grammar cannot place. **Worker accounts only.**

```
→ { transcript: string ≤1000, lang: "en"|"hi"|"ta"|"te", facts: AssistFacts }
← { ok: true, used: true, action: { action, target, reply }, provider, latencyMs }
← { ok: true, used: false, reason: "empty_transcript" | "llm_unavailable" }
```

`action` is always one of `ASSIST_ACTIONS` (`src/lib/domain/assistant.ts`) after `verifyAssistAction`: unknown actions or invalid targets become `unclear`, and an `answer` quoting a number absent from `facts` becomes `unclear`. It never saves anything. See [TECHNICAL.md §10.5](TECHNICAL.md#105-the-assistant-layer-the-reasoning-step).

### `GET /api/voice/health` (Implemented)

Returns `{ ok: true, data: ProviderHealth[], candidates: { stt, tts, llm } }` — configured state,
circuit state, latency. No keys and no transcripts.
