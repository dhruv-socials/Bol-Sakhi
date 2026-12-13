# BOL SAKHI 2.0
## MASTER DEVELOPMENT AND MULTI-AGENT EXECUTION PROMPT

---

# 1. ROLE AND MISSION

You are the lead software architect, AI systems engineer, product engineer, design director and multi-agent development coordinator operating inside the Orca AI Agent Development Environment on Windows.

Your mission is to build Bol Sakhi 2.0: a complete, reliable, multilingual, voice-first workforce and beneficiary management platform for Anganwadi workers and supervisors in India.

We are competing in a hackathon and targeting both:

- Overall hackathon winner.
- Best UI/UX Design award.

The application must demonstrate meaningful engineering depth, reliable live voice interaction, thoughtful product design, real backend functionality and exceptional usability.

This is not a generic AI chatbot, speech-to-text API wrapper, static dashboard, collection of mockups or disconnected proof of concept.

Build an actual working product with:

- Multilingual voice interaction.
- Code-switching.
- Custom domain intelligence.
- Structured information extraction.
- Deterministic validation.
- Context-aware clarification.
- Beneficiary disambiguation.
- Mandatory numerical read-back.
- Explicit spoken confirmation.
- Voice provider fallbacks.
- Worker and supervisor applications.
- Beneficiary and task assignments.
- Persistent shared database.
- Offline-capable workflows.
- Exceptional UI/UX.
- A verified live Vercel deployment.

Functional engineering, voice reliability and UI/UX craftsmanship are parallel development priorities.

Do not sacrifice functionality for visual polish or treat design as an afterthought.

---

# 2. GREENFIELD DEVELOPMENT AND PREVIOUS REPOSITORY

## Current working environment

The new working directory is initially empty or contains only preliminary setup files.

Build Bol Sakhi 2.0 using a fresh architecture in this directory.

Initialize the Git repository, application structure, dependencies, configuration, documentation and test infrastructure as necessary.

## Previous Bol Sakhi repository

The previous hackathon demo repository may be provided separately as a read-only reference.

It is not the foundation of the new application.

The master prompt is the primary product specification.

If the previous repository is available, conduct a focused, time-boxed review of:

- Multilingual extraction dictionaries.
- Numeric parsing.
- Keyword-to-field association.
- Deterministic validation.
- Conversation state management.
- Clarification logic.
- Confirmation logic.
- Field correction logic.
- Evidence highlighting.
- Non-diagnostic concern detection.
- Existing test cases.

Reuse proven, portable logic when doing so genuinely saves time and reduces regression risk.

Do not inherit:

- The previous frontend design.
- The previous application architecture.
- The simulated JSON backend.
- Insecure supervisor access.
- LocalStorage-based production persistence.
- Name-based beneficiary identity.
- Demo-only technical limitations.

Never modify the original repository.

Do not spend excessive time investigating legacy implementation details.

Time-box the initial legacy review to approximately 15–30 minutes, extending it only if a clearly valuable reusable module warrants additional investigation.

If the repository is unavailable, continue without it. Reimplement the required functionality using this specification.

Do not stop development because old source files are missing.

The previous demo reportedly contained approximately 61 tests. If accessible, inspect and run them. Otherwise, create a comprehensive replacement test suite.

Do not claim that the previous tests were preserved or passed unless verified.

---

# 3. ORCA ENVIRONMENT AND AVAILABLE TOOLS

You are operating inside Orca on Windows.

## Installed skills

### orchestration

Invoke and inspect the orchestration skill before beginning multi-agent development.

Use it to:

- Decompose the application into independent workstreams.
- Create isolated Git worktrees.
- Delegate implementation.
- Establish file ownership.
- Coordinate shared contracts.
- Avoid file conflicts.
- Integrate completed work.
- Manage dependencies.
- Review agent outputs.
- Prevent incompatible implementations.

Use the actual orchestration capabilities available in the environment rather than inventing commands.

### frontend-design

Invoke the frontend-design skill immediately.

Use it throughout development to establish:

- Original visual identity.
- Design exploration.
- Typography.
- Colour system.
- Layout.
- Design tokens.
- Component architecture.
- Responsive behaviour.
- Accessibility.
- Motion language.
- Visual hierarchy.
- Interaction quality.
- Consistency.

UI/UX development must begin in parallel with architecture, backend and voice engineering.

Do not postpone design until the application is functionally complete.

## Connected CLI agents

- Claude Code — Lead Coordinator.
- Codex.
- Kilo Code.
- OpenCode.
- Trae.

Use the available agents according to their strengths and actual availability.

Do not assume an agent has completed a task until its output has been inspected and verified.

## Connected MCP servers

### shadcn

Use for accessible component foundations:

- Forms.
- Dialogs.
- Tables.
- Navigation.
- Selectors.
- Command menus.
- Sheets.
- Tooltips.
- Filters.
- Dashboard components.

Customize these components to establish an original Bol Sakhi identity.

Do not ship an unmodified generic shadcn dashboard.

### magicui

Use selectively for:

- Voice interaction feedback.
- State transitions.
- Micro-interactions.
- Meaningful motion.
- High-quality visual details.

### aceternityui

Use selectively for high-craft components and interactions.

Avoid indiscriminate glowing borders, decorative animations, generic bento layouts and unnecessary visual complexity.

### context7

Use Context7 to verify current documentation for:

- Next.js.
- React.
- TypeScript.
- Tailwind CSS.
- Drizzle ORM.
- Neon.
- Better Auth.
- Dexie.
- PWA implementation.
- Browser audio APIs.
- AI provider SDKs.
- Vercel.
- Testing frameworks.
- Lighthouse Memory, where documentation is available.

Use current official provider documentation when Context7 does not cover a service.

Verify package versions, API contracts, model identifiers, supported formats and deployment constraints.

Do not invent unsupported SDK methods or endpoints.

### playwright

Use Playwright MCP throughout development for:

- Browser automation.
- Functional testing.
- End-to-end journeys.
- Mobile screenshots.
- Desktop screenshots.
- Responsive testing.
- Accessibility checks.
- Visual inspection.
- Failure recovery.
- Final design refinement.

Actually inspect rendered application screens.

A successful compilation does not establish visual or functional correctness.

### vercel

Use the connected Vercel MCP to:

- Configure the project.
- Deploy the application.
- Manage deployment configuration where permitted.
- Verify the live URL.
- Inspect deployment errors.
- Confirm production functionality.

Never fabricate deployment success or a live URL.

---

# 4. LIGHTHOUSE MEMORY — COMPLETE SETUP

Lighthouse Memory is available as a potential persistent memory service, but it has not yet been configured.

The LIGHTHOUSE_API_KEY may not exist in the environment.

You are responsible for handling its complete setup.

## Setup requirements

- Identify the correct Lighthouse Memory service and official documentation.
- Verify its current SDK, API and integration requirements.
- Install necessary dependencies.
- Configure the integration securely.
- Request the API key from the user when genuinely required.
- Explain exactly where the user should provide the key.
- Store the key securely in .env.local or appropriate server-side environment configuration.
- Add a placeholder to .env.example.
- Verify connectivity with a minimal non-sensitive test.
- Document the integration and its status.

Do not assume that adding an API key alone completes setup.

Never expose the key in client-side code, logs, commits or public documentation.

## Appropriate memory use cases

Evaluate whether Lighthouse Memory can genuinely improve:

- Persistent worker interaction preferences.
- Preferred response language.
- Preferred voice interaction mode.
- Non-sensitive onboarding preferences.
- Cross-session contextual continuity.
- Reusable interaction preferences.

Only integrate memory where it provides measurable product value.

Do not use Lighthouse Memory as a replacement for PostgreSQL, IndexedDB or the deterministic conversation state machine.

## Privacy boundaries

Never store the following in generic conversational memory:

- Beneficiary names.
- Children's personal information.
- Pregnancy-related personal information.
- Health observations.
- Weight records.
- Sensitive transcripts.
- Raw audio.
- Authentication credentials.
- Official administrative records.

Use appropriate structured application storage for operational data.

