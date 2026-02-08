# General Presentation Custom Practice Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Add a first-class `generalPresentation` custom-practice mode end-to-end (setup, session persistence, transcription, coach notes, history filtering) with explicit model token/thinking budgets, while excluding this mode from Improvements.

**Architecture:** Treat `generalPresentation` as a new mode in both frontend and backend contracts, not a flag layered on interview mode. Reuse the existing custom-practice/session/transcript pipeline and JSON response format, but route coach-note generation through a new general-presentation prompt pack with the same prompt-injection protections. Keep DB schema unchanged and enforce compatibility at API boundary via Zod mode enums.

**Tech Stack:** Next.js App Router + TypeScript, Express + TypeScript, Zod validation, Gemini API (`@google/genai`), Jest + Supertest.

---

## Execution Guardrails

- Use `@superpowers/test-driven-development` for backend behavior changes.
- Use `@superpowers/verification-before-completion` before claiming done.
- Keep DRY/YAGNI: do not add new tables, no extra feature flags, no Improvements mode expansion.
- Keep prompt-injection handling parity: `sanitizeUntrustedUserText`, transcript delimiters, non-disclosure system rule, leak guard fallback.

---

### Task 1: Accept `generalPresentation` in backend mode schemas

**Files:**
- Modify: `backend/src/routes/sessions.ts`
- Modify: `backend/src/routes/coach.ts`
- Modify: `backend/src/prompts/types.ts`
- Test: `backend/src/routes/__tests__/sessions.test.ts`
- Test: `backend/src/routes/__tests__/coach.test.ts`

**Step 1: Write the failing tests**

Add test cases for accepted mode:

```ts
// backend/src/routes/__tests__/sessions.test.ts
it('creates a general presentation session', async () => {
  const res = await request(app)
    .post('/v1/sessions')
    .send({ mode: 'generalPresentation', durationSeconds: 300 });

  expect(res.status).toBe(201);
});

// backend/src/routes/__tests__/coach.test.ts
it('accepts coach notes request with generalPresentation mode', async () => {
  mockGenerateContent.mockResolvedValue({
    text: JSON.stringify({ feedback: 'General feedback', expandableSentences: [], suggestedQuestions: [] }),
  });

  const res = await request(app)
    .post('/v1/coach-notes')
    .send({ ...validRequest, mode: 'generalPresentation' });

  expect(res.status).toBe(200);
  expect(res.body.feedback).toBe('General feedback');
});
```

**Step 2: Run test to verify it fails**

Run:

```bash
cd /Users/harshit/coding/presentpro-web/backend && npm test -- src/routes/__tests__/sessions.test.ts src/routes/__tests__/coach.test.ts
```

Expected: FAIL with `Invalid request body` for `generalPresentation` mode.

**Step 3: Write minimal implementation**

Update mode unions/enums:

```ts
// backend/src/routes/sessions.ts
mode: z.enum(['jobInterviewPrep', 'deca', 'generalPresentation'])

// backend/src/routes/coach.ts
mode: z.enum(['jobInterviewPrep', 'deca', 'generalPresentation']).optional()

// backend/src/prompts/types.ts
export type PracticeMode = 'jobInterviewPrep' | 'deca' | 'generalPresentation';
```

**Step 4: Run test to verify it passes**

Run:

```bash
cd /Users/harshit/coding/presentpro-web/backend && npm test -- src/routes/__tests__/sessions.test.ts src/routes/__tests__/coach.test.ts
```

Expected: PASS for newly added mode tests.

**Step 5: Commit**

```bash
git add backend/src/routes/sessions.ts backend/src/routes/coach.ts backend/src/prompts/types.ts backend/src/routes/__tests__/sessions.test.ts backend/src/routes/__tests__/coach.test.ts
git commit -m "feat: add generalPresentation mode to backend schemas"
```

---

### Task 2: Add general presentation prompt pack and route selection

