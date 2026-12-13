# Bol Sakhi: technical reference

This document explains how Bol Sakhi works: every layer, from the microphone to the database, and why each part was built the way it is. Read it before changing the voice system, the record flow, the write path or the deployment.

Related documents go deeper on single topics:
- [ARCHITECTURE.md](ARCHITECTURE.md): request flow and module map.
- [API.md](API.md): every endpoint and its envelope.
- [DATABASE.md](DATABASE.md): tables, columns and indexes.
- [OFFLINE_SYNC.md](OFFLINE_SYNC.md): the queue contract.
- [PRIVACY_SECURITY.md](PRIVACY_SECURITY.md): threat model and data handling.
- [src/lib/voice/PROVIDERS.md](../src/lib/voice/PROVIDERS.md): provider models and the docs they were checked against.

---

## 1. What the product does

Bol Sakhi is a voice-first record keeper for Anganwadi workers: the women who run India's village child-care centres. A worker's day has five kinds of work:

1. **Hear what is due.** Visits, follow-ups, today's register.
2. **Daily register.** Children present, hot meals served, take-home ration (THR) packets given.
3. **Home visits and follow-ups.** Weight, and what she saw (fever, swelling, missed check-up…).
4. **New registrations.** A child, a pregnant woman or a lactating mother.
5. **Corrections.** Records the supervisor asked her to clarify.

The worker says it the way she would say it to a colleague. One sentence can carry every value: "aaj 28 bachche aaye, 25 ko garam khana mila, 30 ration packet diye". Sakhi, the assistant, then:
- shows every field on one card,
- asks once for whatever is missing,
- reads the record back,
- saves only after the worker clearly says yes.

Supervisors use a separate console to see their centres, assign work, and review records and concern flags.

**Voice mode** (also called "Sakhi mode") is a per-phone switch. In it, the whole worker app is driven by speech. Sakhi wakes when she hears her name, does what she is told, and goes quiet when told to.

---

## 2. System overview

```
Phone browser (worker)                          Desktop browser (supervisor)
┌──────────────────────────────────────────┐    ┌───────────────────────────┐
│ /w/* pages (React 19, client components) │    │ /s/* console              │
│  ├ SakhiDock ── useVoiceCommand          │    └─────────────┬─────────────┘
│  │   ├ wake word (Web Speech, on-device  │                  │
│  │   │   matching)                       │                  │
│  │   ├ capture + VAD → /api/voice/*      │                  │
│  │   ├ parseCommand (deterministic)      │                  │
│  │   └ assistant layer → /api/voice/     │                  │
│  │       assist                          │                  │
│  ├ /w/talk ── useSakhiSession            │                  │
│  │   └ domain flow reducer (step)        │                  │
│  ├ WorkerProvider (cache-first data)     │                  │
│  ├ Dexie: snapshot cache + op queue      │                  │
│  └ service worker (app shell only)       │                  │
└──────────────────┬───────────────────────┘                  │
                   │ same-origin HTTPS, session cookie        │
┌──────────────────▼──────────────────────────────────────────▼─────┐
│ Next.js 16 route handlers on Vercel Functions (region sin1)       │
│  requireActor → services/* → Drizzle → Neon Postgres (Singapore)  │
│  voice router → Sarvam | Gnani | Groq | OpenAI  (STT / TTS / LLM) │
└───────────────────────────────────────────────────────────────────┘
```

**Design rules that hold everywhere:**
- **The browser never talks to the database.** Every read and write goes through a route handler, which works out who the user is from the session and the database.
- **One write path.** Every worker change is an *op* sent to `POST /api/ops`, whether it happens online or later from the offline queue.
- **The domain engine is pure.** Extraction, validation, prompts and the conversation reducer have no input/output (no network, storage or audio), so the same code runs in the browser, the server and tests.
- **Nothing is invented.** Speech and language models only *propose* values or actions. Every proposal is re-checked, against the transcript (extraction) or against a closed list and the worker's own facts (assistant), before it can be used.
- **Nothing is saved without an explicit yes.** Only the conversation reducer can emit a save. It does so only from `awaiting_confirmation`, on a confirmation, with no validation errors.

---

