# Bol Sakhi verification

## Text extraction

`npm run bench` runs 80 synthetic transcripts in English, Hindi, Tamil and Telugu. The fixtures cover daily records, visits, registration, corrected counts, clarification and numbers with no clear field.

| Metric | Result |
|---|---:|
| Intent | 80/80 |
| Numeric fields | 100% |
| Expected fields | 100% |
| Complete fixture | 80/80 |

The first run missed six Romanized Tamil and Telugu attendance cases. The lexicon now recognizes both terms, and the same fixtures serve as a regression check.

## Synthetic audio

`npx tsx scripts/benchmark-audio.ts` generates four WAV clips using Sarvam Bulbul v4 Flash and sends each clip to the configured STT providers. The deterministic extractor scores attendance and meals separately. Latency measures the provider request and response in this run.

| STT provider | Numeric fields | Median latency | p95 latency |
|---|---:|---:|---:|
| Sarvam Saaras v4 | 8/8 | 289 ms | 445 ms |
| Groq Whisper Large v3 | 7/8 | 376 ms | 574 ms |

Groq joined two Hindi words in a way that obscured the meal phrase. Bol Sakhi asks the worker to clarify when a required count is missing. The sample used one generated clip per language. Regional accents, background noise and physical phone microphones require separate verification.

Sarvam 105B and Groq GPT-OSS 20B each returned an evidence-backed attendance field in one synthetic check.

## Demo walkthrough

1. Sign in as Meena and assign a visit in Rampur to Sunita.
2. Sign in as Sunita in a separate browser context. Open the task and record the visit.
3. Enter a deliberately inconsistent daily count, correct it, check the read-back and confirm.
4. Start a visit for Priya and select the correct person from the two matching names.
5. Review the completed visit as Meena and assign a follow-up. Return to Sunita to see the update.
6. Disconnect the worker browser, record and confirm a visit, then reconnect and verify one synced copy.

The demo accounts and local setup are in the [README](../README.md). Lighthouse Memory remains optional. The configured account has no storage attached.