**Files:**
- Create: `backend/src/prompts/generalPresentation/core.ts`
- Create: `backend/src/prompts/generalPresentation/outputContract.ts`
- Modify: `backend/src/prompts/index.ts`
- Test: `backend/src/prompts/__tests__/index.test.ts`

**Step 1: Write the failing prompt routing test**

```ts
it('uses general presentation core + output contract for generalPresentation mode', () => {
  const prompt = buildCoachPrompt({
    mode: 'generalPresentation',
    transcript: 'test transcript',
    sessionContext: 'Duration: 5 minutes',
  });

  expect(prompt).toContain('You are a presentation coach');
  expect(prompt).toContain('OUTPUT FORMAT (STRICT JSON)');
  expect(prompt).not.toContain('DECA competition coach');
  expect(prompt).not.toContain('interview coach');
});
```

**Step 2: Run test to verify it fails**

Run:

```bash
cd /Users/harshit/coding/presentpro-web/backend && npm test -- src/prompts/__tests__/index.test.ts
```

Expected: FAIL because `generalPresentation` still falls back to interview prompt.

**Step 3: Write minimal implementation**

Create core prompt:

```ts
// backend/src/prompts/generalPresentation/core.ts
export const GENERAL_PRESENTATION_CORE_PROMPT = `You are a presentation coach providing feedback on a general presentation practice session.

## WRITING STYLE RULES
- Never use em dashes in your response
- Use plain punctuation like commas, periods, or colons

## YOUR TASK
Help the speaker improve clarity, structure, specificity, delivery, and close.
Focus on one strength, biggest gap, concrete next attempt actions, and memorable phrasing.`;
```

Create output contract:

```ts
// backend/src/prompts/generalPresentation/outputContract.ts
export const GENERAL_PRESENTATION_OUTPUT_CONTRACT = `
## OUTPUT FORMAT (STRICT JSON)
{ "feedback": "...", "expandableSentences": [...], "suggestedQuestions": [...] }
...`;
```

Wire prompt selection:

```ts
// backend/src/prompts/index.ts
if (mode === 'generalPresentation') {
  prompt += GENERAL_PRESENTATION_CORE_PROMPT + '\n\n';
  prompt += GENERAL_PRESENTATION_OUTPUT_CONTRACT + '\n\n';
}
```

**Step 4: Run test to verify it passes**

Run:

```bash
cd /Users/harshit/coding/presentpro-web/backend && npm test -- src/prompts/__tests__/index.test.ts
```

Expected: PASS including the new routing test.

**Step 5: Commit**

```bash
git add backend/src/prompts/generalPresentation/core.ts backend/src/prompts/generalPresentation/outputContract.ts backend/src/prompts/index.ts backend/src/prompts/__tests__/index.test.ts
git commit -m "feat: add general presentation coach prompt pack"
```

---

### Task 3: Add explicit per-mode token/thinking budget profiles

**Files:**
- Modify: `backend/src/routes/coach.ts`
- Test: `backend/src/routes/__tests__/coach.test.ts`

**Step 1: Write the failing budget-profile test**

```ts
it('uses explicit feedback/context budgets for generalPresentation', async () => {
  mockGenerateContent.mockResolvedValue({
    text: JSON.stringify({ feedback: 'General feedback', expandableSentences: [], suggestedQuestions: [] }),
  });

  const res = await request(app)
    .post('/v1/coach-notes')
    .send({ ...validRequest, mode: 'generalPresentation' });

  expect(res.status).toBe(200);
  const firstCall = mockGenerateContent.mock.calls[0][0];
  expect(firstCall.config.maxOutputTokens).toBe(1200);
  expect(firstCall.config.thinkingConfig.thinkingBudget).toBe(200);
});
```

**Step 2: Run test to verify it fails**

Run:

```bash
cd /Users/harshit/coding/presentpro-web/backend && npm test -- src/routes/__tests__/coach.test.ts
```

Expected: FAIL because config is not selected from an explicit mode profile.

