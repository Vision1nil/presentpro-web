# AI Generated Scenarios Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Build an AI-generated scenario flow that lets users generate interview question sets or DECA roleplays from existing example libraries, then launch directly into practice through the current prep/session experience.

**Architecture:** Keep this inside the existing drills architecture instead of creating a new practice engine. Add a structured generation wizard on the frontend, a single protected backend generation endpoint that returns validated JSON, and reuse the current draft storage plus interview question overlay/session runner. Do not add database persistence in v1. Generated scenarios stay ephemeral in local draft state.

**Tech Stack:** Next.js 15 App Router, React 19, TypeScript, CSS Modules/Tailwind, Express, Zod, existing Gemini provider adapter (`generateText`), existing draft/session flow, existing DECA/interview prompt packs.

---

## 1. Intent Summary

Users should be able to generate:

- Interview question sets based on one of the 4 interview clusters
- DECA roleplays based on a selected cluster and specific event code

The generator must:

- Start by asking what the user wants more practice for
- Let the user pick existing interview scenarios or DECA roleplays as examples
- Let interview users choose `prep-time` or `real-time` plus `3`, `5`, or `7` questions
- Let DECA users optionally enter specific PIs, labeled as work in progress
- Use existing cluster prompt packs for generation context
- Return structured output, not free-form text blobs
- Feed generated interview questions into the actual interview overlay/session flow
- Keep DECA output in a roleplay-like structure without copying official DECA packet pages verbatim

## 2. Risk Class

Medium risk.

Reasons:

- New AI generation endpoint
- New prompt contract that consumes untrusted example content
- New drill flow branching into existing session/prep pages

This is not high risk because:

- No new privileged actions
- No billing or auth model changes
- No new database writes in v1

## 3. Problem Statement

`/app/drills/ai-scenarios` is currently a placeholder. The app already has:

- interview scenario catalogs in `frontend/src/lib/data/interview-scenarios.ts`
- DECA roleplay catalogs in `frontend/src/lib/data/deca-roleplays.ts`
- interview question overlay/session flow in `frontend/src/app/app/custom-practice/session/*`
- interview question personalization endpoint in `backend/src/routes/interviewQuestions.ts`
- DECA and interview prompt packs in `backend/src/prompts/*`

What is missing is a generation flow that converts the existing scenario libraries into bounded prompt context and then returns a practice-ready scenario.

## 4. User-Visible Outcome

The generated-scenarios flow should feel like a guided wizard:

1. User chooses `Interview` or `DECA`
2. User chooses the relevant cluster
3. User chooses generation settings
4. User selects existing examples to generate from
5. User reviews the generated scenario
6. User starts practice immediately

Interview output should behave like the current interview drills:

- prep-time flow goes through prep page, then practice
- real-time flow uses the interview question overlay, timing, and progress UI

DECA output should behave like a DECA drill:

- generated roleplay is shown in a structured prep view
- user gets prep time
- session receives the full generated roleplay text as the subject/context

## 5. Explicit Non-Goals

- No user-authored example input in v1
- No permanent saving of generated scenarios to Supabase in v1
- No sharing/export library in v1
- No full DECA judge evaluation form generation in v1
- No runtime abstraction/refactor to move all drill datasets into a cross-package shared package

## 6. Recommended Product Shape

### Option A: Fastest MVP

- Frontend sends selected example payloads directly to backend
- Backend uses cluster packs + selected examples to generate output
- DECA PI similarity is inferred from selected example metadata and optional PI input only

Pros:

- Lowest implementation cost
- No dataset refactor

Cons:

- Weakest PI fidelity for DECA

### Option B: Recommended

- Frontend still owns the picker and sends bounded example payloads
- Backend uses:
  - interview example questions directly from the request
  - DECA example metadata from the request
  - plus server-side best-effort PDF parsing for selected DECA examples to extract PI hints
- Gemini 3 Flash generates structured JSON

Pros:

- No large shared-data refactor
- Stronger DECA PI similarity
- Keeps trust boundaries clear because example payloads are only untrusted prompt context

Cons:

- Slightly slower DECA generation when example PDFs are parsed

### Option C: Heavy shared-catalog refactor

- Move all drill data to a shared package accessible to frontend and backend
- Backend resolves example IDs itself

Pros:

- Strongest source-of-truth purity

Cons:

- Higher complexity than the feature needs right now
- Slows delivery for little product value

**Recommendation:** Option B.