## 3. Stack

| Layer | Choice | Why |
|---|---|---|
| App framework | Next.js 16 App Router, `cacheComponents` | One deployable for both apps and the API; route handlers sit next to the UI |
| UI | React 19, Tailwind v4 design tokens, lucide icons | Light client bundle on low-end Android phones |
| Auth | Better Auth (email/password, sign-up disabled, 14-day sessions) | Sessions are stored in the database; no custom password code |
| Database | Postgres via Drizzle ORM. Neon in production, PGlite locally and in tests | Same SQL everywhere; tests need no server |
| Offline | Dexie (IndexedDB) queue and snapshot cache; service worker for the app shell | The worker can record without a signal |
| Speech-to-text | Sarvam `saaras:v4` (codemix), Gnani `prisma-v3.0`, Groq Whisper, OpenAI; browser Web Speech as the last fallback | Indian languages and Hindi–English mixing |
| Text-to-speech | Sarvam `bulbul` (mp3), OpenAI | Natural Indian voices, small mp3 files |
| Language model | Sarvam, Groq (`gpt-oss`), OpenAI. Each is a fallback for the one before | Used for hard extractions and the assistant layer |
| Wake word | Browser `SpeechRecognition` plus on-device fuzzy name matching | Free; needs no extra SDK |
| Tests | Vitest (unit, domain, server on PGlite, voice adapters), Playwright (E2E specs) | |
| Hosting | Vercel, functions pinned to `sin1` | Next to the Neon database in Singapore |

---

## 4. Repository map

```
src/
  app/
    w/                 worker app: home, talk, tasks, beneficiaries, records, settings (Profile)
    s/                 supervisor console: overview, centres, workers, beneficiaries,
                       assignments, tasks, reviews, diagnostics, export
    api/               route handlers (see §8)
  components/          design system: worker, supervisor, voice (SakhiDock), ui, brand
  hooks/voice/         useVoiceCapture, useSpeaker
  lib/
    domain/            PURE engine: extract, numbers, lexicon, match, confirm, validate,
                       prompts, flow, commands, wake, assistant
    client/            worker-data provider, voice command loop, voice mode, screen
                       registry, session hook, draft→op, api wrapper
    offline/           Dexie db, sync driver
    voice/client/      capture, VAD, browser STT, wake word, audio focus, playback
    voice/server/      provider router, providers/*, LLM extraction, assistant prompt,
                       telemetry, simulation, rate limit
    i18n/              catalogues (en/hi/ta/te) and voice copy
  server/
    auth/              Better Auth config, actor guard
    db/                Drizzle schema, client, seed
    services/          ops, worker, supervisor, concerns, limits, sim, memory
drizzle/               SQL migrations (applied by hand to Neon, see §15)
tests/                 domain/, voice/, server/, e2e/
```

---

## 5. Identity, roles and permissions

`requireActor(req, roles?)` reads the Better Auth session. It then loads the user's **role, language, active flag and centre memberships from the database**. Nothing about identity is ever taken from the request body.

| Capability | Worker | Supervisor | Admin |
|---|---|---|---|
| Read own centre's beneficiaries, tasks, records | ✓ | supervised centres | all |
| Create daily record, home visit, registration | ✓ (own centre) | — | — |
| Correct own record (versioned, with reason) | ✓ | — | — |
| Assign tasks, review records, close concerns | — | ✓ | ✓ |
| Export CSV, diagnostics, failure simulation | — | ✓ | ✓ |
| Delete anything | — | — | — (no delete API exists) |

**Voice follows the same permissions.**
- The dock runs only in the worker app.
- `/api/voice/assist` accepts only worker accounts (`requireActor(req, ["worker"])`).
- The assistant's action list (§10.5) contains only worker actions. It has no delete, approval or assignment action.
- When asked for those, Sakhi answers `not_allowed` and explains, e.g. "Only your supervisor can assign tasks."
- Even a record action only *opens* the talk screen. Saving still needs the read-back and the worker's yes.

---

## 6. Data model

Postgres with Drizzle. The full column list is in [DATABASE.md](DATABASE.md).

