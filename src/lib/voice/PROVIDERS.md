# Voice providers

"Verified" = read on the official doc page listed. "Assumed" = inferred, must be confirmed with a live key.
All model ids are env-overridable (`src/lib/voice/server/config.ts`). A provider without its key reports `isConfigured() === false` and is skipped.

## Sarvam AI (primary: STT, TTS, LLM)
Auth header `api-subscription-key: $SARVAM_API_KEY`.

- **STT** `POST https://api.sarvam.ai/speech-to-text` (multipart). Doc: https://docs.sarvam.ai/api-reference-docs/speech-to-text/transcribe
  - Verified: fields `file`, `model`, `language_code`, `mode`. Models: `saaras:v4` (default/recommended) and `saaras:v3` (legacy). `mode` (saaras only) is one of `transcribe|translate|verbatim|translit|codemix`; `codemix` keeps English words in Latin script and Indic words in native script. `language_code`: `hi-IN`, `ta-IN`, `te-IN`, `en-IN`…, or `unknown` for auto-detect. Formats include WAV, MP3, AAC, OGG, OPUS, FLAC, MP4/M4A, WebM. REST is meant for audio under 30 s; use the Batch API for longer. Response `{request_id, transcript, language_code, …}`.
  - Defaults: `SARVAM_STT_MODEL=saaras:v4`, `SARVAM_STT_MODE=codemix`.
  - Assumed: no maximum file size is documented. `saarika:*` models no longer appear in the docs.
- **TTS** `POST https://api.sarvam.ai/text-to-speech` (JSON). Docs: https://docs.sarvam.ai/api-reference-docs/text-to-speech/convert, https://docs.sarvam.ai/api-reference-docs/getting-started/models/bulbul
  - Verified: fields `text` (1 to 2500 chars), `language_code`, `model` (`bulbul:v3` default, `bulbul:v4-flash` newer), `speaker`, `speech_sample_rate`, `pace`, `output_audio_codec` (default `wav`). Response `{request_id, audios:[base64]}`. Speakers are model-specific (lowercase); a mismatch returns 400.
  - Bol Sakhi defaults to `SARVAM_TTS_MODEL=bulbul:v4-flash` and lets Sarvam pick its default speaker. A `bulbul:v3` override uses `priya` unless a speaker is configured.
- **LLM** `POST https://api.sarvam.ai/v1/chat/completions` (OpenAI-shaped, `Authorization: Bearer`). Doc: https://docs.sarvam.ai/api-reference-docs/chat/chat-completions
  - Verified: models `sarvam-105b` and `sarvam-105b-conversations`. `response_format` supports `json_object` and `json_schema`. `reasoning_effort` takes `none|low|medium|high|max` or `null` (off).
  - Defaults: `SARVAM_LLM_MODEL=sarvam-105b`, `json_object`, `reasoning_effort:null`.
- **Errors** (verified on the pages above): body `{error:{message, code, request_id}}`. Codes include `insufficient_quota_error` and `rate_limit_exceeded_error`, both on 429; we branch on the body text. 403 means a bad key.

## Gnani Vachana (STT, off until GNANI_API_KEY is set)
- **STT** `POST https://api.vachana.ai/stt/v3`, header `X-API-Key-ID`, multipart `audio_file`, `language_code` (e.g. `hi-IN,en-IN`), `model=prisma-v3.0`, `format=codemix`, `keyterms`. Response `{ success, transcript, detected_language_code }`. Max 30 s audio; one concurrent request per key (429). Doc: https://docs.gnani.ai/api/STT/speech-to-text (verified 2026-12).

## Groq (secondary STT, LLM)
- **STT** `POST https://api.groq.com/openai/v1/audio/transcriptions`. Doc: https://console.groq.com/docs/speech-to-text
  - Verified: `file`, `model`, `language` (ISO-639-1), `response_format=json` gives `{text}`. Models `whisper-large-v3` and `whisper-large-v3-turbo` (neither deprecated). Types: flac, mp3, mp4, mpeg, mpga, m4a, ogg, wav, webm. Size: 25 MB direct upload (free tier). Audio under 10 s is billed as 10 s.
  - Default `GROQ_STT_MODEL=whisper-large-v3`, chosen over turbo for better Tamil/Telugu accuracy (assumed).
- **LLM** `POST https://api.groq.com/openai/v1/chat/completions`. Docs: https://console.groq.com/docs/structured-outputs, https://console.groq.com/docs/deprecations
  - Verified: strict `json_schema` on `openai/gpt-oss-20b` and `openai/gpt-oss-120b`. `llama-3.3-70b-versatile` was shut down on 2026-08-16.
  - Default `GROQ_LLM_MODEL=openai/gpt-oss-20b` (strict schema).
- **Errors**: https://console.groq.com/docs/errors. 401 bad key, 413 too large, 429 rate limit, 498 flex capacity.

## OpenAI (optional third tier)
- **STT** `POST https://api.openai.com/v1/audio/transcriptions`. Doc: https://developers.openai.com/api/docs/guides/speech-to-text
  - Default `OPENAI_STT_MODEL=gpt-4o-mini-transcribe` (single `language` param). It shuts down 2027-02-26; `gpt-transcribe` is the replacement. It takes a `languages` array, so we send no language hint for it.
- **TTS** `POST https://api.openai.com/v1/audio/speech`. Doc: https://developers.openai.com/api/reference/resources/audio/subresources/speech/methods/create
  - `gpt-4o-mini-tts`, voice `coral`, `response_format=wav`, input up to 4096 chars. **All `/v1/audio/speech` models shut down on 2027-01-06.**
- **LLM** `gpt-6-luna` with structured outputs. The Chat Completions `json_schema` shape is assumed from the Responses API docs. Set `OPENAI_LLM_REASONING_EFFORT` if latency is too high.
- 429 with `insufficient_quota` / `credit_balance_exhausted` maps to `quota_exhausted`. Doc: https://developers.openai.com/api/docs/guides/error-codes

## Live verification

Sarvam Bulbul v4 Flash generated the four synthetic audio fixtures. Saaras v4 and Groq Whisper Large v3 both transcribed all four. See [verification](../../../docs/VERIFICATION.md) for the extraction scores and observed latency.

## Remaining voice checks
- Real latency against the 12 s STT / 8 s TTS / 8 s LLM budgets.
- Sarvam accepting `audio/webm;codecs=opus` from Chrome and `audio/mp4` from Safari as sent.
- Sarvam `reasoning_effort:null` being accepted, and its `json_object` quality.
- The exact quota-exhaustion message text for each provider.