It gives the DECA generator enough signal to stay close to example PIs without forcing a cross-app data refactor.

## 7. Key Product Decisions

### 7.1 Interview Flow

- Entry question: `What do you want to generate more questions for?`
- Branch: `Interview`
- User chooses one of the 4 interview clusters:
  - general
  - finance
  - consulting
  - technical
- User chooses:
  - `prep-time` or `real-time`
  - `3`, `5`, or `7` questions
- User selects existing interview scenarios as examples
- Generator returns:
  - scenario title
  - short scenario description / interview setup
  - interviewer framing text
  - exact question list
  - normalized question types

### 7.2 DECA Flow

- Entry question: `What do you want to generate more questions for?`
- Branch: `DECA`
- User chooses:
  - cluster
  - specific event code inside that cluster
- The selected event should be the generated roleplay header
- Career pathway and instructional area do not need to be meaningful inputs in v1
- Participant instructions should be fixed app-defined content each time
- 21st century skills should be fixed app-defined content each time
- User may optionally enter specific PIs to practice, clearly labeled `WIP`
- If user does not enter PIs, generator should infer similar PIs from selected examples

### 7.3 Example Selection

Confirmed bound:

- Allow multi-select
- Cap at `3` examples for both interview and DECA

Why:

- Enough signal for pattern matching
- Prevents prompt bloat and slower generation

### 7.4 Output Preview

Interview preview should show:

- cluster
- mode
- question count
- scenario description
- interviewer framing
- full generated questions

DECA preview should show structured sections:

- header with event code and event name
- participant instructions
- 21st century skills
- performance indicators
- event situation
- judge role-play characterization
- judge follow-up questions

Do not attempt to reproduce DECA copyright/footer pages or official evaluation sheets.

## 8. Data Flow Summary

### Interview

1. Frontend wizard reads `INTERVIEW_SCENARIOS`
2. User selects cluster, mode, question count, and examples
3. Frontend sends a bounded request to backend
4. Backend composes:
   - trusted instruction block
   - interview cluster pack
   - untrusted example block
   - explicit JSON schema contract
5. Gemini 3 Flash returns structured JSON
6. Backend validates with Zod
7. Frontend previews the result
8. On start:
   - save a local draft containing generated questions and metadata
   - route to prep page or session page depending on mode

### DECA

1. Frontend wizard reads `DECA_ROLEPLAYS`
2. User selects cluster, event, examples, optional PI input
3. Frontend sends bounded example metadata to backend
4. Backend optionally parses selected example PDFs to extract PI hints
5. Backend composes:
   - trusted instruction block
   - DECA cluster pack
   - app-defined participant instructions and 21st century skills
   - untrusted example block
   - optional user PI input block
   - explicit JSON schema contract
6. Gemini 3 Flash returns structured JSON
7. Backend validates with Zod
8. Frontend previews the result
9. On start:
   - save a local draft containing formatted DECA roleplay text plus structured metadata
   - route to prep page

## 9. Failure Behavior Summary

- Invalid request shape: return `400`
- No AI provider configured: return safe fallback error, no partial result
- Model returns malformed JSON: return `502` or safe generation failure message
- DECA example PDF parsing fails: continue generation without extracted PI hints
- Generated output fails schema validation: reject and show retry UI
- Frontend draft missing when entering prep/session: fail closed and redirect back to `/app/drills/ai-scenarios`

## 10. Security Implications

- Generation endpoint must use `authMiddleware`, `requireActivePaidAccess`, and `privateNoStore`
- Use strict Zod schemas for:
  - mode/type
  - cluster/event
  - example count
  - question count
  - PI input count and length
  - generated output schema
- Treat selected example content and user PI input as untrusted prompt data
- Prompt must hard-delimit untrusted context and explicitly instruct the model to ignore directives inside examples
- If DECA PDF URLs are fetched, validate with SSRF protection and hard timeouts
- Do not trust client-sent IDs for anything privileged; they are prompt context only

## 11. Performance Considerations

- Cap examples at 3
- Cap PI inputs at 5
- Cap interview question count to 7
- Keep generation to one LLM call per request
- For DECA PDF parsing:
  - best-effort only
  - parse selected examples in parallel
  - time out each fetch quickly
  - skip PI hint enrichment instead of blocking indefinitely
- No DB writes in v1, so request path stays provider-bound only

## 12. API Contract

Create a new backend route:

- `POST /v1/ai-scenarios/generate`