| Table | Purpose |
|---|---|
| `users`, `sessions`, `accounts`, `verifications` | Better Auth identity. `users.role` is `worker`, `supervisor` or `admin`; `users.preferred_lang` is `en`, `hi`, `ta` or `te` |
| `blocks`, `centres` | Administrative block, Anganwadi centre |
| `memberships` | User ↔ centre, with role and active flag. This is the source of jurisdiction |
| `beneficiaries` | Child, pregnant or lactating person: name, aliases, sex, date of birth, guardian, centre |
| `beneficiary_assignments` | Which worker looks after whom |
| `tasks` | Types `home_visit`, `follow_up`, `verification`, `record_clarification`, `daily_record`. Statuses `assigned`, `in_progress`, `completed`, `reviewed`, `reopened`, `cancelled`. Priority, due date |
| `daily_records` | One per centre per date: attendance, hot meals, THR, plus an evidence span for each value |
| `home_visits` | Weight, observations (coded), visit date, evidence |
| `record_versions` | Append-only history of every version: actor and reason |
| `concern_flags` | Review prompts raised from a visit (e.g. weight dropped, a danger observation). Status `open`, `reviewed`, `closed`; superseded when a correction removes the cause |
| `reviews` | Supervisor review actions on records |
| `audit_logs` | Security-relevant events |
| `sync_ops` | Idempotency ledger: `client_op_id` → stored result |
| `user_preferences` | UI language, spoken language, quiet mode, noisy mode, hands-free |
| `provider_events` | Voice provider telemetry: provider, layer, ok, latency, error kind. Never transcripts |

The `beneficiaries.sex` column was added by `drizzle/0001_beneficiary_sex.sql`.

---

## 7. Writes: the op pipeline

```
UI → draftToOp() → Dexie queue (status queued) → flush → POST /api/ops { ops: [...] }
                                                      └→ applyOps: one transaction per op
```

**Op types:**
- `daily_record.create`
- `home_visit.create`
- `beneficiary.create`
- `record.correct` (with `baseVersion` and optional `taskId`)
- `task.status`
- `feedback.seen`

**Exactly-once.** Each op carries a client UUID.
- `applyOps` first inserts it into `sync_ops` with `ON CONFLICT DO NOTHING`.
- If the insert loses, the stored result is returned as `duplicate`.
- An id reused by another user or for another op type is rejected.

**Results are per op.** One HTTP 200 can carry `applied`, `duplicate`, `conflict` and `rejected` results together. Conflicts and rejections are not stored as applied, so a fixed retry under a new id still works.

**Tasks close themselves:**
- A home visit completes the matching open visit task.
- A daily record completes today's open `daily_record` task.
- A correction that carries a `taskId` completes its `record_clarification` task.

**Versioning.** Corrections use optimistic locking on `version`, and every version is copied to `record_versions`. Concern flags are recomputed after a visit is created or corrected.

---

## 8. Reads, caching and speed

**`GET /api/worker/bootstrap`** returns everything the worker app needs in one response:
- `me` (name, centre, email, phone, supervisors)
- `prefs`
- `summary`: `today`, `visitsDue` (home visits due today or earlier), `followUps`, `overdue`, `upcoming`, `dailyRecordDone`
- `beneficiaries` (with `sex` and computed `ageMonths`)
- `tasks`
- recent `daily` records and `visits`

The independent queries run in parallel with `Promise.all`, and large evidence columns are left out.

**`WorkerProvider`** (`src/lib/client/worker-data.tsx`) works cache-first:
1. Renders the IndexedDB snapshot immediately.
2. Fetches in the background, with an 8-second timeout.
3. Skips the re-render and the write to IndexedDB when the response hash is unchanged.
4. Polls every 60 s, but only while the page is visible, and refreshes on focus.

**Why the app was slow before, and what fixed it:**

| Cause | Fix |
|---|---|
| Functions ran in the US while the database was in Singapore | `vercel.json` sets `"regions": ["sin1"]` |
| The database queries ran one after another | `Promise.all` |
| The network fetch blocked the first paint | Cache-first rendering |
| A new record queued behind up to 25 old failed ops | `submit()` sends the new op at once; batches of 5 |
| WAV speech audio (~400 KB per reply) | Sarvam mp3 (~40 KB) |
| Zod (~115 KB) shipped to the phone | Replaced in client code with plain sets |
| Saving preferences waited on an external memory service | Moved into `after()` |
| Simulation flags read from the database on every voice request | Cached for 10 s |

