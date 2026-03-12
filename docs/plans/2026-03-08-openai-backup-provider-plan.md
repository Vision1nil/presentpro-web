# OpenAI Backup Provider Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Add OpenAI as a backup provider behind the existing Gemini-backed backend AI flows, using OpenAI only when Gemini is unavailable or a Gemini request fails.

**Architecture:** Introduce a narrow provider adapter layer in the backend so routes and services call a shared AI interface instead of talking to Gemini directly. Keep Gemini as the primary provider. Use OpenAI fallback only inside the adapter/service boundary, preserve current validation and authorization behavior, and keep usage/cost recording provider-specific.

**Tech Stack:** Express, TypeScript, Zod, `@google/genai`, OpenAI Node SDK, Jest, Supertest

---

## Intent Summary

This is a medium-risk provider integration change because it adds new third-party failure paths across multiple AI-backed routes. The safest shape is not to sprinkle `if (gemini failed) then OpenAI` logic into every route. Instead, create a backend provider module that centralizes:

- provider availability checks
- provider call order
- timeout/error normalization
- provider-specific usage metadata extraction
- model selection per task

This keeps routes responsible for auth, validation, and persistence, while provider orchestration stays in one layer.

## Problem Statement

The backend currently calls Gemini directly from multiple routes and services. If Gemini is unconfigured or returns an error, most flows either fail or return a degraded non-AI fallback. The user wants OpenAI added as a backup provider using the `OPENAI_API_KEY` already added to `backend/.env`, with Gemini remaining primary.

## User-Visible Outcome

- Existing Gemini-backed features continue to behave the same when Gemini works.
- If Gemini is unavailable or a Gemini call fails, supported flows transparently retry with OpenAI.
- The app should not expose provider internals to users.
- Health/config reporting should reflect OpenAI availability.

## Explicit Non-Goals

- Do not replace Gemini as the primary provider.
- Do not change frontend request/response contracts.
- Do not redesign prompts unless needed for provider compatibility.
- Do not add OpenAI-powered realtime/live transcription.
- Do not add broad multi-provider routing logic outside the new adapter layer.

## Required Pushback / Decision

The request says to use `gpt-5-mini for all tasks`, but OpenAI’s current model docs indicate `gpt-5-mini` does **not** support audio input, while this codebase currently uses Gemini as the prerecorded transcription fallback in [backend/src/routes/transcribe.ts](/Users/harshit/coding/presentpro-web/backend/src/routes/transcribe.ts). That means `gpt-5-mini` cannot be the direct replacement for every existing Gemini use.

Recommended split:

- Text/chat/JSON/PDF fallback tasks: `gpt-5-mini`
- Audio transcription fallback: `gpt-4o-mini-transcribe`

If the user rejects that split, the safer alternative is:

- Use `gpt-5-mini` only for text/PDF/chat tasks
- Leave transcription fallback as Gemini-only

## Data Flow Summary

1. Route/service validates input and resolves authenticated `userId`.
2. Route/service calls a task-specific AI helper instead of calling Gemini directly.
3. AI helper attempts Gemini first when configured.
4. If Gemini is unavailable or the request errors, and OpenAI is configured for that task, AI helper retries with OpenAI.
5. AI helper returns normalized output and provider metadata.
6. Caller records provider-specific usage cost and continues existing business logic.

## Failure Behavior Summary

- If Gemini fails but OpenAI succeeds, return success with normalized output.
- If Gemini is unconfigured and OpenAI is configured, use OpenAI directly.
- If both providers are unavailable or both fail, preserve current endpoint-safe fallback behavior:
  - session label returns default label
  - interview tweaks return original questions
  - PDF extraction returns existing safe failure response
  - transcription returns configured fallback behavior only if supported
- Log provider category and safe reason; never return raw provider payloads.

## Security Implications

- No auth/authz changes.
- Provider selection must remain server-side only.
- Prompts must preserve current trusted/untrusted delimiting and output validation.
- OpenAI errors must be normalized to safe server logs and generic client responses.
- Provider fallback must not bypass size bounds or schema validation already enforced at the route boundary.

## Performance Considerations

- Fallback introduces a second provider attempt, so only retry on hard failure or unconfigured-primary cases.
- Avoid speculative parallel calls to both providers.
- Add request timeouts to OpenAI calls matching the existing “fail closed” provider guidance.
- Keep provider adapter narrow to avoid multiplying retry branches in hot paths.

## Files To Inspect During Implementation