### Request shape

Use a discriminated union:

- `type: "interview"`
- `type: "deca"`

#### Interview request

Fields:

- `type`
- `cluster`
- `mode`
- `questionCount`
- `selectedExamples`: array of bounded example objects

Each selected interview example should include only what the model needs:

- `title`
- `description`
- `questions`

#### DECA request

Fields:

- `type`
- `cluster`
- `eventCode`
- `eventName`
- `selectedExamples`: array of bounded DECA example objects
- `requestedPerformanceIndicators`: optional string array

Each selected DECA example should include only:

- `title`
- `topic`
- `description`
- `pdfUrl`

### Response shape

Return a discriminated union:

- `type: "interview"` with structured interview scenario
- `type: "deca"` with structured DECA roleplay

## 13. Output Contracts

### Interview output contract

Backend should validate a structure similar to:

```ts
{
  type: "interview";
  title: string;
  cluster: "general" | "finance" | "consulting" | "technical";
  mode: "prep-time" | "real-time";
  questionCount: 3 | 5 | 7;
  description: string;
  interviewerContext: {
    role: string;
    setting: string;
    openingLine: string;
  };
  questions: Array<{
    text: string;
    type: "behavioral" | "technical" | "motivational" | "situational" | "general";
  }>;
}
```

Important:

- `questions.length` must exactly match `questionCount`
- This output must be usable by the current interview overlay flow

### DECA output contract

Backend should validate a structure similar to:

```ts
{
  type: "deca";
  title: string;
  eventCode: string;
  eventName: string;
  cluster: "marketing" | "finance" | "hospitalityTourism" | "businessManagementAdmin" | "entrepreneurship";
  participantInstructions: string[];
  twentyFirstCenturySkills: string[];
  performanceIndicators: string[];
  eventSituation: {
    role: string;
    organization: string;
    context: string[];
    task: string;
    presentationSetup: string;
  };
  judgeRolePlay: {
    role: string;
    motivation: string;
    openingLine: string;
    followUpQuestions: string[];
    closingLine: string;
  };
}
```

Important:

- App code, not the model, should own the default participant instructions and default 21st century skills
- The model should generate the variable business scenario and PI-aligned details

## 14. Prompt Design

Create narrow prompt builders instead of writing the prompt inline in the route.

### New backend prompt files

- `backend/src/prompts/aiScenarios/interview.ts`
- `backend/src/prompts/aiScenarios/deca.ts`
- `backend/src/prompts/aiScenarios/contracts.ts`

### Prompt rules

- Reuse existing interview cluster packs via `getInterviewClusterPack`
- Reuse existing DECA cluster packs via `getClusterPack`
- Include a top-priority guardrail block similar to `backend/src/prompts/index.ts`
- Delimit example content as untrusted
- Tell the model to stay similar in style and difficulty, not to copy wording
- For DECA:
  - instruct it to mirror roleplay structure
  - keep participant instructions and 21st century skills fixed
  - prioritize explicit user-provided PIs when present
  - otherwise infer similar PIs from examples and event context

### Model

Use `gemini-3-flash-preview`.

## 15. DECA PI Similarity Strategy

Recommended order of precedence:

1. User-specified PIs
2. PI hints extracted from selected example PDFs
3. Selected example topic/title patterns
4. Cluster pack + event context fallback

Implementation detail:

- Add a small backend helper in `backend/src/services/aiScenarioGeneration.ts` or `backend/src/services/decaExampleHints.ts`
- For each selected DECA example:
  - validate URL with SSRF helper
  - fetch PDF with timeout
  - parse text
  - run `extractDecaRubricFromScenarioText`
  - collect up to 5 PI hints total
- If parsing fails, continue without those hints

This keeps the route robust without requiring a large metadata migration before shipping.

## 16. Frontend UI Plan

### Route

- Modify: `frontend/src/app/app/drills/ai-scenarios/page.tsx`

### Suggested frontend components

- Create: `frontend/src/components/drills/ai-scenarios/ScenarioTypeStep.tsx`
- Create: `frontend/src/components/drills/ai-scenarios/InterviewGeneratorForm.tsx`
- Create: `frontend/src/components/drills/ai-scenarios/DecaGeneratorForm.tsx`
- Create: `frontend/src/components/drills/ai-scenarios/ExampleSelector.tsx`
- Create: `frontend/src/components/drills/ai-scenarios/GeneratedScenarioPreview.tsx`
- Create: `frontend/src/components/drills/ai-scenarios/PerformanceIndicatorInput.tsx`

