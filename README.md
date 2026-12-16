<div align="center">

<img src="src/app/icon.svg" width="72" alt="Bol Sakhi logo" />

# Bol Sakhi

**Voice-first record keeping for India's Anganwadi workers.**

Say it the way you'd tell a colleague. Sakhi fills the register, reads it back, and saves only when you say yes.

[**Live demo →**](https://bol-sakhi.vercel.app)

![Next.js](https://img.shields.io/badge/Next.js_16-000?logo=nextdotjs&logoColor=fff)
![React](https://img.shields.io/badge/React_19-20232a?logo=react&logoColor=61dafb)
![TypeScript](https://img.shields.io/badge/TypeScript-3178c6?logo=typescript&logoColor=fff)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_v4-0f172a?logo=tailwindcss&logoColor=38bdf8)
![PostgreSQL](https://img.shields.io/badge/Neon_Postgres-00e599?logo=postgresql&logoColor=000)

<img src="public/art/entry.webp" width="640" alt="An Anganwadi worker visiting a mother and child" />

</div>

---

## The problem

Anganwadi workers run India's village child-care centres. Every day they record attendance,
hot meals, take-home rations, home visits and child weights: on paper, then again in an app,
often in a language the app doesn't speak, on a cheap phone, outdoors.

Bol Sakhi lets them **speak** the record instead. One sentence like
*"aaj 28 bachche aaye, 25 ko garam khana mila, 30 ration packet diye"* becomes a complete,
validated daily record.

## Features

### For workers (mobile)
- **Speak, don't type.** Hindi, Tamil, Telugu and English, including code-mixed speech.
- **Hands-free "Sakhi mode".** Say *"Sakhi"* or *"Hey Sakhi"* to wake it; ask for today's
  visits, open a beneficiary or start a record without touching the screen.
- **Asks once, confirms always.** Sakhi asks only for what is missing, reads the record back,
  and saves only after a clear "yes". Silence or unclear speech never saves anything.
- **Same-name disambiguation.** Two children named Priya? Sakhi asks which one.
- **Works offline.** Records queue on the phone and sync once, safely, when the signal returns.
- **Weight trends.** A lower reading than the last visit raises a review flag for the supervisor.

### For supervisors (desktop)
- Dashboard of submissions, visits, overdue tasks and pending reviews across centres.
- Review queue with full version history of every record.
- Assign visits and follow-ups, reassign beneficiaries, and export daily records as CSV.

## How it works

```
 Microphone ─▶ Speech-to-text ─▶ Command / wake-word grammar ─▶ Deterministic extraction
                (Sarvam · Gnani ·      (no AI needed for             (numbers, names, dates
                 Groq · OpenAI)         common commands)               in 4 languages)
                                               │
                                               ▼
                            Assistant layer for free-form requests
                     (closed list of actions, checked against the worker's
                         permissions and the facts on screen)
                                               │
                                               ▼
        Read-back & confirmation ─▶ Offline queue (IndexedDB) ─▶ Idempotent write API ─▶ Postgres
```

- **Deterministic first.** Extraction, validation and confirmation are pure TypeScript with
  no model in the loop, so the same words always give the same record.
- **AI where it helps.** Language models only turn a free-form request into one of a fixed
  set of actions, and every action is verified on the server before it runs.
- **Provider fallback.** Speech and language providers are tried in a configurable order, so
  one outage doesn't stop the app.
- **Safe writes.** Every write carries a client operation ID, so retries after a dropped
  connection never create duplicates.

## Tech stack

| Layer | Technology |
|---|---|
| App | Next.js 16 (App Router), React 19, TypeScript |
| UI | Tailwind CSS v4, Motion, Recharts |
| Data | Drizzle ORM · Neon PostgreSQL (production) · PGlite (local) |
| Auth | Better Auth (email + password, role- and centre-scoped access) |
| Offline | Dexie / IndexedDB queue, service-worker app shell |
| Voice | Sarvam, Gnani, Groq and OpenAI adapters behind one router |
| Testing | Vitest (579 tests), Playwright end-to-end journeys |
| Hosting | Vercel |

## Getting started

**Requirements:** Node.js 20+ and npm. No database server is needed locally: with
`DATABASE_URL` empty, the app runs on embedded PGlite.

```bash
git clone https://github.com/dhruv-socials/Bol-Sakhi.git
cd Bol-Sakhi
npm install

cp .env.example .env.local        # then set BETTER_AUTH_SECRET to any long random string

npm run db:migrate
npm run db:seed                   # creates the synthetic demo data
npm run dev                       # http://localhost:3000
```

Voice providers are optional. Add `SARVAM_API_KEY`, `GNANI_API_KEY`, `GROQ_API_KEY` or
`OPENAI_API_KEY` to `.env.local` to enable cloud speech; without them the app falls back to
the browser's own speech recognition and typed input.

### Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start the development server |
| `npm run build` · `npm start` | Production build and server |
| `npm test` | Unit and integration tests (Vitest) |
| `npm run test:e2e` | End-to-end browser journeys (Playwright) |
| `npm run typecheck` · `npm run lint` | TypeScript and ESLint |
| `npm run db:migrate` · `npm run db:seed` | Apply migrations · reset demo data |

## Demo accounts

All demo accounts use the password **`sakhi-demo-2026`**.

| Account | Role | Language |
|---|---|---|
| `sunita@demo.bolsakhi.in` | Worker | Hindi |
| `kavitha@demo.bolsakhi.in` | Worker | Tamil |
| `lakshmi@demo.bolsakhi.in` | Worker | Telugu |
| `asha@demo.bolsakhi.in` | Worker | English |
| `meena@demo.bolsakhi.in` | Supervisor | English |

Workers land on `/w`, supervisors on `/s`.

## Project structure

```
src/
├── app/            Routes: /w (worker), /s (supervisor), /login, /api
├── components/     UI kit, worker, supervisor and voice components
├── lib/
│   ├── domain/     Pure engine: commands, wake word, extraction, validation, flow
│   ├── voice/      Speech and language providers, router, browser capture
│   ├── offline/    IndexedDB queue and sync
│   └── i18n/       Copy in English, Hindi, Tamil and Telugu
└── server/         Auth, database schema, services
tests/              Vitest suites and Playwright journeys
```

## Design

The interface follows a "field journal" look: warm paper surfaces, a single deep-green accent
for everything you can tap, and a light theme chosen on purpose for phones used in direct
sunlight. It is checked down to 320px screens, meets WCAG AA contrast, works with a keyboard,
and respects the reduced-motion setting.

## Data and safety

- All demo data is **synthetic**. Do not enter real beneficiary data.
- The value limits used for validation are demo plausibility checks, not official ICDS rules.
- Concern flags describe observations ("weight decreased since last visit"); they are not diagnoses.
- Access is scoped by role and centre on the server. Workers see only their own records;
  supervisors see only their centres.