**Step 3: Write minimal implementation**

```ts
// backend/src/routes/coach.ts
type ModeBudgetProfile = {
  feedbackMaxOutputTokens: number;
  feedbackThinkingBudget: number;
  contextMaxOutputTokens: number;
  contextThinkingBudget: number;
};

const MODE_BUDGET_PROFILES: Record<'deca' | 'jobInterviewPrep' | 'generalPresentation', ModeBudgetProfile> = {
  deca: { feedbackMaxOutputTokens: 1200, feedbackThinkingBudget: 200, contextMaxOutputTokens: 5000, contextThinkingBudget: 1500 },
  jobInterviewPrep: { feedbackMaxOutputTokens: 1200, feedbackThinkingBudget: 200, contextMaxOutputTokens: 5000, contextThinkingBudget: 1500 },
  generalPresentation: { feedbackMaxOutputTokens: 1200, feedbackThinkingBudget: 200, contextMaxOutputTokens: 5000, contextThinkingBudget: 1500 },
};

const effectiveMode = ((mode as PracticeMode) || 'jobInterviewPrep');
const budgetProfile = MODE_BUDGET_PROFILES[effectiveMode];

// use budgetProfile.* in both generateContent calls
```

**Step 4: Run test to verify it passes**

Run:

```bash
cd /Users/harshit/coding/presentpro-web/backend && npm test -- src/routes/__tests__/coach.test.ts
```

Expected: PASS with assertions on maxOutputTokens + thinkingBudget.

**Step 5: Commit**

```bash
git add backend/src/routes/coach.ts backend/src/routes/__tests__/coach.test.ts
git commit -m "feat: add per-mode coach budget profiles"
```

---

### Task 4: Normalize origin compatibility for existing frontend value

**Files:**
- Modify: `backend/src/routes/coach.ts`
- Test: `backend/src/routes/__tests__/coach.test.ts`

**Step 1: Write the failing origin-compatibility test**

```ts
it('accepts custom-practice origin and treats it as self-practice semantics', async () => {
  mockGenerateContent.mockResolvedValue({
    text: JSON.stringify({ feedback: 'OK', expandableSentences: [], suggestedQuestions: [] }),
  });

  const res = await request(app)
    .post('/v1/coach-notes')
    .send({ ...validRequest, mode: 'deca', origin: 'custom-practice', subject: 'Performance Indicators: ...' });

  expect(res.status).toBe(200);
});
```

**Step 2: Run test to verify it fails**

Run:

```bash
cd /Users/harshit/coding/presentpro-web/backend && npm test -- src/routes/__tests__/coach.test.ts
```

Expected: FAIL validation because origin currently excludes `custom-practice`.

**Step 3: Write minimal implementation**

```ts
// backend/src/routes/coach.ts
origin: z.enum(['drills', 'self-practice', 'custom-practice']).optional(),

const normalizedOrigin = origin === 'custom-practice' ? 'self-practice' : origin;

const shouldExtractPisFromSubject =
  mode === 'deca' &&
  normalizedOrigin === 'drills' &&
  ...;
```

**Step 4: Run test to verify it passes**

Run:

```bash
cd /Users/harshit/coding/presentpro-web/backend && npm test -- src/routes/__tests__/coach.test.ts
```

Expected: PASS for origin compatibility and prior DECA PI behavior tests.

**Step 5: Commit**

```bash
git add backend/src/routes/coach.ts backend/src/routes/__tests__/coach.test.ts
git commit -m "fix: normalize custom-practice origin in coach route"
```

---

### Task 5: Expand frontend mode contracts and session persistence

**Files:**
- Modify: `frontend/src/lib/types/practice.ts`
- Modify: `frontend/src/lib/services/api.ts`
- Modify: `frontend/src/app/app/custom-practice/session/sessionPersistence.ts`
- Modify: `frontend/src/app/app/custom-practice/session/page.tsx`

**Step 1: Add compile-time mode first and verify breakage surfaces**