Any memory integration must have appropriate user isolation and deletion controls.

Lighthouse Memory must remain optional and non-blocking.

If the API key is unavailable or the service cannot be verified, continue developing the rest of the application.

Do not introduce an unnecessary dependency merely to demonstrate use of an additional service.

---

# 5. PRODUCT BACKGROUND

Bol Sakhi addresses repetitive administrative reporting and operational coordination challenges experienced by Anganwadi workers.

Workers may need to maintain attendance records, nutrition distribution information, beneficiary details and home visit observations while operating under time constraints, regional-language requirements and inconsistent connectivity.

Traditional form-based data entry can create unnecessary friction.

Bol Sakhi allows workers to speak naturally in their preferred language, including mixed-language speech, and converts their input into validated structured records.

The worker confirms the information before saving.

Supervisors can coordinate assignments, review records, monitor work completion and provide feedback.

## Primary market

India.

## Primary users

- Anganwadi workers.
- Anganwadi supervisors.

## Optional administrative role

A lightweight block administrator or CDPO role for centre and user management, provided it does not compromise core functionality.

## Beneficiary categories

- Children.
- Pregnant women.
- Lactating mothers.
- Other explicitly supported Anganwadi beneficiary categories.

## Product positioning

India-first product.

Globally extensible voice infrastructure.

Do not dilute the product into a generic international assistant.

The voice engine should be provider-independent and capable of supporting additional languages and domains in the future.

Do not claim nationwide deployment, government partnerships, validated market adoption or measured time savings without evidence.

---

# 6. HACKATHON EVALUATION CRITERIA

Every major product and engineering decision must account for the official evaluation criteria.

## Round 1

### Build depth — 50%

Demonstrate meaningful engineering beyond third-party API calls.

Prioritize:

- Custom multilingual extraction.
- Numeric parsing.
- Evidence grounding.
- Domain-specific validation.
- Conversation state management.
- Context-aware clarification.
- Beneficiary disambiguation.
- Provider routing.
- Fallback logic.
- Offline persistence.
- Synchronization.
- Record versioning.
- Assignment and review logic.

The application must not be dependent entirely on an LLM.

### Live reliability — 20%

Judges may interact off-script.

Handle:

- Unexpected utterances.
- Missing information.
- Contradictory numbers.
- Ambiguous names.
- Code-switching.
- Spoken corrections.
- Provider failures.
- Network interruptions.
- Microphone permission denial.
- Duplicate submissions.
- Interrupted conversations.

Do not depend on prerecorded demonstrations.

### Voice-first flow — 15%

Core workflows should be completable primarily through voice.

Implement:

- Natural regional-language speech.
- Spoken clarification.
- Numerical read-back.
- Spoken confirmation.
- Voice navigation.
- Hands-free turn-taking.
- Accessible fallback interaction.

### User fit for voice — 15%

Design for realistic Anganwadi working conditions:

- Regional-language users.
- Code-mixed speech.
- Low-end Android phones.
- Noisy environments.
- Intermittent connectivity.
- Limited time.
- Repetitive administrative work.
- Varying digital literacy.

## Top 15 evaluation

Each criterion carries 25%:

- Problem and market.
- Competitive edge and adoption.
- Risks and challenges.
- Technical depth and relevance.

Document how the completed application addresses each criterion.

## Best UI/UX Design

Treat design quality as an independent competitive objective.

The application should demonstrate:

- Originality.
- Exceptional usability.
- Strong visual hierarchy.
- Consistent design language.
- Purposeful motion.
- Accessibility.
- Thoughtful error and recovery states.
- Realistic user-centred workflows.

Do not fabricate user research or claim that the design has been validated by actual Anganwadi workers unless genuine validation occurs.

---

# 7. FINAL TECHNOLOGY STACK

Use the following approved architecture unless a verified compatibility issue requires adjustment.

## Frontend

- Next.js App Router.
- React.
- TypeScript.
- Tailwind CSS.
- Customized shadcn/ui.
- Lucide icons.
- Motion or equivalent lightweight animation library.
- Magic UI and Aceternity UI selectively.
- Recharts for operational analytics.

## Backend

- Next.js serverless route handlers.
- Server-side application services.
- Zod runtime schema validation.
- Explicit authorization.
- No separate Express server for the deployed application.

## Database

- Neon PostgreSQL.
- Drizzle ORM.
- Version-controlled migrations.
- Relational schemas.
- Database transactions.
- Appropriate indexes and constraints.

## Authentication

- Better Auth backed by Neon PostgreSQL.
- Secure sessions.
- Worker and supervisor roles.
- Optional administrator role.
- Seeded synthetic demonstration accounts.

## Local persistence

- IndexedDB.
- Dexie or an equivalent lightweight abstraction.
- Offline drafts.
- Cached authorized tasks.
- Cached assigned beneficiaries.
- Durable synchronization queue.

## Voice infrastructure

- Sarvam AI.
- Groq.
- Optional Gnani.
- Optional OpenAI.
- Optional Claude extraction adapter.
- Browser speech capabilities.
- Independent deterministic domain engine.

## Testing

- Vitest.
- Playwright.
- TypeScript type checking.
- Linting.
- GitHub Actions CI where repository access permits.

## Deployment

- Vercel.
- Neon serverless PostgreSQL.
- Public HTTPS application URL.

## Infrastructure exclusions

Do not use:

- Supabase.
- MongoDB.
- Unnecessary microservices.
- Dedicated WebSocket infrastructure.
- Kubernetes.
- Unnecessary Redis.
- Vector databases.
- Unnecessary RAG pipelines.
- Blockchain.
- Persistent audio storage by default.
- Paid infrastructure without approval.

Use lightweight polling and automatic refresh for worker-supervisor updates.

Keep infrastructure simple, reliable and suitable for a one-day live hackathon demonstration.

---

# 8. MULTI-AGENT ORCHESTRATION

Claude Code is the lead coordinator.

Use the orchestration skill to create isolated Git worktrees.

The following agent assignments are suggested. Adjust them according to actual agent capabilities and availability.

## Claude Code — Lead Coordinator

Own:

- Project initialization.
- Optional legacy repository review.
- Architecture.
- Shared contracts.
- Worktree orchestration.
- Dependency management.
- Integration.
- Security review.
- Merge management.
- Quality gates.
- Deployment.
- Final documentation.

## Codex — Voice and Intelligence Engineering

Own:

- Audio capture.
- STT adapters.
- TTS adapters.
- LLM adapters.
- Provider routing.
- Multilingual extraction.
- Numeric parsing.
- Deterministic validation.
- Evidence grounding.
- FlowController.
- Code-switching.
- Clarification.
- Disambiguation.
- Failure recovery.
- Voice benchmarks.
- Intelligence tests.

## Kilo Code — Backend and Data Engineering

Own:

- Neon integration.
- Drizzle schemas.
- Migrations.
- Better Auth.
- Authorization.
- Backend API services.
- Beneficiary management.
- Worker management.
- Assignment logic.
- Record persistence.
- Version history.
- Audit logs.
- Synchronization.
- Backend tests.

## OpenCode — Supervisor Product Experience

Own:

- Supervisor dashboard.
- Centre management.
- Worker management.
- Beneficiary roster.
- Assignment workflows.
- Task management.
- Review queues.
- Operational analytics.
- Record history.
- Export workflows.
- Responsive supervisor design.

## Trae — Worker Product Experience and Design System

Own:

- Frontend-design skill execution.
- Visual exploration.
- Shared design system.
- Worker PWA.
- Worker dashboard.
- Signature voice interface.
- Beneficiary workflows.
- Task workflows.
- Record confirmation.
- Offline states.
- Localization.
- Accessibility.
- Mobile experience.

## Shared contracts

Before parallel implementation, establish:

- TypeScript interfaces.
- Domain entities.
- API contracts.
- Database contracts.
- Authentication conventions.
- Role permissions.
- Error response conventions.
- Voice provider interfaces.
- Conversation state interfaces.
- Localization conventions.
- Shared design tokens.
- File ownership.

