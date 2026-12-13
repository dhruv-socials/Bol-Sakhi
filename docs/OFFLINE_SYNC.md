# Offline and sync

Bol Sakhi assumes an Anganwadi centre with unreliable connectivity. Reads come from a cached
snapshot, writes are queued locally and delivered exactly once, and the app shell is cached so
screens still open with no network.

Status: **Implemented + tested** for the IndexedDB queue (`tests/server/sync-queue.test.ts`
uses `fake-indexeddb`). The service worker is **Implemented**, but has not been verified on a
physical device in this branch.

## Storage layout

Dexie database name: `bolsakhi`, version 1 (`src/lib/offline/db.ts`).

| Store | Key / indexes | Contents |
|---|---|---|
| `queue` | `clientOpId`, `userId`, `status`, `nextAttemptAt`, `createdAt` | Durable outbox of `QueuedOp` rows |
| `snapshots` | `userId` | Last `WorkerBootstrap` JSON plus `fetchedAt` |
| `drafts` | `id`, `userId`, `updatedAt` | Unfinished conversation drafts and their flow state |
| `meta` | `key` | Small local flags |

`QueuedOp`:

```ts
{
  clientOpId: string;
  userId: string;
  op: ClientOp;
  status: "pending" | "syncing" | "failed" | "needs_attention" | "done";
  attempts: number;
  nextAttemptAt: number;
  lastError?: { code: string; message: string; details?: unknown };
  result?: OpResult;
  label: string;        // human summary, e.g. "Daily record · 28 / 26"
  createdAt: number;
  updatedAt: number;
}
```

Data is user-scoped. `clearLocalData(keepUserId?)` removes snapshots, drafts and meta for
everyone except `keepUserId` (or everyone when omitted). The queue is **not** wiped by
`clearLocalData`: unfinished work survives sign-out so a worker does not lose a day's records.
Queue reads and flushes are always filtered by `userId`.

## Write path

```
Draft confirmed
  → draftToOp(draft)                 src/lib/client/draft-to-op.ts
  → enqueue(op, label)               Dexie queue, status "pending"
  → flush({ force: true })           POST /api/ops with up to 25 due ops
  → applied | duplicate → "done"
     conflict | rejected → "needs_attention" (server explanation kept)
     network / 5xx      → "failed" + backoff
     401                → back to "pending", queue paused
```

`submit(op, label)` enqueues and flushes once, then returns `{ queued: false, result }` if a
result arrived in that flush, or `{ queued: true }` when offline/slow. The same path is used
online and offline, so a save made with full signal is still idempotent.

`draftToOp` uses the draft id as the `clientOpId`, so re-submitting the same confirmed draft
cannot create a second record.

## Delivery semantics

### Idempotency

The `clientOpId` (UUID) is the server-side idempotency key. `POST /api/ops` claims it in
`sync_ops` before any domain write. A replay returns the stored result with status `duplicate`
and the same `entityId`/`version`.

Consequences:

- A lost HTTP response is safe to retry: the record is not duplicated.
- Two devices submitting the same draft id are safe.
- Reusing an id for a different user or op type is rejected with `op_id_reused`.
- A rejected or conflicting op is **not** recorded as applied, so the worker can fix the data
  and resubmit with a **new** id.

### Batching

Up to 25 due ops per request, oldest first. The API accepts 1–50 ops. Results are matched by
`clientOpId`, so a partial match marks only unmatched ops as failed.

### Backoff

```
delay = min(60_000, 1500 * 2^attempts) * jitter,  jitter ∈ [0.75, 1.25]
```

- Network errors, non-2xx responses (except 401) and missing per-op results increment
  `attempts` and set `nextAttemptAt`.
- `scheduleNext()` sets one timer for the earliest due row; `online` forces an immediate flush.
- `retryAll()` moves every `failed` row back to `pending` now.
- `dismissOp(clientOpId)` deletes a row locally (used after the worker acknowledges a conflict).