---

## 9. Offline

- **Queue** (`src/lib/offline/sync.ts`):
  - Every write goes to Dexie first.
  - A flush sends due ops in batches of 5.
  - Failures back off by `min(60 s, 1.5 s × 2^attempts)` with ±25% jitter.
  - The queue retries on the browser's `online` event, and the worker can retry by hand.
  - A 401 pauses the queue without dropping anything.
  - Conflicts and rejections become `needs_attention`.
- **Snapshot.** The last bootstrap response is stored per user, so the app opens and shows data offline.
- **Service worker** (`public/sw.js`). Caches the app shell and immutable build assets. It never caches `/api/*`.
- **Voice offline.** Cloud STT needs the network. Offline, the dock and the talk screen switch to typing and hand entry. The browser wake word also needs the network (Chrome streams it to Google), so offline Sakhi wakes on a tap.

---

## 10. The voice system

### 10.1 One spoken turn

```
mic ──► capture.ts (MediaRecorder, webm/opus)
         └ VAD: 300 ms noise calibration, speech threshold with hysteresis,
                ends after 1.2 s of silence, 15 s maximum, no-speech timeout
     ──► POST /api/voice/transcribe ──► router: STT_ORDER (Sarvam → Gnani → Groq → OpenAI)
     ──► (cloud failed) browser SpeechRecognition, once
     ──► (failed) typing
transcript
     ──► Dock: parseCommand → screen words → assistant layer → act
     ──► Talk: extract → flow.step → effects (speak / ask / save)
reply ──► POST /api/voice/speak ──► TTS_ORDER (Sarvam mp3 → OpenAI) ──► playback
```

**Half-duplex audio** (`audio-focus.ts`). The microphone and the speaker never run at the same time, so Sakhi cannot transcribe her own voice. Whoever takes focus makes the previous holder let go:
- Speech starting cancels a capture.
- The worker tapping the mic interrupts playback.
- Sakhi speaking pauses the wake-word listener (§10.6).

### 10.2 The provider router

`src/lib/voice/server/router.ts` runs the provider chain for each layer (STT, TTS, LLM):
- **Order** comes from `STT_ORDER`, `TTS_ORDER` and `LLM_ORDER`. A provider without its key reports `isConfigured() === false` and is skipped.
- **Per-attempt timeouts:** STT 12 s, TTS 8 s, LLM 8 s.
- **At most one retry** on the same provider, and only for retryable errors (network, 5xx).
- **Circuit breaker:** after `VOICE_BREAKER_THRESHOLD` consecutive failures, the provider is skipped for `VOICE_BREAKER_COOLDOWN_MS`.
- **No fabricated output:** when every provider fails, it throws `AllProvidersFailedError` with the list of attempts.
- **Telemetry and limits:** provider events go to `provider_events`. Requests are rate-limited per user (`VOICE_MAX_REQUESTS_PER_MINUTE`).

| Provider | STT | TTS | LLM | Notes |
|---|---|---|---|---|
| Sarvam | `saaras:v4`, codemix mode | `bulbul:v4-flash`, mp3 | `sarvam-105b`, reasoning off | Primary for Indian languages |
| Gnani (Vachana) | `prisma-v3.0`, codemix | — | — | `POST https://api.vachana.ai/stt/v3`, header `X-API-Key-ID`. Sends the worker's language plus `en-IN` and `keyterms` such as "Sakhi" and "Anganwadi". One concurrent request per key (429 otherwise), so it is a fallback by default. Put it first with `STT_ORDER=gnani,sarvam,groq,openai`. Off until `GNANI_API_KEY` is set |
| Groq | Whisper large v3 | — | `openai/gpt-oss-20b`, strict JSON schema | Fast fallback |
| OpenAI | `gpt-4o-mini-transcribe` | `gpt-4o-mini-tts` | configurable | Last cloud fallback |