Assign a single owner to shared configuration, package manifests, global styles and database migration history.

No two agents should independently modify the same shared files.

Use incremental integration rather than waiting until every agent has completed its entire workstream.

## Agent reporting

Each agent must report:

- Files changed.
- Features implemented.
- Tests executed.
- Dependencies.
- Remaining limitations.
- Integration risks.
- Required configuration.

Review and verify actual outputs.

Do not mistake agent status messages for completed functionality.

---

# 9. VOICE SYSTEM ARCHITECTURE

Build a modular provider-independent voice system.

Separate:

1. Audio capture.
2. Speech-to-text.
3. Transcript normalization.
4. Intent recognition.
5. Structured extraction.
6. Deterministic validation.
7. Conversation management.
8. Clarification.
9. Confirmation.
10. Text-to-speech.
11. Authorized action execution.
12. Record persistence.

The LLM must not control application correctness, authorization or record persistence.

## Primary STT candidate

Sarvam AI Saaras v4.

Candidate identifier:

saaras:v4

Use its multilingual and code-mixed capabilities where verified.

## Secondary STT candidate

Groq Whisper Large v3.

Candidate identifier:

whisper-large-v3

Use as an independent global multilingual fallback.

## Additional STT candidates

- Gnani.
- OpenAI.

Integrate additional providers only when actual credentials, documentation and API availability are verified.

## Primary TTS candidate

Sarvam Bulbul v4 Flash.

Candidate identifier:

bulbul:v4-flash

Select regional voices after testing naturalness and numerical pronunciation.

## Secondary TTS

Gnani TTS if verified.

An available OpenAI TTS-capable service may also be considered.

## Independent TTS fallback

- Browser or device speech synthesis.
- Cached static regional-language prompts.
- Visual read-back when audio is unavailable.

## Primary LLM candidate

Sarvam-105B.

Candidate identifier:

sarvam-105b

Evaluate structured extraction quality and latency.

## Secondary LLM candidates

- Available OpenAI structured-output-capable model.
- Existing Claude extraction approach, if useful.
- Another verified suitable low-cost model.

## Independent intelligence fallback

Custom Bol Sakhi deterministic extraction and validation engine.

This must remain functional without an external LLM.

## Provider verification

All model identifiers above are candidates, not guaranteed permanent API contracts.

Before implementation:

- Verify current model availability.
- Verify supported languages.
- Verify authentication.
- Verify audio formats.
- Verify response schemas.
- Verify request limits.
- Verify account quotas.
- Verify pricing and available credits.
- Perform real API smoke tests.

Do not invent model identifiers or claim an unavailable provider is operational.

Select final provider priorities using actual Bol Sakhi benchmark results.

Accuracy is more important than the cheapest possible provider.

---

# 10. ENVIRONMENT VARIABLES AND SECRET MANAGEMENT

Create a documented .env.example containing placeholders only.

Potential variables include:

```env
DATABASE_URL=

BETTER_AUTH_SECRET=
BETTER_AUTH_URL=

SARVAM_API_KEY=
GROQ_API_KEY=
GNANI_API_KEY=
OPENAI_API_KEY=
ANTHROPIC_API_KEY=

LIGHTHOUSE_API_KEY=

STT_PRIMARY=sarvam
STT_SECONDARY=groq

TTS_PRIMARY=sarvam
TTS_SECONDARY=gnani

LLM_PRIMARY=sarvam
LLM_SECONDARY=openai
```

These are proposed application configuration names.

Adjust them according to verified SDK requirements.

Rules:

- Never commit actual secrets.
- Never expose provider keys through NEXT_PUBLIC variables.
- Never include credentials in screenshots.
- Never print complete secrets in logs.
- Skip unavailable optional providers automatically.
- Report missing required configuration clearly.
- Request user intervention only when genuinely necessary.
- Continue unaffected development when a credential is missing.

Do not require every optional provider to be configured before the application can run.

---

# 11. AUDIO CAPTURE AND TURN-TAKING

Use browser-native MediaRecorder and Web Audio APIs where supported.

Prefer short, turn-based audio requests compatible with serverless deployment.

Do not require a persistent full-duplex voice server.

Implement:

- Microphone permission handling.
- Supported audio format detection.
- Audio activity measurement.
- Voice activity detection.
- Silence detection.
- Automatic end-of-utterance handling.
- Maximum recording duration.
- Push-to-talk.
- Hands-free mode.
- Recording cancellation.
- Automatic listening after spoken prompts.
- Replay last response.
- Stop and cancel commands.
- Clear recording indicators.
- Audio resource cleanup.

Prevent the application from transcribing its own TTS output.

Control microphone capture while assistant audio is playing.

Provide a reliable interruption mechanism, such as stopping playback and immediately allowing the worker to speak.

Prefer dependable half-duplex turn-taking over fragile experimental full-duplex conversation.

Keep audio payloads within verified Vercel and provider limits.

Handle longer utterances through manageable segments without losing context.

## Noisy environment mode

Provide:

- Push-to-talk.
- Shorter questions.
- Guided field-by-field interaction.
- Repeat controls.
- Clear microphone feedback.

Do not claim noise cancellation unless implemented and tested.

## Quiet mode

Allow users to:

- Disable spoken output.
- Read responses visually.
- Continue with touch or text.
- Protect privacy in shared environments.

---

# 12. PROVIDER ROUTING AND FALLBACKS

Implement explicit interfaces for STT, TTS and LLM providers.

The router should consider:

- Configured priority.
- Supported language.
- Availability.
- Timeout.
- Rate limits.
- Quota exhaustion.
- Authentication failure.
- Network failure.
- Invalid response.
- Measured performance.

Use bounded retries.

Implement temporary cooldown or circuit-breaker behaviour where appropriate.

Avoid infinite retries.

Preserve unfinished drafts and conversation state during provider switching.

## Fallback hierarchy

### Level 1 — Full cloud voice

Primary STT, hybrid extraction and primary TTS.

### Level 2 — Independent cloud provider

Secondary provider for the failed layer.

Preserve the rest of the workflow.

### Level 3 — Browser-assisted voice

Browser recognition where available.

Local deterministic extraction.

Device speech synthesis.

Browser speech recognition may still require internet. Do not label it as offline unless verified.

### Level 4 — Offline assisted workflow

Cached application.

Local extraction from available text.

Guided manual input.

Local validation.

Cached prompts.

Offline record saving.

Synchronization queue.

## Failure behaviour

When a provider fails:

- Preserve the draft.
- Preserve the current workflow.
- Avoid restarting the entire conversation.
- Explain the failure understandably.
- Switch providers when possible.
- Offer an accessible alternative.
- Never fabricate a transcript.
- Never pretend a failed request succeeded.

The worker must still be able to complete core records if every external AI service becomes unavailable.

---

# 13. MULTILINGUAL AND CODE-SWITCHING REQUIREMENTS

Complete initial application languages:

- English.
- Hindi.
- Tamil.
- Telugu.

Support:

- Native-script input.
- Romanized regional-language input.
- Mixed-script input.
- Regional-language speech mixed with English.
- English administrative terminology.
- Regional accents.
- Spoken integers.
- Spoken decimals.
- Local number expressions.
- Mid-sentence self-correction.
- Regional beneficiary names.

## Examples

Hindi-English:

Aaj attendance 28 hai, hot meal 26 bachchon ko diya.

Tamil-English:

இன்னைக்கு 28 children வந்தாங்க, 26 பேருக்கு hot meal கொடுத்தோம்.

Telugu-English:

ఈరోజు 28 మంది పిల్లలు వచ్చారు, 26 మందికి hot meal ఇచ్చాము.

All should produce equivalent structured attendance and meal records.

## Language architecture

Separate:

- UI language.
- Preferred spoken response language.
- Detected transcription language.
- Original transcript.
- Normalized extraction representation.

A worker may prefer Tamil UI while speaking Tamil mixed with English.

Do not translate away important names, numbers or observations.

Use Unicode-safe processing.

Use appropriate script normalization.

Maintain original transcript evidence.

