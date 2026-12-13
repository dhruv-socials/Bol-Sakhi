# Database

PostgreSQL via Drizzle ORM. Two drivers, chosen by environment:

| Environment | Driver | When |
|---|---|---|
| Local development | embedded PGlite at `./.pglite` | `DATABASE_URL` is unset |
| Tests | in-memory PGlite | `PGLITE_MEMORY=1` (unit tests) or `PGLITE_DIR=./.pglite-e2e` (E2E) |
| Deployed | `@neondatabase/serverless` Pool | `DATABASE_URL` is set; required on Vercel |

`src/server/db/client.ts` decides once per process and caches the connection on `globalThis`.
If `VERCEL` is set without `DATABASE_URL`, it throws
`DATABASE_URL is required in deployed environments` instead of silently using a local file.
`src/server/db/index.ts` wraps the client in a lazy proxy and marks the module `server-only`.

Schema: `src/server/db/schema.ts`. Migration: `drizzle/0000_init.sql`. Drizzle config:
`drizzle.config.ts` (dialect `postgresql`, schema path above, output `./drizzle`).

## Tables

### Better Auth

Configured with `usePlural: true`, so Better Auth's `user`/`session`/`account` tables are the
plural tables below.

| Table | Key columns | Constraints / indexes |
|---|---|---|
| `users` | `id` (PK), `name`, `email`, `email_verified`, `image`, `role`, `preferred_lang`, `active`, `phone`, `created_at`, `updated_at` | `email` unique; `role` default `worker`; `preferred_lang` default `hi`; `active` default true |
| `sessions` | `id` (PK), `expires_at`, `token`, `created_at`, `updated_at`, `ip_address`, `user_agent`, `user_id` | `token` unique; FK `user_id → users.id ON DELETE CASCADE`; index `sessions_user_idx(user_id)` |
| `accounts` | `id` (PK), `account_id`, `provider_id`, `user_id`, password hash, OAuth token fields, timestamps | FK cascade; index `accounts_user_idx(user_id)` |
| `verifications` | `id` (PK), `identifier`, `value`, `expires_at`, timestamps | index `verifications_identifier_idx(identifier)` |

`users.role`, `preferred_lang` and `active` are Better Auth `additionalFields` with
`input: false`, so they cannot be set through the auth API.

### Organisation

| Table | Key columns | Constraints / indexes |
|---|---|---|
| `blocks` | `id` (PK), `name`, `district`, `state`, `created_at` | — |
| `centres` | `id` (PK), `code`, `name`, `village`, `block_id`, `created_at` | `code` unique; FK `block_id → blocks.id`; index `centres_block_idx(block_id)` |
| `memberships` | `id` (PK), `user_id`, `centre_id`, `role`, `active`, `created_at` | unique `(user_id, centre_id)`; FKs to `users` (cascade) and `centres`; index `memberships_centre_idx(centre_id)` |

One membership row per user+centre. Workers hold a worker membership at one centre;
supervisors hold supervisor memberships at each supervised centre; admins need no rows.

### Beneficiaries

| Table | Key columns | Constraints / indexes |
|---|---|---|
| `beneficiaries` | `id` (PK), `display_id`, `centre_id`, `name`, `aliases` (jsonb string[]), `category`, `date_of_birth`, `expected_delivery_date`, `guardian_name`, `active`, `created_by`, `client_op_id`, timestamps | `display_id` unique; `client_op_id` unique; FK centre; FK `created_by → users.id`; index `beneficiaries_centre_idx(centre_id)` |
| `beneficiary_assignments` | `id` (PK), `beneficiary_id`, `worker_id`, `assigned_by`, `reason`, `started_at`, `ended_at` | FKs to beneficiaries/users; indexes on beneficiary and worker; **partial unique index** `assign_active_uq(beneficiary_id) WHERE ended_at IS NULL` |

The partial unique index guarantees at most one active assignment per beneficiary. History is
append-only: reassignment sets `ended_at` and inserts a new row.

### Tasks

| Table | Key columns | Constraints / indexes |
|---|---|---|
| `tasks` | `id` (PK), `centre_id`, `type`, `status`, `priority`, `assignee_id`, `created_by`, `beneficiary_id`, `due_date`, `instructions`, `completed_record_type`, `completed_record_id`, `completed_at`, `parent_review_id`, timestamps | FKs centre, assignee, creator, beneficiary; indexes `tasks_assignee_idx(assignee_id, status)` and `tasks_centre_idx(centre_id, due_date)` |