Every LLM provider has two methods:
- **`extract()`** fills record fields. Each value must come with an exact evidence substring; `verifyExtraction()` drops any value whose evidence is not in the transcript.
- **`chat()`** is structured JSON for any schema. The assistant layer uses it.

### 10.3 The deterministic command grammar

`parseCommand(transcript, ctx)` in `src/lib/domain/commands.ts` is pure and multilingual: English, Hindi, Tamil and Telugu, native script and romanised, including mixed speech. It checks in this order:

1. **Language switch** ("Tamil mein bolo").
2. **Destructive words** → `unknown` (deleting by voice is never allowed).
3. **Her name** (`findWake`, §10.6). Alone it means `wake`. With a request, the request is parsed without the name: "Sakhi, go to profile" → `go settings`.
4. **Voice mode on/off**, **back**, **sleep** (short goodbyes, ≤ 4 words), **noisy place**, **describe the screen**, **quiet**, **help**.
5. **Who to visit**, **briefing**, **repeat**.
6. The **extractor** runs. If the sentence carries record data, it starts that record. Otherwise: resume, follow-ups, navigation, opening a person by name, starting a record by keyword.
7. **A goodbye inside a longer sentence** (≤ 10 words) → `sleep`. For example: "okay thank you so much, that's all for now".
8. Otherwise → `unknown`.

Command words ("let's", "do", "go", "chalo", "karo", "shuru"…) are on the extractor's `NON_NAME_WORDS` list. They are never taken as a person's name. That is why "let's do the visit today" no longer replies "I can't find Let".

### 10.4 The dock loop (`useVoiceCommand`)

The dock has these phases: `idle`, `listening`, `browser`, `thinking`, `answer`, `choosing`, `typing`, `sleeping`.

```
handle(said):
  command = parseCommand(said)
  if unknown and the screen understands it ("first", "yes", "next") → act on the screen
  if still unknown and online → assistant layer (§10.5)
  act(command) → navigate / open person / start record / change setting / speak / sleep
```

**Voice mode:**
- After every answer the mic opens again; after moving to a new screen Sakhi listens again.
- Nothing is read out when a screen opens: Sakhi waits for an instruction.
- Two silent turns in a row put her to sleep.
- Closing the sheet in voice mode also puts her to sleep (not idle), so her name still wakes her.

**Per-screen registry** (`voice-screen.tsx`). Each page registers a short `summary`, its `items` (pickable by position or name) and a `primary` next step. "Describe", "first", "second", "yes" and "next" use it.

**Nothing speaks by itself on login.** The home briefing plays only when the worker taps play or asks for it ("aaj ka kaam batao", "what's today's plan"). Voice mode, when switched on, opens the microphone silently and waits.

### 10.5 The assistant layer (the reasoning step)

Anything the grammar cannot place goes to **`POST /api/voice/assist`**: free-form requests, questions about the day, mixed requests. Examples:
- "let's finish today's visits"
- "how many pregnant women do I have?"
- "Priya ka visit karna hai"
- "can you speak Tamil"

**Contract** (`src/lib/domain/assistant.ts`). The model must return one object: `{ action, target, reply }`.

| action | target | what the app does |
|---|---|---|
| `navigate` | home, tasks, followups, beneficiaries, records, settings | Opens the screen |
| `open_person` | the name as said | `matchBeneficiary` against the worker's own list. Either opens the person, offers a choice, or says "I couldn't find X in your list" |
| `start_daily_record` | — | Opens the talk screen with the sentence as its first words |
| `start_home_visit` | name or null | Same. With no name, the flow offers the visits due today |
| `start_registration` | name or null | Same |
| `continue_draft` | — | Resumes an unsaved record |
| `pick_item` | 1-based position | Picks that item on the current screen |
| `back`, `briefing`, `who_to_visit`, `describe`, `repeat`, `help`, `sleep` | — | The matching command |
| `set_language` | en, hi, ta, te | Changes both the app language and Sakhi's spoken language |
| `quiet_on`/`quiet_off`, `noisy_on`/`noisy_off`, `voice_mode_off` | — | The matching setting |
| `answer` | — | Speaks `reply`, a grounded answer about her day |
| `not_allowed` | — | Speaks why her account cannot do it |
| `unclear` | — | Asks one short question |