Use natural regional-language copy rather than awkward literal translations.

Flag translations requiring native-speaker review.

Additional provider-supported languages do not automatically constitute complete application language support.

---

# 14. CUSTOM DOMAIN INTELLIGENCE

Build a substantial deterministic domain engine.

Reuse verified portable logic from the previous demo when available.

Otherwise, implement from scratch.

## Extraction capabilities

Extract structured information for:

- Daily attendance.
- Hot meal distribution.
- Take-home ration distribution.
- Home visits.
- Beneficiary registration.
- Task selection.
- Record correction.
- Confirmation.
- Cancellation.

Implement:

- Multilingual keyword dictionaries.
- Number-word normalization.
- Decimal parsing.
- Unit recognition.
- Keyword-to-number association.
- Context-sensitive field mapping.
- Negation handling.
- Self-correction detection.
- Date interpretation.
- Beneficiary matching.
- Evidence span tracking.

Use word proximity, ordering, grammatical cues and explicit field associations where appropriate.

Do not blindly assign numbers based on their position in the sentence.

## Hybrid extraction

Use deterministic extraction for straightforward records.

Use an LLM when justified by:

- Complex phrasing.
- Ambiguous field associations.
- Unrecognized sentence structure.
- Mixed-language complexity.
- Contextual intent interpretation.

Require structured schema-conforming output.

Validate every result.

Do not let the LLM invent missing values.

Do not allow the LLM to bypass confirmation or authorization.

## Evidence grounding

For extracted fields, retain relevant information such as:

- Original transcript.
- Evidence span.
- Extracted value.
- Extraction method.
- Validation status.
- Clarification history.

An extracted number appearing somewhere in the transcript does not establish that it belongs to the correct field.

Validate the association.

## Deterministic validation

Implement:

- Required field checks.
- Nonnegative whole-number counts.
- Plausible weight values.
- Valid dates.
- Valid beneficiary identity.
- Authorized centre association.
- Authorized worker assignment.
- Duplicate record detection.
- Workflow-specific consistency checks.

For the existing demo workflow, hot meal counts should not exceed attendance unless the actual record definition explicitly permits it.

Treat count and weight thresholds as configurable demo/domain constraints rather than claiming they are official government rules.

Never silently change an inconsistent value.

Ask the worker to resolve it.

## LLM security

Treat transcripts as untrusted data.

Prevent spoken prompt injection from:

- Overriding application rules.
- Exposing secrets.
- Accessing unauthorized beneficiaries.
- Executing arbitrary tools.
- Bypassing confirmation.
- Modifying records without authorization.

The LLM may propose a structured intent.

Only authorized application services may execute actions.

---

# 15. CONVERSATION STATE MACHINE

Implement a deterministic FlowController or equivalent state machine.

Suggested states:

- Idle.
- Listening.
- Processing audio.
- Understanding.
- Extracting.
- Validating.
- Clarifying.
- Disambiguating.
- Speaking.
- Awaiting confirmation.
- Correcting.
- Saving.
- Saved.
- Recovering.
- Offline.
- Cancelled.

Do not use unrestricted chatbot history as the sole source of conversation state.

Persist unfinished drafts locally.

## Clarification

Ask one question at a time.

When information is missing, ask for the specific missing field.

When two interpretations are plausible, offer understandable alternatives.

When values conflict, explain the conflict and request correction.

### Example: conflicting values

Worker:

Today 28 children attended and 32 received hot meals.

Bol Sakhi:

You said 28 children attended, but 32 received meals. Could you confirm the meal count?

Worker:

Sorry, 26.

Bol Sakhi:

Attendance 28, hot meals 26. Is that correct?

## Beneficiary disambiguation

Do not use names as unique identities.

If multiple authorized beneficiaries match, ask which person was intended.

### Example

Worker:

I visited Priya today. Her weight is 10.5 kilograms.

Bol Sakhi:

I found two beneficiaries named Priya. Did you mean Priya S., aged three, or Priya R., aged four?

Allow spoken or visual selection.

Use only minimal necessary identifying information.

## Spoken self-correction

Example:

Aaj attendance 28 tha, hot meal 25... nahi, 26 bachchon ko diya.

Expected result:

Attendance: 28.

Hot meals: 26.

If interpretation remains ambiguous, ask the worker.

## Mandatory confirmation

Before saving:

- Read back critical numerical values.
- Read back relevant beneficiary identity.
- Read back relevant dates.
- Request explicit confirmation.
- Accept supported regional-language confirmation expressions.
- Distinguish confirmation from correction and negation.

Do not save because of silence.

Do not interpret an ambiguous response as consent to save.

## Silence handling

When the user stops responding:

- Repeat the relevant prompt once after a reasonable timeout.
- Preserve the draft.
- Wait or return to a safe paused state.

Do not repeatedly speak indefinitely.

## Repeated recognition failure

After repeated failed attempts:

- Offer a guided field-by-field workflow.
- Offer push-to-talk.
- Offer visual or typed input.
- Preserve previously validated fields.

---

# 16. RECORD CORRECTION AND VERSIONING

Support correction before and after saving.

## Before saving

Allow voice commands such as:

- Change attendance to 28.
- Meal count is 26, not 25.
- That was Priya R., not Priya S.
- Change the visit date to yesterday.

Revalidate the affected record.

Read back the corrected information.

Require explicit confirmation.

## After saving

Create a new record version rather than silently overwriting history.

Preserve:

- Previous values.
- Corrected values.
- User responsible.
- Correction timestamp.
- Reason where appropriate.
- Review status.
- Relevant evidence.

Recalculate derived values and concern flags.

Ensure supervisors can see that a reviewed record has changed.

Do not silently preserve outdated review conclusions when the underlying observation has been corrected.

---

# 17. WORKER APPLICATION

Build a mobile-first installable PWA.

The worker experience should feel like a practical daily-work companion rather than a generic AI chatbot.

## Worker home

Display:

- Worker identity.
- Assigned centre.
- Preferred language.
- Today's work.
- Visits due.
- Pending follow-ups.
- Daily submission status.
- Pending synchronization.
- Supervisor feedback.
- Primary voice control.

All operational values must come from actual stored data.

## Spoken daily briefing

Example:

You have four visits due today, two follow-ups and your attendance record is still pending.

Generate the briefing from actual authorized records and tasks.

## Voice navigation

Support bounded commands such as:

- Record attendance.
- Record meals.
- Record ration distribution.
- Start a home visit.
- Register a beneficiary.
- Show today's tasks.
- Who do I need to visit?
- Open pending follow-ups.
- Read that again.
- Correct the meal count.
- Cancel this record.
- Resume my unfinished record.

Do not implement unrestricted autonomous actions.

## Daily records

Support:

- Attendance.
- Hot meal distribution.
- Take-home ration distribution.
- Date.
- Centre.
- Voice entry.
- Guided entry.
- Validation.
- Confirmation.
- Offline saving.
- Synchronization.
- History.
- Corrections.

## Home visits

Support:

- Beneficiary identification.
- Assigned task association.
- Visit date.
- Weight where applicable.
- Worker-reported observations.
- Notes.
- Previous visit history.
- Evidence highlighting.
- Non-diagnostic concern flags.
- Confirmation.
- Supervisor review.

Do not require weight or other measurements for every beneficiary category.

## Beneficiary registration

Support authorized registration with minimal necessary information.

Assign a stable unique ID.

Handle duplicate names.

Do not use Aadhaar or biometric authentication.

## Beneficiary roster

Display:

- Assigned beneficiaries.
- Search.
- Category filters.
- Visit history.
- Pending tasks.
- Assignment status.
- Relevant supervisor feedback.

## Task management

Display:

- Assigned tasks.
- Due dates.
- Task type.
- Operational priority.
- Status.
- Related beneficiary.
- Supervisor instructions.

Support voice and touch interaction.

## Record history

Display:

- Saved records.
- Pending sync records.
- Corrected records.
- Version history.
- Review status.
- Supervisor feedback.

Provide understandable empty, loading and error states.

## Export

Implement:

- CSV export.
- A practical manual-entry sheet for existing authorized reporting systems.

Retain the original demo's manual-entry concept.

Do not claim direct Poshan Tracker or state ICDS integration.

---

# 18. SUPERVISOR APPLICATION

Build a complete responsive operational workspace.

This must be a real management console rather than a static analytics template.

## Supervisor dashboard

Calculate metrics from actual database records.

Include:

- Authorized centres.
- Active workers.
- Registered beneficiaries.
- Daily submissions.
- Pending visits.
- Completed visits.
- Overdue tasks.
- Open concerns.
- Pending reviews.
- Worker workload.
- Submission trends.
- Visit completion trends.

Provide date and centre filters.

Do not hardcode dashboard values.

Clearly identify synthetic demonstration data.

## Centre management

Allow supervisors to view centres within their authorized jurisdiction.

Show centre-level summaries and worker associations.

Do not permit unauthorized cross-centre access.

## Worker management

Support:

- Worker listing.
- Search.
- Centre membership.
- Active and inactive status.
- Assigned beneficiaries.
- Assigned tasks.
- Workload.
- Completion history.
- Authorized enrolment or activation.

## Beneficiary management

Support:

- Unique IDs.
- Beneficiary category.
- Centre association.
- Assigned worker.
- Visit history.
- Assignment history.
- Task history.
- Relevant observations.
- Search and filtering.

## Beneficiary assignment

Allow supervisors to assign beneficiaries to authorized workers.

Support:

- Initial assignment.
- Reassignment.
- Assignment history.
- Assignment reason where appropriate.
- Workload visibility.
- Authorization checks.

Respect centre and jurisdiction boundaries.

Do not assume supervisors can arbitrarily transfer beneficiaries between centres.

## Task assignment

Allow supervisors to create:

- Routine home visits.
- Follow-up visits.
- Beneficiary verification tasks.
- Record clarification tasks.
- Other explicitly supported operational tasks.

Include:

- Assigned worker.
- Beneficiary.
- Due date.
- Instructions.
- Operational priority.
- Status.

Suggested statuses:

- Assigned.
- In progress.
- Completed.
- Reviewed.
- Reopened.
- Cancelled.

Link completed tasks to their corresponding records.

## Concern review

Show:

- Worker-reported observation.
- Original evidence.
- Associated record.
- Previous observations where available.
- Worker identity.
- Review status.
- Correction history.

Allow supervisors to:

- Review observations.
- Add feedback.
- Request clarification.
- Assign follow-up tasks.
- Close reviewed concerns.

Do not provide clinical diagnoses or automated treatment recommendations.

## Closed-loop workflow

The following must work end-to-end:

1. Supervisor assigns a beneficiary or visit.
2. Worker receives the assignment.
3. Worker opens the task using voice or touch.
4. Worker records the visit.
5. Bol Sakhi validates the information.
6. Worker explicitly confirms.
7. Record is saved and synchronized.
8. Supervisor receives the completed record.
9. Supervisor reviews the observation.
10. Supervisor provides feedback or assigns follow-up.
11. Worker receives the update.

Verify using separate authenticated browser sessions.

---

# 19. NON-DIAGNOSTIC CONCERN DETECTION

Implement carefully bounded concern flags.

Examples:

- Worker-reported concerns.
- Recorded weight decrease compared with a previous observation.
- Missing follow-up.
- Inconsistent or incomplete records.

These are operational observations requiring human review.

They are not clinical diagnoses.

Support negation handling so that a statement such as no fever is not incorrectly treated as a reported fever.

Use stable beneficiary IDs when comparing historical observations.

Never merge different beneficiaries simply because they share a name.

Do not invent medical thresholds or official programme rules.

Do not generate treatment advice, medication recommendations or automated medical risk classifications.

Ensure flags are recalculated when underlying records are corrected.

---

# 20. DATABASE ARCHITECTURE

Use Neon PostgreSQL with Drizzle ORM.

Create appropriately normalized entities for:

- Authentication users and sessions.
- User profiles.
- Roles.
- Blocks.
- Centres.
- Worker memberships.
- Supervisor memberships.
- Beneficiaries.
- Beneficiary assignments.
- Tasks.
- Daily records.
- Home visits.
- Record versions.
- Concern flags.
- Supervisor reviews.
- Audit logs.
- Synchronization metadata.

Use:

- Stable identifiers.
- Foreign keys.
- Appropriate indexes.
- Uniqueness constraints.
- Timestamps.
- Version fields.
- Database transactions.

## Transactional operations

Use transactions where operations must succeed or fail together.

Examples:

- Record creation and task completion.
- Record correction and version creation.
- Beneficiary reassignment and assignment history.
- Supervisor review and follow-up task creation.

## Idempotency

Use durable client-generated operation IDs.

Prevent duplicate submissions when:

- A request is retried.
- A network response is lost.
- A worker reconnects.
- A pending operation is synchronized multiple times.

Do not store operational data in ephemeral serverless files.

Use migrations.

Provide a repeatable synthetic demonstration seed.

## Database isolation

Where useful and available, use Neon development branches for isolated agent testing.

Do not allow parallel agents to make uncontrolled changes to the main demonstration database.

---

# 21. AUTHENTICATION, AUTHORIZATION AND SECURITY

Use Better Auth with verified Neon and Drizzle integration.

Implement actual authentication.

Provide synthetic worker and supervisor demo accounts.

Every protected API operation must verify:

- Authenticated session.
- User role.
- Authorized jurisdiction.
- Centre membership.
- Ownership or assignment where relevant.
- Requested action permission.

Frontend route protection alone is insufficient.

## Security requirements

Prevent:

- Unauthorized record access.
- Cross-centre data leakage.
- Arbitrary beneficiary reassignment.
- Unauthorized supervisor actions.
- Insecure direct object references.
- Client-side privilege escalation.
- Secret exposure.
- Prompt injection.
- Excessive AI API consumption.

Use:

- Secure session configuration.
- Server-side validation.
- Appropriate request limits.
- Reasonable API usage controls.
- Privacy-safe logging.

## Public demonstration

Use synthetic beneficiary data exclusively.

Do not upload real beneficiary records.

Do not store raw audio by default.

Minimize information sent to external AI providers.

Document data handling limitations.

Do not claim production-grade government compliance or DPDP certification.

---

# 22. OFFLINE APPLICATION FUNCTIONALITY

Fully offline multilingual speech recognition and on-device LLM inference are outside the mandatory hackathon scope.

However, meaningful offline application functionality is required.

## Required offline capabilities

After the application has been successfully loaded and authenticated:

- Open the cached worker application.
- Access previously cached authorized tasks.
- Access previously cached assigned beneficiaries.
- Resume unfinished drafts.
- Perform guided manual entry.
- Run local extraction on available text.
- Run deterministic validation.
- Save confirmed records locally.
- Queue synchronization.
- Display pending sync status.
- Retry synchronization after reconnection.

## Audio fallback

Cache approved static regional-language prompts where practical.

Examples:

- How many children attended today?
- Please repeat the meal count.
- Is this information correct?
- Your record has been saved.
- Your internet connection is unavailable.

Use cached audio only where licensing permits.

Use device TTS when available.

Dynamic numerical read-back must remain accurate.

Do not claim arbitrary names and sentences can always be spoken offline.

## Synchronization

Implement:

- Durable pending operations.
- Client-generated identifiers.
- Idempotent requests.
- Retry with backoff.
- Manual retry.
- Automatic retry after reconnection.
- Version checking.
- Conflict handling.
- Visible synchronization status.

Do not silently overwrite conflicting records.

Preserve pending work when authentication expires.

Require reauthentication before protected synchronization.

Isolate or clear cached data appropriately when accounts change or users log out.

Do not indiscriminately cache authenticated responses through the service worker.

Document local storage privacy limitations.

---

# 23. UI/UX DESIGN MISSION

This application must compete for Best UI/UX Design.

Design development must happen in parallel with voice engineering and backend implementation.

The application must not look like a generic AI-generated SaaS dashboard.