`completed_record_id`, `parent_review_id` and `reviews.follow_up_task_id` are intentionally
untyped links (they can point at either record table), so they have no FK.

Task types: `home_visit`, `follow_up`, `verification`, `record_clarification`, `daily_record`.
Statuses: `assigned`, `in_progress`, `completed`, `reviewed`, `reopened`, `cancelled`.

### Records

| Table | Key columns | Constraints / indexes |
|---|---|---|
| `daily_records` | `id` (PK), `centre_id`, `worker_id`, `record_date`, `attendance`, `hot_meals`, `thr_distributed`, `version`, `review_status`, `evidence` (jsonb), `client_op_id`, timestamps | **unique `(centre_id, record_date)`** (`daily_centre_date_uq`); `client_op_id` unique; indexes worker |
| `home_visits` | `id` (PK), `centre_id`, `worker_id`, `beneficiary_id`, `task_id`, `visit_date`, `weight_kg` numeric(5,2), `observations` jsonb, `notes`, `version`, `review_status`, `evidence` jsonb, `client_op_id`, timestamps | `client_op_id` unique; FKs centre/worker/beneficiary/task; indexes `(beneficiary_id, visit_date)`, worker, centre |
| `record_versions` | `id` (PK), `record_type`, `record_id`, `version`, `data` jsonb, `changed_by`, `reason`, `client_op_id`, `created_at` | unique `(record_type, record_id, version)`; `client_op_id` unique; FK `changed_by → users.id` |

`record_type` is `daily_record` or `home_visit`. `data` is a snapshot of the fields at that
version; corrections also store a `previous` object. There is no update/delete path for
history rows in the application code.

`evidence` shape (`RecordEvidence`):

```json
{
  "transcripts": [{ "text": "…2000 chars max…", "at": "ISO", "method": "deterministic" }],
  "fields": {
    "attendance": { "value": 28, "method": "stt", "spans": [{ "start": 4, "end": 6, "text": "28" }] }
  }
}
```

Limits are enforced by the op schema: ≤ 20 transcripts, each ≤ 2000 chars; ≤ 10 spans per field,
each ≤ 400 chars. Raw audio is never stored.

### Concerns, reviews, audit, sync, preferences, telemetry

| Table | Key columns | Constraints / indexes |
|---|---|---|
| `concern_flags` | `id` (PK), `centre_id`, `beneficiary_id`, `record_type`, `record_id`, `record_version`, `kind`, `detail` jsonb, `status`, `superseded_at`, `created_at` | FKs centre/beneficiary; indexes `(centre_id, status)`, `(record_type, record_id)` |
| `reviews` | `id` (PK), `record_type`, `record_id`, `record_version`, `concern_id`, `supervisor_id`, `worker_id`, `action`, `feedback`, `follow_up_task_id`, `seen_by_worker_at`, `created_at` | FK concern, supervisor, worker; indexes `(record_type, record_id)`, `worker_id` |
| `audit_logs` | `id` (PK), `actor_id`, `action`, `entity_type`, `entity_id`, `centre_id`, `meta` jsonb, `created_at` | FK actor; index `(entity_type, entity_id)` |
| `sync_ops` | `client_op_id` (PK), `user_id`, `op_type`, `status`, `result` jsonb, `created_at` | FK user; primary key **is** the idempotency claim |
| `user_preferences` | `user_id` (PK), `response_lang`, `quiet_mode`, `noisy_mode`, `hands_free`, `memory_opt_in`, `sim_flags` jsonb, `updated_at` | PK/FK `user_id → users.id ON DELETE CASCADE`; defaults: quiet/noisy false, hands-free true, memory opt-in false |
| `provider_events` | `id` (PK), `provider`, `layer`, `ok`, `error_kind`, `latency_ms`, `created_at` | index `(provider, created_at)` |

`concern_flags.kind`: `worker_reported`, `weight_decrease`, `missing_follow_up`,
`inconsistent_record`. `status`: `open`, `reviewed`, `closed`. `detail` holds observation
codes/numbers, never a diagnosis. Superseded flags are kept for audit but excluded from
active counts.

`reviews.action`: `reviewed`, `feedback`, `clarification_requested`, `follow_up_assigned`,
`closed`.

`sync_ops.status` is typed as `applied`, `conflict` or `rejected`, but the current implementation
only ever stores `applied` claims. A rejected or conflicting operation throws inside its
transaction, so both the claim and any domain writes roll back; replaying that `clientOpId`
re-evaluates the current state rather than replaying a stored rejection.