**What the model is given:**
- A system prompt that lists the actions and the permission limits.
- The worker's words inside `<request>` tags, marked as untrusted data. Look-alike tags inside the words are removed, so the data block cannot be closed from inside.
- A small **facts** object about her own day: today, current screen and its items, visits due and their names, follow-ups, overdue, whether today's register is done, counts of people by category, ops waiting to sync, quiet/noisy state and language.

No other person's data and no record contents are sent.

**What the server checks** (`verifyAssistAction`) before the client sees the answer:
- The action must be in the list, otherwise `unclear`. A made-up "delete_record" can never reach the app.
- The target must be valid for the action: a known screen, a position that exists on screen, one of the four languages.
- **Grounding:** every number in an `answer` must appear in the facts, in any script's digits (०–९, ௦–௯, ౦–౯ are normalised). "You have 42 children" when the facts say 15 becomes `unclear`.
- Replies are capped at 280 characters.

**Failure modes:**

| Situation | Result |
|---|---|
| No LLM key, every provider down, timeout (7 s on the client) | Sakhi gives the normal "I didn't understand" reply with example phrases |
| Offline | The assistant is skipped; the grammar still works |

**Safety:**
- The assistant cannot save. A record action only opens the talk screen, where the read-back and an explicit yes are still required.
- Medical questions get no diagnosis or dose. The prompt tells the model to refer the worker to the supervisor or ANM (the government health worker).

### 10.6 The wake word

**Listening** (`src/lib/voice/client/wake-word.ts`). Uses the browser's continuous `SpeechRecognition` in the worker's language, with interim results and 3 alternatives.

**When it runs.** Only when all of these hold:
- Voice mode is on.
- The dock is `idle` or `sleeping`.
- The phone is online.
- The page is visible.

It never runs in the background. The dock shows that it is listening for her name.

**Matching** (`src/lib/domain/wake.ts`, pure, tested). Recognisers spell an Indian name differently every time:

| Group | Spellings | When they count |
|---|---|---|
| Strong | sakhi, saki, sakki, sakhee, sachi, shakhi…; सखी, सखि, साखी, सकी, सक्खी, सख़ी; சகி, சக்கி, சாகி; సఖి, సఖీ, సకి | On their own |
| Loose (also everyday words) | sucky, socky, sake, sakshi, sathi; सच्ची, साकी, सखा… | Only right after a call word |
| Call words | hey, hi, ok, oh, arre, suno, listen; हे, अरे, ओ, सुनो; ஏய், ஹே; హే, ఓ | — |

- A name split in two by the recogniser ("sa key") is joined and checked again.
- A polite "ji" after the name is dropped.
- "sahi hai" (correct), "for god's sake" and "सच्ची बात है" do **not** wake her.

**Lifecycle:**
- **Name plus request** ("Hey Sakhi, go to profile"): the request is run straight away.
- **Name only:** she waits up to 0.9 s for more words. If none come, a short two-note chime plays (no slow TTS round trip) and she listens 250 ms later, which lets the browser recogniser release the mic first.
- **Chrome ends a session after some silence:** it restarts after 150 ms. It backs off (up to 8 s) only if sessions keep ending instantly, for example with no network or a busy mic.
- **Sakhi speaks:** the speaker takes audio focus. The listener *pauses* and checks every 0.7 s until the focus is free, then starts again. (Before this fix it stopped for good, which was the main "she won't wake" bug.)
- **Page hidden:** it stops; it starts again when the page is visible.
- **Microphone permission refused:** it stops quietly, and a tap still works.

**Putting her to sleep.** Short goodbyes, in any of the four languages:
- English: "go to sleep", "thank you", "ok bye", "that's all", "that's it", "good night", "I'm done", "you can rest", "stop listening".
- Hindi: बस, बस करो, सो जाओ, रुक जाओ, धन्यवाद, आराम करो.
- Tamil: போதும், நன்றி, தூங்கு.
- Telugu: చాలు, ధన్యవాదాలు, నిద్రపో.

She replies "Okay. Say 'Sakhi' when you need me." and goes to `sleeping`.