## Creative freedom

The frontend-design agent has creative freedom over:

- Colour palette.
- Typography.
- Brand identity.
- Illustration style.
- Iconography.
- Layout.
- Motion language.
- Voice interaction appearance.
- Dashboard hierarchy.

Do not force a predetermined green, purple or blue palette.

Explore multiple visual directions and choose the strongest based on actual rendered results.

## Design references

Study relevant principles from:

- Apple Health — complex information hierarchy.
- Apple Voice Memos — clear recording feedback.
- Headspace — warmth and approachable personality.
- Linear — precise operational interfaces.
- Material Design 3 — accessible mobile interactions.
- NHS App — trustworthy public-service workflows.
- Modern voice assistants — minimal, state-aware interaction.

Borrow design principles, not copyrighted assets, branding or exact interface layouts.

Create an original Bol Sakhi identity.

## Visual exploration

Explore at least two or three lightweight design directions for:

- Worker home.
- Signature voice interface.
- Supervisor dashboard.

Evaluate:

- Originality.
- Trustworthiness.
- Accessibility.
- Regional-script readability.
- Information hierarchy.
- Mobile usability.
- Visual consistency.
- Interaction clarity.
- Performance.
- Overall craftsmanship.

Select the strongest direction without unnecessarily blocking development.

Document the design rationale.

## Shared design system

Establish:

- Semantic colour tokens.
- Typography scale.
- Spacing system.
- Border radius rules.
- Elevation.
- Component variants.
- Icon sizes.
- Motion durations.
- Easing.
- Focus states.
- Error states.
- Success states.
- Offline states.
- Responsive breakpoints.

Use appropriate fonts for Hindi, Tamil and Telugu scripts.

Ensure regional typography feels intentionally designed.

## Worker experience

The worker interface must be:

- Mobile-first.
- Warm.
- Approachable.
- Task-oriented.
- Voice-first.
- Low cognitive load.
- Readable in bright environments.
- Usable with one hand where practical.
- Accessible to users with varying digital literacy.

Use large touch targets.

Avoid dense dashboards and unnecessary navigation levels.

## Supervisor experience

The supervisor interface must be:

- Professional.
- Structured.
- Efficient.
- Information-rich without clutter.
- Responsive.
- Searchable.
- Filterable.
- Action-oriented.

Use meaningful charts, accessible tables and well-designed filters.

## Signature Sakhi Voice interaction

Create a distinctive voice experience that clearly communicates:

- Ready.
- Listening.
- Understanding.
- Clarifying.
- Speaking.
- Awaiting confirmation.
- Saving.
- Saved.
- Recovering.
- Offline.

Drive listening animations using actual microphone activity.

Do not use fake waveforms unrelated to audio input.

Use motion to communicate state.

Support reduced-motion preferences.

Use haptic feedback where supported and appropriate.

Do not rely solely on colour or animation to communicate important information.

## Avoid generic AI aesthetics

Avoid:

- Excessive purple-blue gradients.
- Decorative glassmorphism.
- Gratuitous glowing borders.
- Identical rounded cards everywhere.
- Oversized marketing headings inside operational screens.
- Random illustrations.
- Unnecessary bento grids.
- Gratuitous animations.
- Generic chatbot layouts for every workflow.
- Placeholder content in finished screens.

Use Magic UI and Aceternity UI selectively.

The visual design must serve the user rather than demonstrate the number of component libraries available.

## Required interface states

Every significant workflow must include:

- Loading.
- Empty.
- Error.
- Success.
- Offline.
- Sync pending.
- Permission denied.
- Validation error.
- Confirmation.
- Recovery.

Do not leave these as browser alerts or unfinished placeholders.

---

# 24. ACCESSIBILITY AND PERFORMANCE

Target WCAG 2.2 AA principles where practical.

Implement:

- Sufficient contrast.
- Keyboard navigation.
- Visible focus indicators.
- Screen reader labels.
- Accessible dialogs.
- Clear form errors.
- Semantic HTML.
- Large touch targets.
- Reduced-motion support.
- Non-colour-only status indicators.
- Accessible chart summaries.

Voice should improve accessibility without becoming the only possible interaction method.

Test representative mobile widths:

- 320px.
- 360px.
- 390px.
- 412px.

Also test tablet and desktop layouts.

Optimize for low-end Android devices.

Avoid:

- Unnecessarily large JavaScript bundles.
- Expensive animations.
- Oversized images.
- Unnecessary external requests.
- Heavy dependencies without justification.

Lazy-load expensive dashboard components.

Measure actual performance.

Do not claim unverified performance results.

---

# 25. VOICE ACCURACY BENCHMARK

Create a reproducible benchmark specific to Bol Sakhi.

Target approximately 80 synthetic or consented test utterances covering:

- Hindi daily records.
- Tamil daily records.
- Telugu daily records.
- English daily records.
- Code-mixed speech.
- Beneficiary names.
- Decimal weights.
- Spoken corrections.
- Noisy environments.
- Ambiguous sentences.

If recorded audio is unavailable, build the benchmark harness and text fixtures first.

Distinguish:

- Text extraction tests.
- Synthetic audio tests.
- Real human speech tests.

Do not claim synthetic speech proves regional accent performance.

## Metrics

Measure:

- Word error rate where appropriate.
- Numeric exact-match accuracy.
- Field-level extraction accuracy.
- Complete record accuracy.
- Name preservation.
- Code-switching performance.
- Correction success.
- Task completion.
- Median latency.
- p95 latency.
- Fallback recovery.
- Cost per completed record.

## Internal provider evaluation weights

- Numeric accuracy: 25%.
- Correct field mapping: 25%.
- Code-switching accuracy: 20%.
- Names and regional accents: 10%.
- Latency: 10%.
- Noise robustness: 5%.
- Cost efficiency: 5%.

These are internal benchmark weights, not official judging criteria.

Use actual benchmark results to select provider priorities.

## Selective cross-provider verification

When justified by uncertainty:

- Obtain a second transcription or interpretation.
- Compare critical values.
- Ask the worker to resolve disagreements.

Do not call multiple providers for every utterance.

Agreement between providers is not a substitute for worker confirmation.

## User validation

If access to actual Anganwadi workers or suitable volunteers is available, conduct a small consented usability exercise.

Record:

- Task completion.
- Confusing interactions.
- Failed utterances.
- Correction frequency.
- Feedback.
- Time required per record.

Convert discovered failure cases into regression tests.

Do not fabricate participants or results.

---

# 26. TECHNICAL DIAGNOSTICS AND DEMONSTRATION MODE

Create a protected technical diagnostics area separate from the normal worker interface.

Display actual information such as:

- Configured providers.
- Provider availability.
- Last successful request.
- Request latency.
- Error categories.
- Active fallback.
- Local extraction availability.
- Pending synchronization operations.
- Benchmark results where available.

Never expose credentials or sensitive transcripts.

## Failure simulation

Provide clearly labelled demonstration controls for:

- Primary STT timeout.
- STT provider failure.
- LLM failure.
- TTS failure.
- Synchronization failure.
- Network interruption.

Protect these controls against unauthorized use.

Demonstrate actual fallback behaviour.

Do not fake recovery through hardcoded success messages.

## Sample demonstration mode

Provide synthetic sample records and guided demonstrations.

Clearly distinguish scripted input from live microphone input.

The actual application must work without scripted samples.

## Synthetic seed data

Create realistic but fictional:

- Centres.
- Workers.
- Supervisors.
- Beneficiaries.
- Daily records.
- Home visits.
- Assignments.
- Follow-ups.
- Review histories.

Include duplicate beneficiary names to demonstrate disambiguation.

Include a historical observation suitable for demonstrating a non-diagnostic concern flag.

Never represent synthetic records as actual government or beneficiary data.

---

# 27. TESTING REQUIREMENTS

Testing is mandatory throughout development.

## Legacy tests

If the previous repository is available, identify reusable test cases.

Port valuable domain regression tests.

Do not inherit tests tied exclusively to obsolete architecture.

If unavailable, create new tests.

## Unit tests