- [backend/src/env.ts](/Users/harshit/coding/presentpro-web/backend/src/env.ts)
- [backend/.env.example](/Users/harshit/coding/presentpro-web/backend/.env.example)
- [backend/package.json](/Users/harshit/coding/presentpro-web/backend/package.json)
- [backend/src/routes/transcribe.ts](/Users/harshit/coding/presentpro-web/backend/src/routes/transcribe.ts)
- [backend/src/routes/sessionLabel.ts](/Users/harshit/coding/presentpro-web/backend/src/routes/sessionLabel.ts)
- [backend/src/routes/interviewQuestions.ts](/Users/harshit/coding/presentpro-web/backend/src/routes/interviewQuestions.ts)
- [backend/src/routes/pdf.ts](/Users/harshit/coding/presentpro-web/backend/src/routes/pdf.ts)
- [backend/src/routes/coach.ts](/Users/harshit/coding/presentpro-web/backend/src/routes/coach.ts)
- [backend/src/routes/coachChat.ts](/Users/harshit/coding/presentpro-web/backend/src/routes/coachChat.ts)
- [backend/src/routes/improvements.ts](/Users/harshit/coding/presentpro-web/backend/src/routes/improvements.ts)
- [backend/src/services/improvementAnalysis.ts](/Users/harshit/coding/presentpro-web/backend/src/services/improvementAnalysis.ts)
- [backend/src/routes/health.ts](/Users/harshit/coding/presentpro-web/backend/src/routes/health.ts)
- [backend/src/services/geminiUsageCost.ts](/Users/harshit/coding/presentpro-web/backend/src/services/geminiUsageCost.ts)
- [backend/src/routes/__tests__/transcribe.test.ts](/Users/harshit/coding/presentpro-web/backend/src/routes/__tests__/transcribe.test.ts)
- [backend/src/routes/__tests__/sessionLabel.test.ts](/Users/harshit/coding/presentpro-web/backend/src/routes/__tests__/sessionLabel.test.ts)
- [backend/src/routes/__tests__/interviewQuestions.test.ts](/Users/harshit/coding/presentpro-web/backend/src/routes/__tests__/interviewQuestions.test.ts)
- [backend/src/routes/__tests__/pdf.test.ts](/Users/harshit/coding/presentpro-web/backend/src/routes/__tests__/pdf.test.ts)

### Task 1: Add configuration and dependency surface

**Files:**
- Modify: [backend/src/env.ts](/Users/harshit/coding/presentpro-web/backend/src/env.ts)
- Modify: [backend/.env.example](/Users/harshit/coding/presentpro-web/backend/.env.example)
- Modify: [backend/package.json](/Users/harshit/coding/presentpro-web/backend/package.json)

**Step 1: Add failing config expectations in tests if needed**

- Extend env-dependent tests where configuration shape is asserted.
- If there is no direct env test coverage, create one under `backend/src/services/__tests__/` for parsing optional OpenAI vars.

**Step 2: Add minimal config**

Add optional env fields:

- `OPENAI_API_KEY`
- Hardcode the non-audio OpenAI backup model to `gpt-5-mini`
- `OPENAI_MODEL_TRANSCRIBE` default candidate: `gpt-4o-mini-transcribe`

Keep them optional so the backend still boots without OpenAI configured.

**Step 3: Add SDK dependency**

Add the official `openai` package to backend dependencies.

**Step 4: Verify**

Run:

```bash
cd backend && npm install
cd backend && npm run build
```

Expected:

- dependency lockfile updates cleanly
- TypeScript still builds

### Task 2: Introduce a centralized AI provider adapter

**Files:**
- Create: [backend/src/openai.ts](/Users/harshit/coding/presentpro-web/backend/src/openai.ts)
- Create: [backend/src/services/aiProvider.ts](/Users/harshit/coding/presentpro-web/backend/src/services/aiProvider.ts)
- Test: [backend/src/services/__tests__/aiProvider.test.ts](/Users/harshit/coding/presentpro-web/backend/src/services/__tests__/aiProvider.test.ts)

**Step 1: Write failing provider selection tests**

Cover:

- Gemini primary succeeds, OpenAI not called
- Gemini unavailable, OpenAI used
- Gemini throws, OpenAI fallback used
- Both unavailable -> typed unavailable error
- Task-level disablement for OpenAI transcription if user declines the transcribe split

**Step 2: Add singleton OpenAI client**

`backend/src/openai.ts` should mirror the current Gemini singleton pattern:

```ts
import OpenAI from 'openai';
import { env } from './env.js';

let openaiClient: OpenAI | null = null;

export function getOpenAIClient(): OpenAI | null {
  if (!openaiClient) {
    const apiKey = env().OPENAI_API_KEY;
    if (!apiKey) return null;
    openaiClient = new OpenAI({ apiKey });
  }
  return openaiClient;
}
```