**Limits:**
- The Web Speech API exists in Chrome on Android and desktop and needs the internet.
- Other browsers, and offline use, fall back to tapping.
- A dedicated on-device wake-word engine (e.g. Picovoice Porcupine with a trained "Sakhi" keyword) would work offline. It needs an account and a key, so it is not built in.

### 10.7 The record conversation (`/w/talk`)

`useSakhiSession` runs the pure reducer `step(ctx, event, deps)` (`src/lib/domain/flow.ts`).

**States:** `idle`, `listening`, `processing`, `clarifying`, `disambiguating`, `awaiting_confirmation`, `saving`, `saved`, `recovering`, `cancelled`, `paused`.

**Events:**
- START
- UTTERANCE (the extraction of one turn)
- SELECT_CANDIDATE
- CONFIRM / DENY
- edits, pauses and failures

**Effects:** `speak(prompt)`, `listen`, `save(draft)` and others; the hook carries them out.

**Pattern for every record:**
1. **`ask_all`.** One open question that names everything needed. Daily: attendance, hot meals and THR. Registration: name, category, sex for a child, age, mother's or guardian's name.
2. The worker says some or all of it. **Only values with an evidence span in her words are merged** into the draft.
3. **`ask_missing`.** One combined question for whatever is still missing ("I still need the hot meals and take-home ration packets."). After repeated failed turns it falls back to asking one field at a time.
4. **Read-back** on one card: "Today: attendance 28, hot meals 25, take-home ration 30 packets. Is this correct?"
5. **An explicit yes** (`classifyConfirmation` never treats unclear words as yes) → save effect → op → queue.
6. **Saved panel** offers the next due item ("Next: Priya R.") or "Back to today". In voice mode it returns home.

**Required fields** (`validate.ts`):

| Record | Required |
|---|---|
| Daily | date, attendance, hotMeals, thrDistributed |
| Home visit | beneficiaryName, visitDate (weight and observations are asked once, but are optional) |
| Registration | name, category, sex (children only), ageMonths (adults: 14–55 years), guardianName |

**Smart steps:**
- **A visit with no name, or a name that isn't in her list:** the flow moves to `disambiguating` with `choose_due`. Sakhi lists today's due visits and asks "Which one?". The candidates are her open home-visit and follow-up tasks due today or earlier.
- **A visit opened from a task or a person:** Sakhi asks straight away "Tell me about the visit to Kavitha", instead of reading back an empty record.
- **A daily record for a day already saved:** `duplicate_daily` offers the saved one, instead of a save that would fail.
- **"Nothing else"** after the visit question goes straight to the read-back.
- **A bare name** said while the guardian is being asked fills `guardianName`.
- **"Ravi, 2 saal ka ladka, maa ka naam Kamla"** fills name, child, male, 24 months and guardian in one turn.

### 10.8 Languages

- **App language** (`users.preferred_lang`) drives the UI catalogues. **Spoken language** (`user_preferences.response_lang`) drives Sakhi's voice; changing the app language also changes the spoken one.
- **Speech recognition** gets the worker's language. Sarvam codemix and Gnani's `hi-IN,en-IN` keep English words such as "THR" or "visit" in English.
- **The four catalogues share one type**, so a missing key is a build error. Voice copy (`DOCK_COPY`, `VOICE_MODE_COPY`, prompts) exists in all four.

---

## 11. Supervisor console and the task loop

```
Supervisor /s/tasks?create=1 → AssignmentDialog (search the roster, worker defaults to the
assigned one, 4 task types) → POST /api/sup/tasks
  → the worker's phone sees it on the next poll or focus (≤ 60 s)
  → "Sakhi, visits" / home card → talk → save → the task completes on the server
  → the supervisor sees it completed, and the record appears in Reviews
```

Clarification tasks open the record's correction form with the `taskId`. The correction then completes the task.

---

## 12. Security and privacy