Change mode unions only:

```ts
// frontend/src/lib/types/practice.ts
export type PracticeSubject = 'jobInterviewPrep' | 'deca' | 'generalPresentation';

// frontend/src/lib/services/api.ts
type PracticeSessionMode = 'jobInterviewPrep' | 'deca' | 'generalPresentation';
```

**Step 2: Run build to verify expected type/runtime mapping failures**

Run:

```bash
cd /Users/harshit/coding/presentpro-web/frontend && npm run build
```

Expected: FAIL or warnings around stale binary mapping logic and missing labels.

**Step 3: Write minimal implementation**

Fix mode passthrough in session persistence (remove interview fallback):

```ts
// frontend/src/app/app/custom-practice/session/sessionPersistence.ts
const payload = {
  mode: params.mode,
  durationSeconds: params.durationSeconds,
  subject: params.subject,
  title: params.title,
};
```

Add label fallback for session UI:

```ts
const modeLabels: Record<string, string> = {
  deca: 'DECA',
  jobInterviewPrep: 'Job Interview',
  generalPresentation: 'General Presentation',
};
```

**Step 4: Run build to verify it passes**

Run:

```bash
cd /Users/harshit/coding/presentpro-web/frontend && npm run build
```

Expected: PASS.

**Step 5: Commit**

```bash
git add frontend/src/lib/types/practice.ts frontend/src/lib/services/api.ts frontend/src/app/app/custom-practice/session/sessionPersistence.ts frontend/src/app/app/custom-practice/session/page.tsx
git commit -m "feat: add frontend contracts for generalPresentation mode"
```

---

### Task 6: Update setup flow for Other mode and apply 25-minute global cap

**Files:**
- Modify: `frontend/src/app/app/custom-practice/page.tsx`
- Modify: `frontend/src/app/app/custom-practice/setup/page.tsx`

**Step 1: Write lightweight failing assertions via manual QA checklist update**

Document target behaviors in comments/todo block during implementation branch:

```md
- mode=generalPresentation skips cluster step
- min words remains 30 from manual+pdf
- manual and total char caps still enforced
- slider max 25 for all modes
- presets include 20 and 25
```

**Step 2: Run frontend build before implementation for baseline**

Run:

```bash
cd /Users/harshit/coding/presentpro-web/frontend && npm run build
```

Expected: PASS baseline.

**Step 3: Write minimal implementation**

Key changes:

```ts
// setup/page.tsx
const VALID_MODES: PracticeSubject[] = ['jobInterviewPrep', 'deca', 'generalPresentation'];
const DURATION_PRESETS = [2, 5, 10, 15, 20, 25];

<input type="range" min={1} max={25} ... />

function getSteps(mode: PracticeSubject | null, modePreSelected: boolean): Step[] {
  if (modePreSelected) {
    if (mode === 'deca' || mode === 'jobInterviewPrep') return ['cluster', 'subject', 'duration', 'review'];
    return ['subject', 'duration', 'review'];
  }

  if (mode === 'deca' || mode === 'jobInterviewPrep') return ['mode', 'cluster', 'subject', 'duration', 'review'];
  return ['mode', 'subject', 'duration', 'review'];
}
```

Keep all current subject/PDF cap constants and checks unchanged.

**Step 4: Run build and lint**

Run:

```bash
cd /Users/harshit/coding/presentpro-web/frontend && npm run lint && npm run build
```

Expected: PASS.

**Step 5: Commit**

```bash
git add frontend/src/app/app/custom-practice/page.tsx frontend/src/app/app/custom-practice/setup/page.tsx
git commit -m "feat: add general setup flow and 25-minute custom-practice cap"
```

---

### Task 7: Add General filter and display labels in history views

**Files:**
- Modify: `frontend/src/app/app/history/page.tsx`
- Modify: `frontend/src/components/history/ConversationModal.tsx`
- (Optional consistency) Modify: `frontend/src/app/app/session/[sessionId]/page.tsx`