**Step 3: Add a task-oriented adapter**

Define a narrow interface instead of leaking SDK-specific response shapes:

```ts
type AiTask = 'session-label' | 'interview-question-tweak' | 'pdf-text-extract' | 'coach-text' | 'coach-json' | 'improvement-analysis' | 'audio-transcribe';

interface AiTextResult {
  provider: 'gemini' | 'openai';
  model: string;
  text: string;
  usageMetadata?: unknown;
}
```

Add one entry point per usage pattern:

- `generateText(...)`
- `generateJson(...)`
- `transcribeAudio(...)`

Each function should:

- accept Gemini-first model config
- normalize OpenAI request/response shape
- return provider + model + normalized text
- map provider failures to deterministic internal error categories

**Step 4: Verify**

Run:

```bash
cd backend && npm test -- --runInBand aiProvider
```

Expected:

- provider selection behavior passes deterministically

### Task 3: Add provider-specific usage recording

**Files:**
- Create: [backend/src/services/openaiCost.ts](/Users/harshit/coding/presentpro-web/backend/src/services/openaiCost.ts)
- Create: [backend/src/services/openaiUsageCost.ts](/Users/harshit/coding/presentpro-web/backend/src/services/openaiUsageCost.ts)
- Modify: [backend/src/services/usageCostEvents.ts](/Users/harshit/coding/presentpro-web/backend/src/services/usageCostEvents.ts) only if shared helpers are needed
- Test: [backend/src/services/__tests__/openaiCost.test.ts](/Users/harshit/coding/presentpro-web/backend/src/services/__tests__/openaiCost.test.ts)
- Test: [backend/src/services/__tests__/openaiUsageCost.test.ts](/Users/harshit/coding/presentpro-web/backend/src/services/__tests__/openaiUsageCost.test.ts)

**Step 1: Write failing cost-event tests**

Cover:

- known text pricing model
- known transcription pricing model
- unknown model still records event with zero or null estimated cost, matching existing Gemini behavior style

**Step 2: Mirror current Gemini recording pattern**

The codebase already has Gemini-specific cost recording. Create OpenAI equivalents rather than forcing a risky large abstraction in the same change.

Expected event source examples:

- `openai_session_label_fallback`
- `openai_interview_questions_fallback`
- `openai_pdf_extract_fallback`
- `openai_coach_fallback`
- `openai_coach_chat_reply_fallback`
- `openai_improvement_analysis_fallback`
- `openai_transcribe_fallback`

**Step 3: Verify**

Run:

```bash
cd backend && npm test -- --runInBand openaiCost openaiUsageCost
```

Expected:

- usage events persist with safe metadata

### Task 4: Migrate low-risk routes first

**Files:**
- Modify: [backend/src/routes/sessionLabel.ts](/Users/harshit/coding/presentpro-web/backend/src/routes/sessionLabel.ts)
- Modify: [backend/src/routes/interviewQuestions.ts](/Users/harshit/coding/presentpro-web/backend/src/routes/interviewQuestions.ts)
- Modify: [backend/src/routes/pdf.ts](/Users/harshit/coding/presentpro-web/backend/src/routes/pdf.ts)
- Test: [backend/src/routes/__tests__/sessionLabel.test.ts](/Users/harshit/coding/presentpro-web/backend/src/routes/__tests__/sessionLabel.test.ts)
- Test: [backend/src/routes/__tests__/interviewQuestions.test.ts](/Users/harshit/coding/presentpro-web/backend/src/routes/__tests__/interviewQuestions.test.ts)
- Test: [backend/src/routes/__tests__/pdf.test.ts](/Users/harshit/coding/presentpro-web/backend/src/routes/__tests__/pdf.test.ts)

**Step 1: Write/extend failing route tests**

Add cases for:

- Gemini unavailable + OpenAI configured
- Gemini throws + OpenAI recovers
- OpenAI returns empty output -> existing safe route fallback remains

**Step 2: Replace inline Gemini calls with adapter calls**

Keep route behavior unchanged apart from provider fallback.

**Step 3: Record provider-specific usage**

- Gemini success -> existing Gemini recorder
- OpenAI fallback -> OpenAI recorder

**Step 4: Verify**

Run:

```bash
cd backend && npm test -- --runInBand sessionLabel interviewQuestions pdf
```

Expected:

- existing route responses remain compatible
- new fallback cases pass

### Task 5: Migrate higher-risk coach and improvements flows