### 401 — paused, not lost

If `/api/ops` returns 401, the in-flight rows go back to `pending`, `authRequired` becomes true
and `lastError` is "Sign in again to sync". Nothing is dropped; the next successful sign-in
resumes the queue. The UI is expected to show a sign-in prompt.

### Conflicts and rejections

Server-side business rejections stay visible as `needs_attention` with the server's
`code`/`message`. Examples: `duplicate_record`, `version_conflict`, `not_assigned`,
`weight_out_of_range`, `meals_exceed_attendance`.

They are never silently discarded. A conflict normally means the UI should open the latest
record (for `version_conflict`, `details.currentVersion`) or ask the supervisor to reassign the
beneficiary (for `not_assigned`).

### History and pruning

Completed (`done`) ops are kept for the sync/history screen and pruned after 24 hours on the
next successful flush. Failed and `needs_attention` rows are kept until retried or dismissed.

## Cached reads

`WorkerDataProvider` (`src/lib/client/worker-data.tsx`):

1. Reads `bolsakhi:lastUser` and, if present, serves the cached snapshot immediately with
   status `offline-cache`.
2. Starts the sync loop for that user.
3. Fetches `/api/worker/bootstrap` (`cache: "no-store"`), replaces the snapshot, status `ready`.
   401/403 → `signed-out`; network failure with a cached snapshot keeps `offline-cache`.
4. Detects an account switch on the same device (`lastUser` differs from `me.id`) and clears the
   previous user's snapshots/drafts before storing the new one.
5. Polls every 20 seconds while the document is visible and online, and refreshes after any
   successful sync.
6. Registers `/sw.js` **only in production** and posts `warm` to it.

There is no background sync: the queue drains while a page is open and the device is online.

## Service worker

`public/sw.js`, version string `bs-v1`.

| Request | Strategy |
|---|---|
| Any non-GET | not intercepted |
| Cross-origin | not intercepted |
| `/api/*` | **never cached or intercepted** |
| `/_next/static/*`, `/icons/*`, `/fonts/*` | cache-first, then network; successful responses stored in `bs-v1-assets` |
| Navigations to `/w`, `/w/*`, `/offline` | network-first with a **3 s** timeout; successful non-redirected responses are stored; on failure fall back to the cached pathname → `/w` → `/offline` → network error |
| Everything else | default browser behaviour |

Lifecycle:

- `install` precaches the worker shell routes (`/w`, `/w/talk`, `/w/tasks`, `/w/beneficiaries`,
  `/w/records`, `/w/settings`, `/offline`) with `Promise.allSettled`, so one failed route does
  not abort installation; then `skipWaiting()`.
- `activate` deletes caches whose names do not start with the current `VERSION`, then
  `clients.claim()`.
- `message`:
  - `"warm"` fetches each worker route and caches the hashed `/_next/static` assets it
    references, so offline navigations can boot the React app.
  - `"clear"` deletes every cache (used on sign-out).

Because the cache version is hard-coded, shipping a breaking change requires bumping `VERSION`
in `sw.js`; old caches are then removed on activate.

## Offline user experience contract

The worker screens follow this contract:

- Cached data with a visible "offline / not synced" indication, never a blank screen.
- A sync screen fed by `subscribeSync`: pending, failed, needs-attention counts, last sync time,
  last error, manual retry, per-op explanation, and a sign-in prompt when `authRequired`.
- Save confirmation states: saved online, saved and queued ("will sync"), needs attention.
- No fabricated success: if an op is queued, say queued.

## Test coverage

`tests/server/sync-queue.test.ts`:

- keeps ops on network failure and delivers them exactly once after reconnect;
- replays the same op id without creating duplicates (server returns `duplicate`);
- pauses on 401 and preserves pending work.

The server side of idempotency is covered in `tests/server/ops.test.ts`. The service worker
itself has no automated test in this branch.