**Step 1: Add failing UI expectation checklist**

```md
- History tabs: All, DECA, Interview, General
- generalPresentation sessions visible under General filter only
- badge/metadata label shows General Presentation
```

**Step 2: Run lint/build baseline**

Run:

```bash
cd /Users/harshit/coding/presentpro-web/frontend && npm run lint && npm run build
```

Expected: PASS baseline.

**Step 3: Write minimal implementation**

```ts
// history/page.tsx
const MODE_FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'deca', label: 'DECA' },
  { key: 'jobInterviewPrep', label: 'Interview' },
  { key: 'generalPresentation', label: 'General' },
] as const;

const modeLabels: Record<string, string> = {
  jobInterviewPrep: 'Interview Prep',
  deca: 'DECA',
  generalPresentation: 'General Presentation',
};
```

Apply same mode label map in conversation modal.

**Step 4: Run lint/build**

Run:

```bash
cd /Users/harshit/coding/presentpro-web/frontend && npm run lint && npm run build
```

Expected: PASS and no type regressions.

**Step 5: Commit**

```bash
git add frontend/src/app/app/history/page.tsx frontend/src/components/history/ConversationModal.tsx frontend/src/app/app/session/[sessionId]/page.tsx
git commit -m "feat: add General history filter and labels"
```

---

### Task 8: Full backend regression and focused prompt-safety verification

**Files:**
- Test only: `backend/src/routes/__tests__/coach.test.ts`
- Test only: `backend/src/routes/__tests__/sessions.test.ts`
- Test only: `backend/src/prompts/__tests__/index.test.ts`

**Step 1: Run focused suites**

Run:

```bash
cd /Users/harshit/coding/presentpro-web/backend && npm test -- src/prompts/__tests__/index.test.ts src/routes/__tests__/sessions.test.ts src/routes/__tests__/coach.test.ts
```

Expected: PASS for new mode + prompt safety tests.

**Step 2: Run full backend tests**

Run:

```bash
cd /Users/harshit/coding/presentpro-web/backend && npm test
```

Expected: PASS all.

**Step 3: Commit verification-only updates if any snapshots/test refs changed**

```bash
git add backend/src/routes/__tests__/coach.test.ts backend/src/routes/__tests__/sessions.test.ts backend/src/prompts/__tests__/index.test.ts
git commit -m "test: cover generalPresentation mode and budget routing"
```

---

### Task 9: Final QA sweep (manual)

**Files:**
- No code changes expected

**Step 1: Run frontend lint/build once more**

Run:

```bash
cd /Users/harshit/coding/presentpro-web/frontend && npm run lint && npm run build
```

Expected: PASS.

**Step 2: Manual flow test in browser**

Validate all of these in one pass:

1. `/app/custom-practice` -> click Other -> setup opens in general flow.
2. Enter fewer than 30 words with no PDF -> Continue disabled.
3. Upload PDF text >=30 words with short manual text -> Continue enabled.
4. Manual cap and total cap enforce truncation/limits as before.
5. Duration slider max is 25 for DECA, Interview, and General.
6. Presets show `2,5,10,15,20,25`.
7. Complete session -> transcript -> generate coach notes successfully.
8. History shows session with `General Presentation` badge.
9. History `General` tab filters only `generalPresentation` sessions.
10. Improvements page behavior unchanged (general sessions excluded).

**Step 3: Summarize verification evidence in PR notes / task log**

Record exact command outputs and manual checks performed.

**Step 4: Commit only if QA notes were stored in repo**

```bash
git add <qa-notes-file-if-created>
git commit -m "chore: document QA for general presentation mode"
```

---

## Out of Scope (Do Not Implement in This Plan)

- Adding `general` mode to Improvements analysis/chat tables or UI.
- Adding new DB migrations for `practice_sessions.mode`.
- Altering transcript processing pipeline or storage model.
- Adding new frontend testing framework.