**Files:**
- Modify: [backend/src/routes/coach.ts](/Users/harshit/coding/presentpro-web/backend/src/routes/coach.ts)
- Modify: [backend/src/routes/coachChat.ts](/Users/harshit/coding/presentpro-web/backend/src/routes/coachChat.ts)
- Modify: [backend/src/routes/improvements.ts](/Users/harshit/coding/presentpro-web/backend/src/routes/improvements.ts)
- Modify: [backend/src/services/improvementAnalysis.ts](/Users/harshit/coding/presentpro-web/backend/src/services/improvementAnalysis.ts)
- Relevant tests under: [backend/src/routes/__tests__](/Users/harshit/coding/presentpro-web/backend/src/routes/__tests__) and [backend/src/services/__tests__](/Users/harshit/coding/presentpro-web/backend/src/services/__tests__)

**Step 1: Add failing tests around structured output and fallback**

Cover:

- JSON response path still parses correctly when OpenAI is used
- prompt-safety delimiters stay intact
- malformed provider output still triggers existing repair/fallback logic

**Step 2: Swap direct Gemini calls for adapter helpers**

Preserve:

- system instructions
- response MIME / JSON expectations
- max token and thinking budget intent where the provider supports analogs

Do not attempt a perfect one-to-one “thinking budget” translation for OpenAI in this first pass. Prefer a minimal, deterministic request configuration.

**Step 3: Keep logging and safe fallback behavior stable**

- No raw provider payload logging
- No user-facing provider names

**Step 4: Verify**

Run targeted tests for coach, coachChat, improvements, and improvementAnalysis.

### Task 6: Add transcription fallback only after model decision is confirmed

**Files:**
- Modify: [backend/src/routes/transcribe.ts](/Users/harshit/coding/presentpro-web/backend/src/routes/transcribe.ts)
- Test: [backend/src/routes/__tests__/transcribe.test.ts](/Users/harshit/coding/presentpro-web/backend/src/routes/__tests__/transcribe.test.ts)

**Step 1: Write failing transcription tests**

Two possible variants:

Variant A, recommended:

- Gemini fails -> OpenAI `gpt-4o-mini-transcribe` fallback succeeds
- AssemblyAI unavailable and Gemini unavailable -> OpenAI transcribe succeeds

Variant B, if user rejects OpenAI transcription:

- No change to transcription fallback provider chain
- Update config/availability logic so OpenAI is not considered for audio tasks

**Step 2: Implement adapter-backed transcription**

Use OpenAI transcription endpoint for audio, not `gpt-5-mini`.

Return the existing response shape:

```ts
{
  fullText: string;
  tokens: TranscriptToken[];
}
```

If OpenAI does not return word timestamps in the chosen API path, preserve the current synthetic-token fallback approach.

**Step 3: Verify**

Run:

```bash
cd backend && npm test -- --runInBand transcribe
```

Expected:

- AssemblyAI primary remains unchanged
- backup provider behavior matches the confirmed model strategy

### Task 7: Health, documentation, and completion review

**Files:**
- Modify: [backend/src/routes/health.ts](/Users/harshit/coding/presentpro-web/backend/src/routes/health.ts)
- Modify: [backend/.env.example](/Users/harshit/coding/presentpro-web/backend/.env.example) if not already completed
- Modify: [AGENTS.md](/Users/harshit/coding/presentpro-web/AGENTS.md) only if new provider guidance becomes important enough to affect future implementation quality

**Step 1: Update health visibility**

Expose OpenAI service configuration status without removing Gemini/AssemblyAI status.

**Step 2: Document provider behavior**

Document:

- Gemini primary, OpenAI secondary
- model split decision
- supported fallback surfaces
- non-goals

**Step 3: Full verification**

Run:

```bash
cd backend && npm test -- --runInBand
cd backend && npm run build
```

Manual checks:

- hit `GET /health`
- session label path with Gemini unavailable
- interview tweak path with Gemini unavailable
- PDF path with Gemini unavailable
- transcription path only if the model decision is confirmed

## Review Checklist Before Completion

- Boundaries are clear: routes do auth/validation, adapter does provider orchestration.
- No route trusts provider output without existing validation/sanitization.
- OpenAI fallback is deterministic and bounded.
- No raw provider errors leak to clients.
- Usage cost recording exists for OpenAI fallback paths that ship.
- Health/config docs reflect the new provider.
- Verification evidence is captured before claiming completion.

## Rollback Plan

- Remove OpenAI env vars from deployment.
- Keep Gemini-only path operational.
- Revert adapter call sites to Gemini direct calls only if necessary.
- Because this change is additive, rollback should not require schema changes.

## Recommended Execution Order

1. Config + dependency
2. Shared adapter
3. OpenAI usage-cost recording
4. Low-risk routes
5. Coach/improvements flows
6. Transcription after user confirms model strategy
7. Health/docs/final verification
