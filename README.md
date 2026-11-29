# Bol Sakhi

**Speak the day's work. Bol Sakhi writes it down, checks it, reads it back, and saves it only when she says it's right. Her supervisor sees what needs follow-up.**

Bol Sakhi ("speaking friend") is a voice-first app for **Anganwadi workers** and their **supervisors**. A worker speaks about her day, a home visit, or a new beneficiary in **Tamil, Hindi, Telugu, English, or a mix**. Bol Sakhi shows **exactly which words became which field**, asks back when something doesn't add up, and saves on the phone after she confirms. Weight drops and reported concerns become follow-up flags, which reach a **supervisor console** where they can be marked reviewed, and the review comes back to her phone. **It never gives medical advice.**

<p>
  <img src="docs/images/today-tamil.png" width="200" alt="Today screen in Tamil: microphone and today's tasks">
  <img src="docs/images/confirm-understood-hindi.png" width="200" alt="Hindi record with the words that produced each field highlighted">
  <img src="docs/images/visit-flagged-tamil.png" width="200" alt="Tamil home visit flagged for supervisor review">
</p>
<p><img src="docs/images/supervisor-console.png" width="620" alt="Supervisor console: flag queue with the worker's own words, and centre summaries"></p>

> Round 2 hackathon prototype · Theme: healthcare access · **One command, no API keys.**

---

## Contents