### Enums

`role`, `lang`, `beneficiary_category`, `task_type`, `task_status`, `priority`,
`review_status`, `concern_kind`, `concern_status`, `review_action` — all created in
`0000_init.sql` and defined as `pgEnum` in `schema.ts`.

`review_status`: `pending`, `reviewed`, `clarification_requested`, `changed_after_review`.

## Dates and time

- All calendar dates (`record_date`, `visit_date`, `due_date`, `date_of_birth`,
  `expected_delivery_date`) are PostgreSQL `date` / Drizzle `date` strings (`YYYY-MM-DD`).
- "Today" is computed in IST (UTC+05:30, no DST) by `todayIST()` in `src/lib/dates.ts`.
  Server limits reject dates later than tomorrow IST to tolerate clock skew.
- Timestamps are `timestamp` with `defaultNow()`; `updated_at` uses `$onUpdate`.
- Seed data is generated relative to today's IST date, so a fresh seed always looks current.

## Migrations

```powershell
npm run db:generate   # drizzle-kit generate -> drizzle/
npm run db:migrate    # tsx scripts/migrate.ts -> src/server/db/migrate.ts
```

`runMigrations()` picks the Neon or PGlite migrator based on `dbKind()` and applies every SQL
file in `./drizzle` in journal order. The repository currently contains a single migration,
`drizzle/0000_init.sql`, plus `drizzle/meta/_journal.json` and the snapshot.

`scripts/migrate.ts` loads `.env.local` first, then `.env`, before importing the client, so
relative paths resolve from the project root. Run it from the repository root.

`next.config.ts` sets `serverExternalPackages: ["@electric-sql/pglite"]` so PGlite is not bundled
into the server build. With `cacheComponents: true`, route files must not export
`runtime`/`dynamic`.

## Seed

`npm run db:seed` runs `scripts/seed.ts` → `runMigrations()` → `seed(getDb())`.

The seed **truncates and recreates** all application tables (including `users`, `sessions`,
`accounts`) in one `TRUNCATE … RESTART IDENTITY CASCADE`. It is a demo reset, not a production
provisioning tool. Never run it against a database that holds real data.

What it creates (all synthetic):

| Data | Detail |
|---|---|
| Blocks | 2: Saraswati (north), Godavari (east) |
| Centres | AWC-12 Rampur, AWC-07 Kovilpatti, AWC-21 Kondapur (north); AWC-30 Bhimtal (east) |
| Accounts | 8 (5 workers, 2 supervisors, 1 admin); password hashed with `hashPassword` from `better-auth/crypto`; provider `credential` |
| Memberships | Workers at their centre; Meena supervises the 3 north centres; Rekha only the east centre |
| Beneficiaries | 20, including same-name pairs Priya S./R., Meena K./S., Sravani K./M. and one east-block pair that north staff must not see |
| Daily records | 12 days per centre with deliberate gaps (Kondapur every 5th day, Kovilpatti day 3); today left empty for the live demo |
| Home visits | 7 historical visits, including Priya R. 13.9 → 14.2 kg and a pending cough visit (Aarav) and swelling visit (Divya) |
| Concerns | Worker-reported cough and swelling flags on those visits |
| Tasks | 10, including an overdue follow-up, a reviewed/completed visit, and one east-block task |
| Reviews | 1 feedback review for Sunita |
| Preferences | One `user_preferences` row per account with `response_lang` set to the account language |

`DEMO_ACCOUNTS` and `DEMO_PASSWORD` are exported from `src/server/db/seed.ts` and used by the
E2E helper, so the credentials cannot drift between the seed and tests.

## Operational notes

- **List caps** are in the services, not the DB: worker bootstrap returns 300 visits / 60
  recent visits / 30 daily records / 30 feedback rows; review queue 100 visits + 100 daily;
  supervisor task list 300.
- **Transactions**: every op, assignment, task creation and review runs in a transaction.
  Row locks use `FOR NO KEY UPDATE` (or `FOR SHARE` for membership checks) before writing.
- **Uniqueness as a backstop**: duplicate daily records, duplicate `clientOpId`s and double
  assignment are rejected by the database even if application checks race.
- **No retention job**: `provider_events`, `audit_logs` and `record_versions` grow forever in
  this prototype. Retention/deletion policy is not implemented.