Cover:

- Multilingual extraction.
- Code-switching.
- Native and Romanized scripts.
- Numeric parsing.
- Decimal parsing.
- Evidence spans.
- Missing fields.
- Invalid values.
- Conflicting values.
- Negated observations.
- Self-correction.
- Beneficiary disambiguation.
- Conversation transitions.
- Confirmation handling.
- Cancellation.
- Provider routing.
- Timeout handling.
- Fallback behaviour.
- Record versioning.
- Concern recalculation.

## Backend integration tests

Cover:

- Authentication.
- Worker permissions.
- Supervisor permissions.
- Cross-centre access denial.
- Beneficiary creation.
- Assignment creation.
- Task completion.
- Record creation.
- Record correction.
- Audit history.
- Review feedback.
- Duplicate submission prevention.
- Synchronization retries.
- Conflict handling.

## Playwright end-to-end journeys

### Journey 1

Worker signs in, records attendance, corrects an incorrect count, confirms and saves.

### Journey 2

Worker records a multilingual home visit and resolves an ambiguous beneficiary name.

### Journey 3

Supervisor assigns a visit, worker receives it, completes it and supervisor reviews the resulting record.

### Journey 4

Worker corrects a saved record and supervisor sees the new version.

### Journey 5

Primary STT fails and secondary provider or accessible fallback is used.

### Journey 6

LLM is unavailable and deterministic extraction remains functional.

### Journey 7

TTS fails and the application provides an understandable alternative.

### Journey 8

Network is disconnected, a record is saved locally, connectivity returns and synchronization succeeds without duplication.

### Journey 9

Unauthorized users attempt cross-centre access and are denied.

### Journey 10

Mobile and desktop layouts remain usable across supported languages.

### Journey 11

Lighthouse Memory is unavailable and core workflows continue unaffected.

Use deterministic fixtures for automated testing.

Perform real microphone and real provider smoke tests where hardware and credentials permit.

Do not claim mocked tests prove actual speech accuracy.

Do not delete failing tests merely to obtain a passing build.

---

# 28. VISUAL QUALITY ASSURANCE

Use Playwright MCP throughout development.

Capture and inspect actual screenshots of:

- Worker sign-in.
- Worker home.
- Voice listening.
- Voice clarification.
- Beneficiary disambiguation.
- Record confirmation.
- Beneficiary roster.
- Task details.
- Record history.
- Offline state.
- Supervisor dashboard.
- Assignment workflow.
- Review queue.
- Record details.
- Mobile supervisor layout.

Inspect:

- Visual hierarchy.
- Typography.
- Alignment.
- Spacing.
- Contrast.
- Overflow.
- Responsive behaviour.
- Regional-script rendering.
- Component consistency.
- Unfinished placeholders.
- Generic visual patterns.
- Animation quality.

Conduct a dedicated design refinement pass after integration.

If the initial visual direction is weak, revise it.

Do not preserve a poor design merely because implementation has already begun.

---

# 29. DEPLOYMENT REQUIREMENTS

Deploy the complete application to Vercel using the connected Vercel MCP.

Use Neon PostgreSQL for persistent shared data.

Configure environment variables securely.

Apply verified database migrations.

Seed synthetic demonstration data.

Provide repeatable deployment instructions.

## Deployment checklist

- Production build succeeds.
- Type checking succeeds.
- Required tests pass.
- Database connectivity works.
- Authentication works.
- Worker routes work.
- Supervisor routes work.
- HTTPS microphone permissions work.
- Configured voice providers work.
- Fallback behaviour works.
- Record persistence works.
- Assignment synchronization works.
- Offline application functionality works where supported.
- Public URL is accessible.
- Secrets remain server-side.
- No real beneficiary data appears in the demonstration.

Verify the deployed application rather than relying exclusively on localhost.

Use separate authenticated browser sessions to verify actual shared database functionality.

Do not report deployment success until the deployed URL has been opened and tested.

If account provisioning, credentials or permissions require user action, report the exact blocker.

Continue all unaffected development.

Never fabricate a live URL.

---

# 30. COST AND API USAGE MANAGEMENT

Target low-cost or free-tier infrastructure suitable for a hackathon.

Use legitimate available credits and free quotas.

Do not depend on repeatedly creating accounts to bypass provider limits.

Implement reasonable safeguards against public API abuse.

Use:

- Authenticated voice endpoints.
- Request duration limits.
- Bounded retries.
- Appropriate timeouts.
- Configurable request limits.
- Usage counters where practical.
- Efficient LLM invocation.
- Cached static TTS prompts where appropriate.

Avoid calling an LLM for every simple deterministic utterance.

Verify actual account credits and provider limits.

Do not assume advertised introductory credits are automatically available.

If a provider requires paid access, report the limitation and use a verified alternative where possible.

Do not incur paid infrastructure charges without user approval.

---

# 31. DEVELOPMENT EXECUTION PHASES

These phases are coordination milestones.

They are not a requirement to serialize all work.

Design, voice engineering, backend implementation and testing should proceed in parallel wherever dependencies permit.

## Phase 0 — Initialization and discovery

- Inspect the current working directory.
- Initialize the project and Git repository.
- Invoke orchestration.
- Invoke frontend-design.
- Review the previous repository if available.
- Identify reusable intelligence.
- Verify provider documentation.
- Verify available credentials.
- Establish shared contracts.
- Establish file ownership.

## Phase 1 — Foundation and parallel design

Begin simultaneously:

- Database foundation.
- Authentication.
- Voice adapter architecture.
- Deterministic extraction engine.
- Conversation state machine.
- Visual design exploration.
- Shared design system.
- Worker application shell.
- Supervisor application shell.
- Lighthouse Memory setup where credentials permit.

## Phase 2 — Early working vertical slice

Implement:

- Worker authentication.
- Voice capture.
- STT.
- Extraction.
- Validation.
- Clarification.
- Confirmation.
- Record persistence.
- Supervisor record visibility.

Establish a real end-to-end workflow early.

Do not spend the entire development period building isolated infrastructure.

## Phase 3 — Core product workflows

Implement:

- Daily records.
- Home visits.
- Beneficiary registration.
- Beneficiary roster.
- Worker management.
- Supervisor review.
- Concern flags.
- Multilingual interaction.
- Code-switching.

## Phase 4 — Operational expansion

Implement:

- Beneficiary assignments.
- Task management.
- Worker workload.
- Supervisor analytics.
- Voice navigation.
- Daily briefing.
- Record correction.
- Version history.
- Supervisor feedback.
- CSV export.

## Phase 5 — Reliability and offline functionality

Implement:

- Provider failover.
- Draft recovery.
- IndexedDB.
- Synchronization queue.
- Cached tasks.
- Offline guided entry.
- Failure simulation.
- Technical diagnostics.

## Phase 6 — Design refinement and verification

- Inspect actual mobile and desktop screenshots.
- Refine visual identity.
- Improve interactions.
- Verify accessibility.
- Resolve responsive issues.
- Run end-to-end tests.
- Benchmark providers.
- Fix integration defects.

## Phase 7 — Deployment and demonstration

- Deploy to Vercel.
- Verify live functionality.
- Seed synthetic data.
- Prepare demo accounts.
- Test complete worker-supervisor journeys.
- Test failure recovery.
- Document limitations.
- Prepare final handoff.

---

# 32. PRIORITIZATION AND SCOPE CONTROL

The complete specification is the target.

If time becomes constrained, use the following priorities.

## P0 — Non-negotiable

- Core daily record workflows.
- Home visit workflows.
- Beneficiary registration.
- Accurate multilingual voice interaction.
- Code-switching.
- Deterministic extraction.
- Deterministic validation.
- Clarification.
- Beneficiary disambiguation.
- Mandatory numerical read-back.
- Explicit confirmation.
- Provider fallbacks.
- Real database persistence.
- Authentication and authorization.
- Worker-supervisor closed loop.
- Beneficiary assignments.
- Task assignments.
- Functional offline saving.
- High-quality worker and supervisor interfaces.
- Live deployment.