- [Why Bol Sakhi](#why-bol-sakhi)
- [Who benefits](#who-benefits)
- [What it does](#what-it-does)
- [Quick start](#quick-start)
- [Demo walkthrough (3 minutes)](#demo-walkthrough-3-minutes)
- [Screenshots](#screenshots)
- [How it works](#how-it-works)
- [Languages: what she can say](#languages-what-she-can-say)
- [Voice input paths](#voice-input-paths)
- [Tech stack](#tech-stack)
- [API](#api)
- [Configuration](#configuration)
- [What is simulated and what is real](#what-is-simulated-and-what-is-real)
- [Privacy and safety](#privacy-and-safety)
- [Project structure](#project-structure)
- [Development and testing](#development-and-testing)
- [Known limitations](#known-limitations)
- [Roadmap](#roadmap)
- [License](#license)

---

## Why Bol Sakhi

Anganwadi workers care for pregnant women, new mothers and young children. Their digital work is heavy. **Poshan Tracker** asks them to register beneficiaries, track attendance, hot meals and take-home ration, run monthly growth monitoring, and keep up with a home-visit schedule (Due / Completed / Missed). In Tamil Nadu, workers report entering much of the same height and weight data a second time into **TN ICDS**. Field reports describe:

- workers staying late to upload data when the network fails;
- low-storage government phones;
- face-capture failures;
- a digital workload that has roughly doubled.

Sources are at the end of this section.

Bol Sakhi doesn't replace those systems. It's a **voice-first front door** to the same daily tasks:

| Today | With Bol Sakhi |
|---|---|
| Forms and typing, field by field | **One sentence**, in her own language or a mix |
| Upload problems when the network fails | **Works offline**; syncs when back online |
| The same data typed into two apps (Tamil Nadu) | An **entry sheet** to copy from, in a fixed order |
| Mistakes found later, if at all | **Checked and asked back** before saving ("Did you say 12 or 20?") |
| Follow-ups depend on memory | **Flags with her own words** reach the supervisor; the review comes back |

<sub>Sources: [PIB on Poshan Tracker](https://www.pib.gov.in/PressReleasePage.aspx?PRID=2117763), [PIB factsheet](https://pib.gov.in/FactsheetDetails.aspx?Id=150744), [poshantracker.in](https://www.poshantracker.in/), [BehanBox](https://behanbox.com/2025/05/14/from-caregivers-to-data-workers-the-hidden-burden-on-tamil-nadus-anganwadi-workers/), [ThePrint](https://theprint.in/ground-reports/tamil-nadus-anganwadi-workers-are-drowning-in-data-duties-apps-otps-digital-surveillance/2630552/), [OdishaTV](https://odishatv.in/odisha/odisha-anganwadi-workers-protest-in-bhubaneswar-demand-govt-employee-status-and-salary-hike-12834581), [The Tribune](https://www.tribuneindia.com/news/haryana/technical-glitches-hamper-anganwadi-workers-job-to-update-nutrition-data). These are reported conditions; Bol Sakhi has not been field-tested.</sub>

## Who benefits

| Who | How Bol Sakhi is meant to help |
|---|---|
| **Anganwadi workers** (primary users: mostly women aged 30–50, low-end Android phones) | Speak instead of type. See what the app understood before anything is saved. When she's unclear, she gets one question at a time. She can see who is due for a visit and each person's weight history, and an entry sheet saves her hunting for values when copying into the official apps. |
| **Pregnant women, lactating mothers, young children** | Less time on data entry should leave more attention for them, and drops in weight are less likely to go unnoticed. |
| **Supervisors** | A flag queue with the facts and the worker's own words, highlighted. Per-centre summaries (today's record, visits due and missed). "Mark reviewed" with a note goes back to the worker. |
| **The ICDS programme** | Records are checked at the source: hot meals can't silently exceed attendance, weights are range-checked, and nothing is saved without confirmation. |

These are the intended benefits of a prototype, not measured outcomes.

## What it does

**Worker app** (phone-first, works offline):

| Feature | In short |
|---|---|
| **Today** | The microphone stays the hero. Below it: today's daily record status, visits due this month, open flags, and records waiting to sync. |
| **Daily record by voice** | Date (default today; "yesterday / kal / நேற்று / నిన్న"), attendance, hot meals, and take-home ration for children, pregnant women and lactating mothers. |
| **Home visit by voice** | Name, type, weight, date, and a note in her own words. The weight is compared with that person's last saved weight. |
| **Add person by voice** | "Add Meena, she is pregnant" / "ரம்யாவை சேர், கர்ப்பிணி" adds her to the register. |
| **What I understood** | Her sentence, with the words behind each field highlighted in that field's colour, matching the card. |
| **Confirm loop** | Spoken read-back, then *"Is this correct?"*. She confirms by voice (*yes, haan, aama, avunu…*) or by button, or changes one field by voice (*"change hot meals to 14"*). |
| **Error recovery** | Unclear or very short speech → "say it again". Two failures → guided mode, one field at a time. "12 or 20" → *"Did you say 12 or 20?"*. Hot meals > attendance → asks which is right. 10 s of silence → repeats once, then waits. Microphone blocked → typing or dictation box. |
| **Visits: Due / Done / Missed** | Who still needs a visit this month and who was missed last month (simplified monthly rule, labelled on screen). "Visit" starts a voice visit for that person, so a short answer like "9.8 kilo" is enough. |
| **People** | The beneficiary register, searchable. Each person has their status this month and a **recorded weight history** chart (no growth classification). |
| **Records + entry sheet** | Everything saved, its sync status, the flags, and per record an **entry sheet**: values in a fixed order with copy buttons, to type into Poshan Tracker / TN ICDS. |
| **Sync** | Records are saved on the phone first (**"Saved on phone"**). The Sync button, or coming back online, sends them to the demo server (**"Synced (simulated)"**). Supervisor reviews come back automatically. |
| **Play sample** | Runs a Hindi/Hinglish daily record and a Tamil home visit through the whole flow with no microphone, then syncs. |

**Supervisor console** (`/supervisor`, desktop):

| Feature | In short |
|---|---|
| **Flag queue** | Open and reviewed flags. Each shows the facts ("Weight 9.4 kg is lower than the last saved 10.1 kg…"), the **worker's own words with the same highlights**, and the full record. |
| **Mark reviewed** | With an optional note ("Will visit on Friday"). The worker's phone shows "Reviewed by supervisor" and the note. |
| **Centres** | Today's attendance / hot meals or **Not submitted**, visits this month, due, missed, open flags. Click a centre to filter. |
| **Demo data** | One click loads three example centres (Tamil, Hindi, Telugu). Every record is generated by running a spoken sentence through the real extraction and flag code. |

**Safety principle:** flags carry the text **"Flagged for supervisor review"** and only restate facts or the concerns she reported. There is no advice, diagnosis or growth classification anywhere.

## Quick start

You need Docker:

```bash
docker compose up --build
```

- Worker app: **http://localhost:3000**. Press **Play sample** (மாதிரி இயக்கு / नमूना चलाएँ).
- Supervisor console: **http://localhost:3000/supervisor**.

**Live demo (worker app only):** **https://bol-sakhi.vercel.app**. Open it on a phone to try Play sample, speaking a record, People and Visits; records stay on the phone. Sync and the supervisor console need the server, so run Docker for the full app.

No `.env` file or API key is needed. Without a key the header shows **"AI: key not set"**, and the built-in rule-based extractor does all the work. On a laptop the worker app appears inside a phone frame, with a live "What Bol Sakhi understood" panel beside it.

<details>
<summary>Without Docker (Node 20+)</summary>

```bash
npm install
npm run build
npm start          # http://localhost:3000 (demo server data goes to ./data)
```
</details>

## Demo walkthrough (3 minutes)

1. Open **http://localhost:3000** and press **Play sample**. The app plays a Hindi/Hinglish daily record: *"Aaj 18 bachche aaye, garam khana 20 bachchon ne khaya. Take home ration bachchon ko 12, garbhvati mahilaon ko 5, dhatri maon ko 4."*
2. **Hot meals (20) > attendance (18)**: both rows are highlighted, Save is disabled, and it asks which is right. The sample answers *"hot meals 16 kar do"*. Only that field changes, and the whole record is read back. *"haan"* → **Saved on phone**.
3. A **Tamil home visit** follows, with English words mixed in: *"இன்று குழந்தை கவிதா வீட்டுக்கு போனேன். Weight 9.4 கிலோ. சரியா சாப்பிடல, fever இருக்கு."* கவிதா's last visit was 10.1 kg, so the card shows **"Flagged for supervisor review"**. *"ஆமா"* → saved. The sample then **syncs**.
4. Open **People → கவிதா** to see the weight history (10.1 → 9.4 kg).
5. Open **/supervisor**. கவிதா's flag is in the queue with the worker's highlighted words. Add a note and press **Mark reviewed**.
6. Back on the phone: **Records → Sync now** (or wait up to 30 s). The flag now shows **"Reviewed by supervisor"** with the note.
7. In the console, **Load demo data** adds three demo centres, one of which hasn't submitted today's record.

If the browser has no voice for a language, the text is shown large with a note saying so, and the flow continues.

## Screenshots

Captured at phone width (412 px) and on a 1440 px desktop from the running container.

| | | |
|:-:|:-:|:-:|
| <img src="docs/images/today-tamil.png" width="220" alt="Today"><br>**Today (Tamil)**: mic plus today's tasks | <img src="docs/images/clarifying-question-hindi.png" width="220" alt="Clarifying question"><br>**Asks back (Hindi)**: hot meals 20 > attendance 18 | <img src="docs/images/confirm-understood-hindi.png" width="220" alt="What I understood"><br>**What I understood**: words → fields |
| <img src="docs/images/visit-flagged-tamil.png" width="220" alt="Flagged visit"><br>**Home visit (Tamil)**, flagged | <img src="docs/images/person-weight-history.png" width="220" alt="Person page"><br>**Person**: recorded weights only | <img src="docs/images/review-on-phone.png" width="220" alt="Review on phone"><br>**Records**: the supervisor's review came back |

<img src="docs/images/desktop-stage.png" width="720" alt="Desktop: phone app with the live understanding panel"><br>**On a laptop**: the phone app with a live panel showing what was understood and which checks are pending.

## How it works

### System architecture

Everything the worker depends on runs **in the phone's browser**: speech, extraction, validation, storage. The single container serves the app, runs the **demo sync server** and **supervisor console**, and, only with a key, an optional AI extractor.

```mermaid
flowchart LR
  W["Anganwadi worker"]
  S["Supervisor"]
  subgraph phone["Phone browser - installable web app"]
    SP["SpeechProvider<br/>Web Speech, Dictation, Sample"]
    FC["FlowController<br/>ask, listen, clarify, confirm"]
    EX["Extraction<br/>cleaner, rules, evidence, validator, flags"]
    UI["Screens<br/>Today, Visits, People, Records"]
    ST["RecordStore<br/>localStorage"]
  end
  subgraph box["One Docker container - Node and Express on port 3000"]
    SYNC["POST /api/sync<br/>demo server"]
    DATA["JSON data file<br/>named volume"]
    SV["Supervisor API<br/>overview, review, demo data"]
    AI["POST /api/extract<br/>optional, guarded"]
  end
  CON["Supervisor console<br/>/supervisor"]
  CLAUDE["Claude API<br/>only with a key"]

  W -->|"speaks or types"| SP
  SP -->|"transcript"| FC
  FC --> EX
  FC --> UI
  FC -->|"after she confirms"| ST
  ST -->|"Sync or back online"| SYNC
  SYNC --> DATA
  SYNC -->|"reviews come back"| ST
  DATA --> SV
  SV --> CON
  S --> CON
  CON -->|"Mark reviewed"| SV
  FC -.->|"only if key set"| AI
  AI -.-> CLAUDE
```

### Extraction pipeline

```mermaid
flowchart LR
  T["Transcript"] --> CL["Cleaner<br/>drops fillers, never numbers"]
  CL --> RX["Rule extractor<br/>keywords and numbers, 4 languages"]
  RX --> EV["Evidence<br/>which words gave which field"]
  CL -.->|"only with key"| LLM["Claude<br/>strict JSON"]
  LLM -.-> G["Guard<br/>numbers must be spoken"]
  RX --> PICK["Use AI result if usable,<br/>else rules"]
  G -.-> PICK
  PICK --> V["Validator<br/>finds problems, never edits"]
  V -->|"problem"| Q["Ask one short question"]
  Q -->|"her answer"| V
  V -->|"all clear"| C["Confirm card, highlights, read-back"]
  C -->|"yes"| S["Saved on phone"]
  C -->|"change one field"| V
```

- **Cleaner** removes fillers ("umm", "matlab") and stuttered words, but keeps every number (digits and number words) exactly as said.
- **Rule extractor** finds field keywords ("anchors") and numbers, then pairs each number with its field by word distance and word order. Recognisers rarely return punctuation, so it can't rely on commas.
- **Evidence**: every token carries its character position, so the extractor can return *which words* produced each field. The confirm card, the desktop panel and the supervisor console highlight them.
- **Validator** checks hot meals ≤ attendance, whole counts ≤ 100, plausible weight for the type, and required fields. Each problem becomes one short question; it never changes a value.
- **Optional AI** asks Claude for strict JSON through structured outputs. A guard drops any number she didn't say and any name not in the transcript. Any failure falls back to the rules.

### Conversation flow

```mermaid
stateDiagram-v2
  [*] --> Asking
  Asking --> Listening: question spoken
  Listening --> Processing: transcript received
  Listening --> Asking: 10 s silence, repeat once
  Listening --> Waiting: silence again
  Waiting --> Listening: mic tapped
  Processing --> Asking: unclear or under 3 words
  Processing --> Guided: second failure
  Guided --> Processing: one field answered
  Processing --> Clarify: ambiguity or inconsistency
  Clarify --> Processing: her answer
  Processing --> Confirm: record complete
  Confirm --> Processing: spoken correction
  Confirm --> Saved: yes, haan, aama, avunu
  Saved --> [*]
```

### Follow-up loop

```mermaid
sequenceDiagram
  participant W as Worker phone
  participant D as Demo server
  participant S as Supervisor console
  W->>W: visit saved with flag, Saved on phone
  W->>D: Sync or back online, POST /api/sync
  D-->>W: syncedIds, marked Synced simulated
  S->>D: GET /api/supervisor/overview
  D-->>S: flag queue with her highlighted words
  S->>D: Mark reviewed with a note
  W->>D: pull every 30 s or Sync now
  D-->>W: reviews, flag shows Reviewed by supervisor
```

## Languages: what she can say

Field words from every language are always active, so mixed sentences work.

| Language | Example |
|---|---|
| Hindi / Hinglish | *"Aaj 18 bachche aaye, garam khana 20 bachchon ne khaya"* · *"Priya ke ghar gayi, bachchi ka wazan saadhe nau kilo"* · *"naam Sunita hai, dhatri maa"* |
| Tamil | *"இன்று 22 குழந்தைகள் வந்தனர் 20 பேர் சூடான உணவு சாப்பிட்டனர்"* · *"ரம்யாவை சேர், கர்ப்பிணி"* |
| Tamil + English | *"இன்று attendance 22, hot meals 20"* · *"Weight 9.4 கிலோ … fever இருக்கு"* |
| Telugu | *"ఈరోజు 25 మంది పిల్లలు వచ్చారు 22 మంది భోజనం తిన్నారు"* · *"పేరు రాధ, పాప"* |
| English | *"18 children came and 20 had hot meals"* · *"Add Meena, she is pregnant"* |

Numbers can be digits or words: *twenty five*, *barah* (12), *saadhe nau* (9.5), *இருபது* (20), *పది* (10). Negated concerns are not flagged, so *"bukhar nahi hai"* (no fever) records no fever.

## Voice input paths

The app talks to one `SpeechProvider` interface (`start(lang)`, `stop()`, `onTranscript`, `onError`) with three implementations:

1. **Web Speech** (default, no key): the browser's recogniser with `ta-IN`, `hi-IN`, `te-IN`, `en-IN`. Supported by Chrome and Edge, including Chrome on Android (not yet tested on a real phone).
   - Browsers only allow the microphone on `https://` or `http://localhost`. On a phone, use an HTTPS tunnel or the dictation path.
   - Chrome's recogniser uses an online service; offline, use the dictation path. Extraction and saving still work offline.
2. **Dictation box** ("Type or dictate instead"): any system dictation tool that types into the focused field works, for example **Wispr Flow** or the keyboard microphone. Wispr Flow is a dictation app, not an API; Bol Sakhi has **no direct integration** with it.
3. **Play sample**: built-in sentences, no microphone.

Read-back uses `speechSynthesis` with a voice chosen by language. With no voice, or a voice that fails, the text stays on screen with a note.

## Tech stack

| Layer | Choice | Why |
|---|---|---|
| UI | **React 19 + TypeScript 7**, built with **Vite 8**; a tiny history-API router | Fast, typed, small; one codebase for the phone app, the desktop stage and the supervisor console. |
| Fonts | **Figtree** + **Noto Sans Tamil / Devanagari / Telugu** (`@fontsource`, script subsets only) | Consistent Indic text on every phone, bundled so it works offline (about 200 KB of Indic fonts). |
| Speech in / out | **Web Speech API**, **speechSynthesis** (+ dictation box, sample) | Free, no key, built into Chrome/Edge for Indian locales. |
| Extraction | Hand-written **rule engine** with evidence spans | Works offline with no key and is predictable: it never invents a value, and it can show why. |
| Optional AI | **Claude** via `@anthropic-ai/sdk` + **Zod** structured outputs (default `claude-opus-5-5`) | Handles free-form speech better; strict JSON, then guarded against invented values. |
| Backend | **Node + Express 5**, bundled with **esbuild** | Serves the app, the demo sync server and the supervisor API; shares the extraction and schedule code with the browser. |
| Storage | Phone: **localStorage** behind `RecordStore`. Demo server: a **JSON file** (atomic writes) on a Docker volume | Phone works offline; demo server needs no database. Both are swappable. |
| Offline | **Service worker** generated at build time | Pre-caches every built file; the app opens offline after the first visit. |
| Tests | **Vitest 5**, 61 tests | Extraction in 4 languages, evidence spans, schedule rule, flow, sync/review round trip, server without keys. |
| Packaging | **Multi-stage Docker** (`node:22-alpine`) + **docker compose** | One container, one command; tests run during the image build. |

## API

| Method and path | Purpose |
|---|---|
| `GET /api/status` | `{llm: "key not set" \| "ready", sync: "simulated", version}`; drives the badge. |
| `POST /api/extract` | Optional AI extraction (only with a key), guarded. Returns `{ok:false, reason:"key not set"}` otherwise. |
| `POST /api/sync` | Phone → demo server: `{centre, records}`. Upserts by id and returns `{syncedIds, reviews}`. A phone can't overwrite another centre's record. |
| `GET /api/supervisor/overview?today=` | Totals, per-centre summary and the flag queue. |
| `GET /api/supervisor/records?centre=&type=` | Records for one centre. |
| `POST /api/supervisor/flags/:recordId/review` | `{note?, flagIndex?}`: marks a flag reviewed. |
| `POST` / `DELETE /api/supervisor/demo` | Load or remove the three demo centres (only demo records are touched). |

Request bodies are validated with Zod. Errors come back as JSON, never as a crash.

## Configuration

All variables are **optional**.

| Variable | Default | What it does |
|---|---|---|
| `ANTHROPIC_API_KEY` | *(unset)* | Turns on the optional AI extractor. When unset, `/api/status` returns `{"llm":"key not set"}`, the UI shows the **"key not set"** badge, and the rule-based extractor is used. Nothing crashes. |
| `ANTHROPIC_MODEL` | `claude-opus-5-5` | Model used by the AI extractor. |
| `DATA_DIR` | `./data` (`/app/data` in Docker) | Where the demo server keeps synced records. Compose mounts a named volume there, so data survives restarts. |
| `PORT` | `3000` | HTTP port when running `npm start` directly. Under docker compose it is fixed at 3000. |
| `WEB_DIR` | *(unset)* | Advanced: where to serve the built frontend from. When unset, `dist/web` next to the bundled server. |

To use a key, export it in your shell or put it in a `.env` file next to `docker-compose.yml` (see [.env.example](.env.example)).

## What is simulated and what is real

| Part | Status |
|---|---|
| Speech recognition and spoken read-back | **Real**, in the browser. With no voice for a language, the text is shown with a note. |
| Extraction, evidence highlights, validation, clarifying questions, guided mode, flags | **Real**, running on the phone with no network. |
| Beneficiary register, weight history, Due / Done / Missed | **Real**, computed from records on the phone. The visit rule is **simplified** (one visit with a weight per person per month), not Poshan Tracker's official schedule. |
| Saving | **Real, local first**: `localStorage` on the phone, labelled **"Saved on phone"**. |
| Sync | **Real HTTP to a demo server** in this container, labelled **"Synced (simulated)"**. It stands in for Poshan Tracker; **Poshan Tracker and TN ICDS are not connected**. |
| Supervisor console | **Real, but a demo**: **no login** (out of scope), and it shows whatever phones synced to this server. A real deployment needs authentication and roles. |
| Live web link (Vercel) | **Worker app only**, served as static files with no server. Everything on the phone works; Sync keeps records queued and the supervisor console explains how to run Docker. |
| Demo centres | **Generated sample data**, marked as demo, removable in one click. |
| AI extraction (Claude) | **Real but optional**; runs only with `ANTHROPIC_API_KEY`, guarded, falls back to rules. |
| Entry sheet | A **manual copy aid**; it does not submit anything to the official apps. |
| Face recognition / e-KYC, login, multiple users, medical advice, growth classification, height/MUAC | **Not built** (out of scope or deliberately absent). |

## Privacy and safety

- **Records are saved on the phone first.** They only leave it when she syncs (Sync button, coming back online, or at the end of Play sample, which syncs everything waiting), and then only to this app's own demo server, never to Poshan Tracker.
- **Speech and AI services:** Chrome's recogniser sends audio to the browser vendor's online service. With an API key, the transcript (and saved names, to help matching) is sent to the Claude API. Without a key, with the dictation box and without syncing, no records leave the phone. The app does check this server every 30 s for supervisor reviews, sending the centre ID, centre name and worker name.
- **The demo console has no login.** Use demo data only; a real deployment needs authentication.
- **Saved only after she confirms**, and numbers are never changed silently.
- **No advice.** Flags restate facts and the concerns she reported; the weight chart shows recorded values only.
- **AI cannot invent numbers or names**: the guard drops unspoken numbers and names not in the transcript.

## Project structure

```
.
├── docker-compose.yml        one service on :3000, optional env, named data volume
├── Dockerfile                multi-stage: build + test → slim runtime (non-root)
├── server/
│   ├── index.ts, app.ts      start-up, routes, static files, JSON error handler
│   ├── extract.ts, llm.ts    optional Claude extraction + guard
│   ├── store.ts              demo server storage (JSON file, atomic writes)
│   ├── supervisor.ts         /api/sync and the supervisor API (Zod-validated)
│   └── demo.ts               demo centres, generated through the real extraction code
├── web/src/
│   ├── extract/              cleaner, numbers, rules (+ evidence), validator, flags, intents, guard, schedule, languages
│   ├── flow/                 FlowController (the conversation), read-back and questions
│   ├── speech/               SpeechProvider, WebSpeech, Dictation, Sample, Speaker
│   ├── store/                RecordStore (localStorage / memory), profile
│   ├── screens/              Home (Today), VisitMode (Visits), People, Person, Records, Confirm, supervisor/
│   ├── components/           Shell, CaptureView, RecordCard, Highlight, WeightTrend, StagePanel, Icons
│   ├── i18n/                 Tamil, Hindi, Telugu, English strings
│   └── App.tsx, route.ts, api.ts, types.ts, styles.css
├── tests/                    61 tests
└── docs/
    └── images/               screenshots
```

## Development and testing

```bash
npm install
npm run dev:server   # API + demo server on :3000 (auto-reload)
npm run dev          # Vite on :5173, proxies /api to :3000
npm test             # 61 tests
npm run typecheck    # web + server
npm run build && npm start
```

The tests cover:

- **Extraction:** four languages and mixed sentences, number words, and exact evidence spans.
- **Conversation:** yes/no, spoken corrections, registration by voice, a visit started from a person page, the validator and flags (with a check that flag text has no advice words), and the AI guard.
- **Recovery:** the full **Play sample** flow, guided mode, the 10-second silence rule, and a denied microphone.
- **Schedule:** the Due / Done / Missed rule.
- **Server:** the **sync → review → sync back** round trip, cross-centre overwrite protection, demo data load and removal, and the server with no keys.

The Docker build runs the suite too.

## Known limitations

- Number words cover common forms (English; Hindi 0–30 plus round tens and *saadhe / dedh / dhai*; Tamil 0–20 plus spaced tens; basic Telugu). Digits, which recognisers usually return, always work.
- People are matched **by name, per centre**. There are no beneficiary IDs yet.
- Rule-based name finding relies on cues (*"Priya ke ghar"*, *"கவிதா வீட்டுக்கு"*, *"visited Lakshmi"*, *"name is …"*, *"add Meena"*) or names already saved.
- The supervisor console is in English, as are the desktop panel's fixed text and the flag detail sentences (also shown on the worker's card). The rest of the worker app is in four languages.
- Not yet tested: the AI path with a real key, a real phone microphone, and switching a device offline and back live. Fallbacks cover each one.
- Translations were written for this prototype and should get a native-speaker review.

## Roadmap

Ideas, **not built**:

- Approved integration with Poshan Tracker / TN ICDS, replacing the demo server.
- Login and roles for supervisors; multiple workers per centre.
- Beneficiary IDs, the official home-visit schedule, height and MUAC.
- On-device speech recognition for fully offline voice.
- Field testing with Anganwadi workers and supervisors.

## License

[MIT](LICENSE) © Bol Sakhi contributors