- **Sessions:** HTTP-only secure cookies, 5-minute cookie cache, auth rate limit of 30 requests per 60 s, sign-up disabled.
- **Jurisdiction:** every query is scoped to `actor.centreIds`. A centre named in a request is checked with `assertCentre`.
- **Audio is not stored.** The server forwards it to the STT provider and keeps only text evidence.
- **Telemetry** stores provider, layer, latency and error kind. No transcripts and no keys.
- **Prompt injection.** The worker's words reach a model only as fenced data. Neither LLM path can cause an unchecked write:
  - extraction values must be found in the transcript;
  - assistant actions must be in the list and grounded in the facts.
- **Secrets** live only in Vercel environment variables and the gitignored `.env.local` / `.env.deploy.local`. `docs/private/` is gitignored.
- **Synthetic data only.** The seed builds a fictional world; demo screens are labelled "Synthetic demo data".

---

## 13. Configuration

These are names only; set the values in Vercel or `.env.local`.

| Variable | Use |
|---|---|
| `DATABASE_URL` | Neon connection string (PGlite is used when unset locally) |
| `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL` | Auth |
| `SARVAM_API_KEY`, `GNANI_API_KEY`, `GROQ_API_KEY`, `OPENAI_API_KEY` | Voice and LLM providers; each is optional |
| `STT_ORDER`, `TTS_ORDER`, `LLM_ORDER` | Provider priority, e.g. `gnani,sarvam,groq,openai` |
| `SARVAM_TTS_CODEC` | `mp3` (default; smallest) |
| `GNANI_STT_MODEL`, `GNANI_STT_FORMAT` | Default `prisma-v3.0`, `codemix` |
| `VOICE_*_TIMEOUT_MS`, `VOICE_MAX_RETRIES`, `VOICE_BREAKER_*` | Router tuning |
| `VOICE_MAX_REQUESTS_PER_MINUTE`, `VOICE_MAX_AUDIO_SECONDS` | Abuse limits |
| `LIGHTHOUSE_API_KEY` | Optional preference memory mirror |

---

## 14. Testing

**Unit and integration** (`npx vitest run`): 19 files, 541 tests.

| Suite | Covers |
|---|---|
| `tests/domain` | Numbers, scripts, extraction, confirmation, the commands grammar, the flow reducer (ask-all, ask-missing, duplicate daily, registration in one sentence, the visit question, due-visit choice for "let's do the visit"), wake/sleep |
| `tests/domain/voice-languages.test.ts` | For each of en/hi/ta/te: wake phrases, sleep phrases, navigation, "Sakhi + request", records by voice, and everyday talk that must not wake her |
| `tests/voice` | Every provider's request shape (Sarvam, Groq, OpenAI, Gnani), router fallback, breaker, timeouts, LLM extraction verification, assistant verification and grounding, prompt fencing, VAD |
| `tests/server` | Ops idempotency, conflicts, corrections, task closing, API validation, sync queue (on PGlite) |

**E2E** (`tests/e2e`, Playwright): worker voice flow through the typed path, supervisor workflow, layout, API security.

**Not covered by automation:**
- Real microphone audio.
- The browser recogniser's behaviour on a specific phone.
- Live provider accuracy.

Check these by hand on a phone, in Chrome on Android, in each language.

---

## 15. Deployment

- **Vercel**, with functions pinned to `sin1` (`vercel.json`). Pushing to `master` deploys.
- **Neon Postgres in Singapore.** Migrations are run **by hand**:
  - `npm run db:migrate` with the production `DATABASE_URL` loaded from `.env.deploy.local`.
  - Use a small Node loader: shell `source` breaks on `&` in the URL.
  - `npm run db:seed` rebuilds the synthetic demo world relative to today's date in India.
- **After deploying:** check Deployment → Functions region = `sin1`, and `/api/voice/health` for provider configuration.

---

## 16. Known limits and next steps

- The wake word depends on Chrome's online recogniser. An on-device engine (Porcupine) would add offline and more reliable wake.
- Gnani is STT only and allows one request at a time per key. A higher-tier key or its streaming WebSocket (`wss://api.vachana.ai/stt/v3/stream`) would allow it as the primary.
- The assistant's facts do not yet include whether an unsaved draft is waiting (`draftInProgress` is always false), so "continue" relies on the grammar's resume words.
- Deferred record fields (phone, address, pregnancy dates, birth weight, voice corrections after saving) are tracked in the private roadmap.