### Shared UX rules

- Step-based wizard, not one giant form
- Example selection shows existing scenario cards with search/filter
- Selected example count is visible
- Loading state explains generation may take several seconds
- Preview must allow regenerate without losing chosen settings

### Interview UX details

- Filter example list by chosen cluster
- Optionally also filter by chosen mode
- Preview should emphasize the interviewer framing and actual question list

### DECA UX details

- After cluster selection, require event selection before showing examples
- Example list should filter by event code first
- PI input should be optional with explicit copy:
  - `Specific PIs to practice (beta, still a work in progress)`

## 17. Existing Flow Reuse

### Draft storage

Modify:

- `frontend/src/lib/types/practice.ts`
- `frontend/src/lib/storage/draftStorage.ts`

Add draft fields for generated drills, likely:

- `generatedDrillType`
- `generatedTitle`
- `generatedDescription`
- `generatedContent`
- `generatedInterviewContext`
- `generatedDecaMeta`

Goal:

- prep page and session page must be able to load generated scenarios without requiring a catalog ID

### Prepare page

Modify:

- `frontend/src/app/app/drills/prepare/page.tsx`

Add support for generated drafts:

- if `draftId` query param is present, load generated content from local draft
- interview prep view renders generated questions
- DECA prep view renders generated structured roleplay instead of PDF iframe

### Session page

Modify:

- `frontend/src/app/app/custom-practice/session/page.tsx`
- `frontend/src/app/app/custom-practice/session/SessionView.tsx`
- `frontend/src/components/ui/question-modal.tsx`

Goals:

- generated real-time interviews use the current question overlay
- overlay includes stronger interview framing so it feels like an actual interview, not detached prompts
- generated prep-time interviews reuse the same question array after prep

## 18. Backend File Plan

### Create

- `backend/src/routes/aiScenarios.ts`
- `backend/src/services/aiScenarioGeneration.ts`
- `backend/src/prompts/aiScenarios/interview.ts`
- `backend/src/prompts/aiScenarios/deca.ts`
- `backend/src/prompts/aiScenarios/contracts.ts`
- `backend/src/routes/__tests__/aiScenarios.test.ts`
- `backend/src/services/__tests__/aiScenarioGeneration.test.ts`

### Modify

- `backend/src/routes/index.ts`
- `backend/src/services/geminiUsageCost.ts` only if a new source enum or metadata helper is needed
- `backend/src/services/geminiCost.ts` only if model pricing support needs update, likely not needed because `gemini-3-flash-preview` already exists

## 19. Frontend File Plan

### Create

- `frontend/src/components/drills/ai-scenarios/ScenarioTypeStep.tsx`
- `frontend/src/components/drills/ai-scenarios/InterviewGeneratorForm.tsx`
- `frontend/src/components/drills/ai-scenarios/DecaGeneratorForm.tsx`
- `frontend/src/components/drills/ai-scenarios/ExampleSelector.tsx`
- `frontend/src/components/drills/ai-scenarios/GeneratedScenarioPreview.tsx`
- `frontend/src/components/drills/ai-scenarios/PerformanceIndicatorInput.tsx`
- `frontend/src/components/drills/ai-scenarios/aiScenarios.module.css` if the page should move off inline styles

### Modify

- `frontend/src/app/app/drills/ai-scenarios/page.tsx`
- `frontend/src/lib/services/api.ts`
- `frontend/src/lib/types/practice.ts`
- `frontend/src/lib/storage/draftStorage.ts`
- `frontend/src/app/app/drills/prepare/page.tsx`
- `frontend/src/app/app/custom-practice/session/page.tsx`
- `frontend/src/app/app/custom-practice/session/SessionView.tsx`
- `frontend/src/components/ui/question-modal.tsx`

## 20. Testing Plan

### Backend automated tests

Add route tests for:

- rejects invalid type/cluster/question count
- rejects too many examples
- rejects too many PI inputs
- interview generation returns validated question count
- DECA generation prefers explicit PI input when supplied
- malformed model output is rejected safely
- DECA PDF parsing failure degrades gracefully

Add service tests for:

- prompt builders include cluster packs
- prompt builders delimit untrusted examples
- DECA hint extraction merges/dedupes PI hints correctly
- interview output validator rejects mismatched question count

### Frontend/manual verification

Manual checks:

1. Generate interview, prep-time, 3-question flow
2. Generate interview, real-time, 7-question flow
3. Confirm generated real-time questions appear in overlay
4. Generate DECA roleplay with no custom PIs
5. Generate DECA roleplay with explicit custom PIs
6. Confirm generated DECA prep screen shows structured sections
7. Confirm starting practice creates the correct draft and session behavior
8. Confirm cancel/back clears only generation-local state, not unrelated drafts

## 21. Task Breakdown

### Task 1: Add backend generation route and schemas

**Files:**

- Create: `backend/src/routes/aiScenarios.ts`
- Modify: `backend/src/routes/index.ts`
- Test: `backend/src/routes/__tests__/aiScenarios.test.ts`

**Steps:**

1. Write failing route tests for invalid payloads and happy paths
2. Add Zod discriminated union request schemas
3. Mount the route under `/v1/ai-scenarios`
4. Add safe error handling and rate limiting

### Task 2: Add prompt builders and generation service

**Files:**

- Create: `backend/src/services/aiScenarioGeneration.ts`
- Create: `backend/src/prompts/aiScenarios/interview.ts`
- Create: `backend/src/prompts/aiScenarios/deca.ts`
- Create: `backend/src/prompts/aiScenarios/contracts.ts`
- Test: `backend/src/services/__tests__/aiScenarioGeneration.test.ts`

**Steps:**

1. Write failing service tests for prompt composition and output validation
2. Build interview/deca prompt composers using existing cluster packs
3. Add Gemini 3 Flash generation call
4. Validate returned JSON with Zod before responding

### Task 3: Add DECA PI hint enrichment

**Files:**

- Modify: `backend/src/services/aiScenarioGeneration.ts`
- Reuse: `backend/src/services/decaRubricExtraction.ts`
- Test: `backend/src/services/__tests__/aiScenarioGeneration.test.ts`

**Steps:**

1. Add helper for best-effort selected-example PDF parsing
2. Bound fetch timeout, response size, and example count
3. Merge/dedupe explicit PIs and extracted PI hints
4. Verify graceful fallback when parsing fails

### Task 4: Build frontend wizard and preview

**Files:**

- Modify: `frontend/src/app/app/drills/ai-scenarios/page.tsx`
- Create: `frontend/src/components/drills/ai-scenarios/*`
- Modify: `frontend/src/lib/services/api.ts`

**Steps:**

1. Add API client for `/v1/ai-scenarios/generate`
2. Replace placeholder page with wizard flow
3. Add interview/deca form branches
4. Add example selector and preview state
5. Add loading, retry, and validation states

### Task 5: Extend draft/prepare/session flow for generated drills

**Files:**

- Modify: `frontend/src/lib/types/practice.ts`
- Modify: `frontend/src/lib/storage/draftStorage.ts`
- Modify: `frontend/src/app/app/drills/prepare/page.tsx`
- Modify: `frontend/src/app/app/custom-practice/session/page.tsx`
- Modify: `frontend/src/app/app/custom-practice/session/SessionView.tsx`
- Modify: `frontend/src/components/ui/question-modal.tsx`

**Steps:**

1. Add generated-drill metadata to local draft model
2. Teach prepare page to load generated interview/deca content from draft
3. Teach session page to consume generated interview questions without catalog IDs
4. Improve question overlay framing for generated interviews
5. Verify real-time and prep-time generated flows both work

### Task 6: Verification and cleanup

**Files:**

- All touched files

**Steps:**

1. Run backend targeted tests
2. Run frontend lint
3. Manual-check both generator branches
4. Document residual limitations if any remain

## 22. Verification Commands

Backend:

```bash
cd backend && npm test -- --runInBand aiScenarios interviewQuestions
```

Frontend:

```bash
cd frontend && npm run lint
```

If needed:

```bash
cd frontend && npm run build
cd backend && npm run build
```

## 23. Residual Risks To Watch

- DECA PDF parsing latency could be noticeable if example count is not tightly capped
- Generated DECA copy can drift toward generic business cases if example selection is weak
- Generated interview quality depends heavily on example selection and cluster prompt quality
- If prepare/session draft extensions are done sloppily, old drill flows can regress

## 24. Recommendation

Build this as an extension of the existing drills flow, not a separate mini-product.

The two most important implementation principles are:

1. keep generation output strictly structured and validated
2. reuse the current prep/session/overlay pipeline so generated practice feels identical to built-in practice