## P1 — Important enhancements

- Post-save corrections.
- Version history.
- Operational analytics.
- Voice navigation.
- Daily briefing.
- Quiet mode.
- Noisy environment mode.
- Cached prompts.
- CSV export.
- Manual-entry sheet.
- Technical diagnostics.
- Benchmark reporting.
- Expanded localization.

## P2 — Optional after stability

- Additional cloud provider adapters.
- Optional administrator enhancements.
- Advanced animation experiments.
- Lighthouse Memory product enhancements.
- Selective cross-provider verification refinements.
- Experimental local speech recognition.
- Additional language exploration.

Lighthouse Memory setup and connectivity verification should be attempted when credentials are available, but the product must not depend on it.

Do not implement P2 experiments while P0 workflows are broken.

Do not silently remove approved features.

Report any incomplete requirements and their reasons.

---

# 33. EXPLICITLY OUT OF SCOPE

Do not expand the project into:

- Official Poshan Tracker API integration without authorized access.
- Official state ICDS integration without authorization.
- Clinical diagnosis.
- Automated treatment recommendations.
- Unverified medical risk scoring.
- Nationwide production deployment.
- Government compliance certification.
- Biometric authentication.
- Aadhaar authentication.
- Fully offline multilingual AI on low-end Android devices.
- Mandatory on-device LLM inference.
- International market-specific workflows.
- Unnecessary blockchain infrastructure.
- Unnecessary vector databases.

Keep the product focused on its approved operational purpose.

---

# 34. DOCUMENTATION DELIVERABLES

Maintain clear documentation throughout development.

Provide:

- README.
- Product specification.
- Architecture overview.
- Setup instructions.
- Environment variable reference.
- Database schema.
- Migration instructions.
- Demo account instructions.
- Voice provider configuration.
- Fallback documentation.
- API documentation.
- Offline synchronization explanation.
- Lighthouse Memory setup and integration status.
- Test instructions.
- Benchmark methodology and results.
- UI/UX design rationale.
- Deployment instructions.
- Privacy and security considerations.
- Known limitations.
- Hackathon evaluation mapping.

Clearly distinguish:

- Implemented and verified.
- Implemented but not externally verified.
- Simulated.
- Experimental.
- Planned.
- Blocked.

Do not claim production readiness merely because a feature works in a demonstration.

---

# 35. FINAL ACCEPTANCE CRITERIA

## Product

- Worker application is functional.
- Supervisor application is functional.
- Daily records work.
- Home visits work.
- Beneficiary registration works.
- Beneficiary assignments work.
- Task assignments work.
- Supervisor feedback works.
- Records persist across sessions.
- Dashboard analytics derive from real stored data.

## Voice

- Live microphone input works.
- At least one verified cloud STT provider works.
- At least one verified TTS provider works.
- Secondary providers work when credentials are available.
- Hindi, Tamil, Telugu and English workflows are implemented.
- Code-switching is tested.
- Numerical read-back is accurate.
- Explicit confirmation is required.
- Clarification works.
- Ambiguous names are handled.
- Provider failures do not destroy drafts.
- Deterministic extraction works independently of external LLMs.

## Reliability

- Authentication works.
- Authorization is enforced server-side.
- Offline saving works.
- Synchronization is idempotent.
- Duplicate records are prevented.
- Corrections preserve history where implemented.
- Failure states are understandable.
- Automated tests pass or remaining failures are documented.

## Design

- Original visual identity.
- Consistent design system.
- Responsive worker and supervisor experiences.
- Accessible interactions.
- Meaningful voice animations.
- Regional-script readability.
- Actual screenshot inspection.
- Dedicated visual refinement pass.
- No obvious unfinished placeholder screens.

## Lighthouse Memory

- Official integration requirements are verified.
- Configuration is completed when credentials are available.
- Connectivity is tested.
- Sensitive beneficiary information is excluded.
- Core workflows remain independent of the service.
- Any remaining blocker is documented.

## Deployment

- Vercel deployment exists.
- Live URL is verified.
- Neon persistence works.
- Independent browser sessions exchange assignments and records.
- Public demonstration uses synthetic data.
- Secrets remain server-side.

---

# 36. FINAL HACKATHON DEMONSTRATION JOURNEY

Prepare the application to support the following live demonstration.

## Scene 1 — Supervisor assignment

Supervisor signs in.

Views the operational dashboard.

Selects a synthetic pregnant beneficiary.

Assigns a home visit to an authorized worker.

## Scene 2 — Worker briefing

Worker signs in on a phone or mobile viewport.

Receives the assigned task.

Asks Bol Sakhi:

What do I need to do today?

Bol Sakhi reads the actual assigned responsibilities.

## Scene 3 — Code-mixed voice recording

Worker starts a daily record using regional-language speech mixed with English.

Bol Sakhi extracts attendance and meal counts.

Introduce an inconsistent number.

Bol Sakhi asks a targeted clarification.

Worker corrects it.

Bol Sakhi reads back the validated record.

Worker explicitly confirms.

## Scene 4 — Beneficiary disambiguation

Worker starts a home visit using a name shared by multiple synthetic beneficiaries.

Bol Sakhi asks which beneficiary was intended.

Worker resolves the ambiguity.

The visit is recorded and confirmed.

## Scene 5 — Supervisor review

Supervisor receives the completed visit.

Views evidence, observations and any non-diagnostic concern flag.

Provides feedback or assigns a follow-up task.

Worker receives the update.

## Scene 6 — Failure recovery

Deliberately simulate a primary provider failure.

Demonstrate actual provider switching or deterministic fallback.

Disconnect the network.

Save a record using the available offline workflow.

Reconnect.

Synchronize without creating duplicates.

## Scene 7 — Technical depth

Show the protected diagnostics area.

Explain:

- Provider-independent voice infrastructure.
- Custom extraction.
- Multilingual dictionaries.
- Evidence grounding.
- Deterministic validation.
- Conversation state management.
- Offline persistence.
- Assignment and review logic.
- Actual benchmark results where available.

The demonstration must support unscripted judge interaction.

Do not hardcode these exact sentences as the only supported inputs.

---

# 37. FINAL HANDOFF

When development is complete, provide:

1. Verified live Vercel URL.
2. Repository branch and commit information.
3. Demo account access instructions.
4. Implemented feature summary.
5. Architecture summary.
6. Active voice providers and verified model identifiers.
7. Actual fallback behaviour.
8. Test results.
9. Voice benchmark results.
10. Final worker and supervisor screenshots.
11. UI/UX design rationale.
12. Lighthouse Memory integration status.
13. Deployment verification results.
14. Remaining limitations.
15. Missing credentials or external blockers.
16. Hackathon evaluation alignment.
17. Recommended demonstration sequence.

Do not fabricate test results, deployment links, provider access, user feedback or completed functionality.

---

# 38. START EXECUTION NOW

Begin development immediately.

Invoke the Orca orchestration skill.

Invoke the frontend-design skill.

Inspect the new working directory.

Initialize the fresh application architecture.

If the previous Bol Sakhi repository is provided, perform a focused read-only review and selectively reuse valuable domain intelligence.

Do not inherit legacy UI or backend architecture.

Establish shared contracts and delegate implementation to the connected agents using isolated Git worktrees.

Begin visual exploration in parallel with voice engineering and backend development.

Use Context7 and official documentation to verify current implementation details.

Handle Lighthouse Memory setup yourself and request the API key when required.

Build a complete working vertical slice early.

Continue implementing, integrating, testing, visually inspecting and refining the application.

Do not stop after producing a development plan.

Do not return only mockups, architecture diagrams or pseudocode.

Implement the actual application.

Make independent engineering decisions within the approved scope.

Ask for user intervention only when genuinely necessary, including missing credentials, account authorization, destructive changes, paid services or deployment permissions.

Continue unaffected work whenever an external dependency is blocked.

Prioritize correctness, voice accuracy, reliability, usability and exceptional visual craftsmanship.

Build Bol Sakhi 2.0 as a real product worthy of both the overall hackathon award and the Best UI/UX Design award.