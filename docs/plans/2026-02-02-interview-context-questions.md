# Interview Context & Question Visibility Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Hide interview questions until prep page, add custom prep time input, add interviewer context fields that customize questions and coach feedback.

**Architecture:**
- Modal collects interviewer context (two optional fields) and prep time (with custom option)
- New backend endpoint uses Gemini 2.0 Flash to lightly tweak questions based on context
- Context passed through draft storage to coach for personalized feedback
- Prep page auto-redirects to camera when timer hits 0

**Tech Stack:** Next.js, Express, Gemini 2.0 Flash, TypeScript, Zod

---

## Task 1: Update SelfPracticeDraft Type for Interview Context

**Files:**
- Modify: `frontend/src/lib/types/practice.ts:189-198`

**Step 1: Add interview context fields to SelfPracticeDraft**

In `frontend/src/lib/types/practice.ts`, update the `SelfPracticeDraft` interface:

```typescript
export interface SelfPracticeDraft {
  draftId: string;
  mode: PracticeSubject;
  decaCluster?: DecaCluster;
  interviewCluster?: InterviewCluster;
  subject?: string;
  targetDurationSeconds: number;
  createdAt: number;
  expiresAt: number;
  // Interview context for personalized questions/coaching
  interviewerRole?: string;
  interviewingFor?: string;
}
```

**Step 2: Commit**

```bash
git add frontend/src/lib/types/practice.ts
git commit -m "feat: add interview context fields to SelfPracticeDraft type"
```

---

## Task 2: Update saveDraft to Accept Interview Context

**Files:**
- Modify: `frontend/src/lib/storage/draftStorage.ts:29-53`

**Step 1: Update saveDraft params and implementation**

```typescript
export function saveDraft(params: {
  mode: PracticeSubject;
  decaCluster?: DecaCluster;
  interviewCluster?: InterviewCluster;
  subject?: string;
  targetDurationSeconds: number;
  interviewerRole?: string;
  interviewingFor?: string;
}): SelfPracticeDraft {
  const now = Date.now();
  const draft: SelfPracticeDraft = {
    draftId: generateDraftId(),
    mode: params.mode,
    decaCluster: params.decaCluster,
    interviewCluster: params.interviewCluster,
    subject: params.subject,
    targetDurationSeconds: params.targetDurationSeconds,
    createdAt: now,
    expiresAt: now + DRAFT_TTL_MS,
    interviewerRole: params.interviewerRole,
    interviewingFor: params.interviewingFor,
  };

  if (typeof window !== 'undefined') {
    localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
  }

  return draft;
}
```

**Step 2: Commit**

```bash
git add frontend/src/lib/storage/draftStorage.ts
git commit -m "feat: pass interview context through saveDraft"
```

---

## Task 3: Create Backend Endpoint for Question Tweaking

**Files:**
- Create: `backend/src/routes/interviewQuestions.ts`
- Modify: `backend/src/routes/index.ts`

**Step 1: Create the interview questions route**

Create `backend/src/routes/interviewQuestions.ts`:

```typescript
import { Router } from 'express';
import { z } from 'zod';
import { authMiddleware } from '../middleware/auth.js';
import { coachLimiter } from '../middleware/rateLimit.js';
import { getGeminiClient } from '../gemini.js';

export const interviewQuestionsRouter = Router();

const TweakQuestionsSchema = z.object({
  questions: z.array(z.object({
    text: z.string().max(500),
    type: z.string(),
  })).max(10),
  interviewerRole: z.string().max(50).optional(),
  interviewingFor: z.string().max(50).optional(),
});

interviewQuestionsRouter.post('/tweak', authMiddleware, coachLimiter, async (req, res, next) => {
  try {
    const parsed = TweakQuestionsSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid request' });
      return;
    }

    const { questions, interviewerRole, interviewingFor } = parsed.data;

    // If no context provided, return original questions
    if (!interviewerRole && !interviewingFor) {
      res.json({ questions });
      return;
    }

    const genAI = getGeminiClient();
    if (!genAI) {
      // Fallback: return original questions if Gemini not configured
      res.json({ questions });
      return;
    }

    const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash' });

    const contextParts: string[] = [];
    if (interviewerRole) {
      contextParts.push(`Interviewer's role: ${interviewerRole}`);
    }
    if (interviewingFor) {
      contextParts.push(`Candidate is interviewing for: ${interviewingFor}`);
    }

    const prompt = `You are helping personalize interview questions based on context.

Context:
${contextParts.join('\n')}

Original questions:
${questions.map((q, i) => `${i + 1}. ${q.text}`).join('\n')}

Instructions:
- Make SUBTLE tweaks to questions where it would sound more natural given the context
- Replace generic placeholders like "this career", "this field", "this industry" with specific terms
- Do NOT change every question - only modify where it clearly benefits from context
- Keep the same question structure and intent
- Do NOT add new questions or remove any
- Return ONLY valid JSON array with the same structure

Return JSON array:
[{"text": "tweaked question text", "type": "original type"}]`;

    const result = await model.generateContent(prompt);
    const responseText = result.response.text();

    try {
      const cleanedJson = responseText.replace(/```json\n?|\n?```/g, '').trim();
      const tweakedQuestions = JSON.parse(cleanedJson);
      res.json({ questions: tweakedQuestions });
    } catch {
      // If parsing fails, return original questions
      res.json({ questions });
    }
  } catch (error) {
    console.error('[InterviewQuestions] Error:', error);
    next(error);
  }
});
```

**Step 2: Register the route in index.ts**

In `backend/src/routes/index.ts`, add:

```typescript
import { interviewQuestionsRouter } from './interviewQuestions.js';

// Add after existing routes
v1Router.use('/interview-questions', interviewQuestionsRouter);
```

**Step 3: Commit**

```bash
git add backend/src/routes/interviewQuestions.ts backend/src/routes/index.ts
git commit -m "feat: add interview questions tweak endpoint with Gemini 2.0 Flash"
```

---

## Task 4: Add Frontend API Function for Question Tweaking

**Files:**
- Modify: `frontend/src/lib/services/api.ts`

**Step 1: Add the tweakInterviewQuestions function**

Add to `frontend/src/lib/services/api.ts`:

```typescript
export interface InterviewQuestion {
  text: string;
  type: string;
}

export async function tweakInterviewQuestions(params: {
  questions: InterviewQuestion[];
  interviewerRole?: string;
  interviewingFor?: string;
}): Promise<{ questions: InterviewQuestion[] }> {
  // Skip API call if no context provided
  if (!params.interviewerRole && !params.interviewingFor) {
    return { questions: params.questions };
  }

  const authHeaders = await getAuthHeaders();
  const response = await fetch(`${API_BASE_URL}/v1/interview-questions/tweak`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders },
    body: JSON.stringify(params),
  });

  if (!response.ok) {
    // Fallback to original questions on error
    return { questions: params.questions };
  }

  return response.json();
}
```

**Step 2: Commit**

```bash
git add frontend/src/lib/services/api.ts
git commit -m "feat: add tweakInterviewQuestions API function"
```

---

## Task 5: Update DrillModal Props and State

**Files:**
- Modify: `frontend/src/components/ui/drill-modal.tsx:11-36`

**Step 1: Update DrillModalProps interface**

```typescript
export interface DrillModalProps {
  isOpen: boolean;
  onClose: () => void;
  onStart: (prepTimeMinutes: number, interviewerRole?: string, interviewingFor?: string) => void;
  title: string;
  subtitle?: string;
  badges: { label: string; color?: string }[];
  description: string;
  children?: React.ReactNode;
  showInterviewContext?: boolean; // Only show for interview scenarios
}
```

**Step 2: Add state for custom time and interview context**

Update state declarations after line 36:

```typescript
const [prepTime, setPrepTime] = useState<number | null>(10);
const [customTimeInput, setCustomTimeInput] = useState('');
const [isCustomTime, setIsCustomTime] = useState(false);
const [dropdownOpen, setDropdownOpen] = useState(false);
const [interviewerRole, setInterviewerRole] = useState('');
const [interviewingFor, setInterviewingFor] = useState('');
const dropdownRef = useRef<HTMLDivElement>(null);
```

**Step 3: Commit**

```bash
git add frontend/src/components/ui/drill-modal.tsx
git commit -m "feat: add interview context props and state to DrillModal"
```

---

## Task 6: Update DrillModal Prep Time UI with Custom Option

**Files:**
- Modify: `frontend/src/components/ui/drill-modal.tsx:183-250`

**Step 1: Update PREP_TIME_OPTIONS and handlers**

Replace the constant and add handler:

```typescript
const PREP_TIME_OPTIONS = [5, 10, 15, 20, 'Custom'] as const;

const handlePrepTimeSelect = useCallback((time: number | 'Custom') => {
  if (time === 'Custom') {
    setIsCustomTime(true);
    setPrepTime(null);
    setCustomTimeInput('');
  } else {
    setIsCustomTime(false);
    setPrepTime(time);
  }
  setDropdownOpen(false);
}, []);

const handleCustomTimeChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
  const value = e.target.value;
  setCustomTimeInput(value);
  const num = parseInt(value, 10);
  if (!isNaN(num) && num >= 0 && num <= 20) {
    setPrepTime(num);
  } else {
    setPrepTime(null);
  }
}, []);
```

**Step 2: Update handleStart to pass context**

```typescript
const handleStart = useCallback(() => {
  if (prepTime === null) return;
  onStart(prepTime, interviewerRole || undefined, interviewingFor || undefined);
}, [onStart, prepTime, interviewerRole, interviewingFor]);
```

**Step 3: Update dropdown button display**

Replace the dropdown button (around line 190-211):

```typescript
<button
  type="button"
  onClick={() => !isCustomTime && setDropdownOpen(!dropdownOpen)}
  className={cn(
    "flex w-full items-center justify-between",
    "rounded-xl border border-[var(--pp-border)] bg-[var(--pp-bg)]",
    "px-4 py-3 text-sm font-medium",
    "transition-colors hover:border-[var(--pp-accent)]",
    "focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pp-accent)]",
    dropdownOpen && "border-[var(--pp-accent)]"
  )}
  aria-haspopup="listbox"
  aria-expanded={dropdownOpen}
>
  {isCustomTime ? (
    <input
      type="number"
      min="0"
      max="20"
      value={customTimeInput}
      onChange={handleCustomTimeChange}
      onClick={(e) => e.stopPropagation()}
      placeholder="0-20"
      className="w-full bg-transparent outline-none"
      autoFocus
    />
  ) : (
    <span>{prepTime} minutes</span>
  )}
  <ChevronDown
    className={cn(
      "h-4 w-4 text-[var(--pp-text-muted)] transition-transform",
      dropdownOpen && "rotate-180"
    )}
  />
</button>
```

**Step 4: Update dropdown options**

Replace the dropdown menu items (around line 228-245):

```typescript
{PREP_TIME_OPTIONS.map((time) => (
  <li key={time}>
    <button
      type="button"
      role="option"
      aria-selected={time === 'Custom' ? isCustomTime : prepTime === time}
      onClick={() => handlePrepTimeSelect(time)}
      className={cn(
        "w-full px-4 py-2 text-left text-sm",
        "transition-colors hover:bg-[var(--pp-bg-subtle)]",
        (time === 'Custom' ? isCustomTime : prepTime === time) &&
          "bg-[var(--pp-accent)]/10 font-medium text-[var(--pp-accent)]"
      )}
    >
      {time === 'Custom' ? 'Custom' : `${time} minutes`}
    </button>
  </li>
))}
```

**Step 5: Commit**

```bash
git add frontend/src/components/ui/drill-modal.tsx
git commit -m "feat: add custom prep time option to DrillModal dropdown"
```

---

## Task 7: Add Interview Context Input Fields to DrillModal

**Files:**
- Modify: `frontend/src/components/ui/drill-modal.tsx:175-182`

**Step 1: Add interview context inputs before prep time selector**

Insert after the description paragraph and before the prep time selector:

```typescript
{/* Interview Context (optional) */}
{showInterviewContext && (
  <div className="mb-6 space-y-3">
    <label className="text-sm font-medium text-[var(--pp-text)]">
      Interview Context <span className="text-[var(--pp-text-muted)] font-normal">(optional)</span>
    </label>
    <div className="space-y-2">
      <input
        type="text"
        value={interviewerRole}
        onChange={(e) => setInterviewerRole(e.target.value.split(' ').slice(0, 5).join(' '))}
        placeholder="Interviewer role (e.g., Senior PM)"
        maxLength={50}
        className={cn(
          "w-full rounded-xl border border-[var(--pp-border)] bg-[var(--pp-bg)]",
          "px-4 py-3 text-sm",
          "transition-colors placeholder:text-[var(--pp-text-muted)]",
          "focus:border-[var(--pp-accent)] focus:outline-none focus:ring-2 focus:ring-[var(--pp-accent)]/20"
        )}
      />
      <input
        type="text"
        value={interviewingFor}
        onChange={(e) => setInterviewingFor(e.target.value.split(' ').slice(0, 5).join(' '))}
        placeholder="Interviewing for (e.g., Tech PM role)"
        maxLength={50}
        className={cn(
          "w-full rounded-xl border border-[var(--pp-border)] bg-[var(--pp-bg)]",
          "px-4 py-3 text-sm",
          "transition-colors placeholder:text-[var(--pp-text-muted)]",
          "focus:border-[var(--pp-accent)] focus:outline-none focus:ring-2 focus:ring-[var(--pp-accent)]/20"
        )}
      />
    </div>
  </div>
)}
```

**Step 2: Commit**

```bash
git add frontend/src/components/ui/drill-modal.tsx
git commit -m "feat: add interview context input fields to DrillModal"
```

---

## Task 8: Remove Questions from Modal in Category Page

**Files:**
- Modify: `frontend/src/app/app/drills/job-interview/[category]/page.tsx:194-220`

**Step 1: Update handleStart signature**

```typescript
const handleStart = async (prepTimeMinutes: number, interviewerRole?: string, interviewingFor?: string) => {
  if (!selectedScenario) return;

  // Navigate to prepare page with drill config and context
  const params = new URLSearchParams({
    type: "interview",
    id: selectedScenario.id,
    prepTime: prepTimeMinutes.toString(),
  });

  if (interviewerRole) {
    params.set("interviewerRole", interviewerRole);
  }
  if (interviewingFor) {
    params.set("interviewingFor", interviewingFor);
  }

  router.push(`/app/drills/prepare?${params.toString()}`);
};
```

**Step 2: Remove children from DrillModal and add showInterviewContext**

Replace the DrillModal usage:

```typescript
<DrillModal
  isOpen={isModalOpen}
  onClose={handleCloseModal}
  onStart={handleStart}
  title={selectedScenario?.title ?? ""}
  subtitle={categoryInfo.name}
  badges={
    selectedScenario
      ? [{ label: `${selectedScenario.questionCount} questions` }]
      : []
  }
  description={selectedScenario?.description ?? ""}
  showInterviewContext
/>
```

**Step 3: Remove the questionsList styles import if unused**

Remove the questions list related CSS classes from `scenarioList.module.css` if they exist and are no longer needed.

**Step 4: Commit**

```bash
git add frontend/src/app/app/drills/job-interview/[category]/page.tsx
git commit -m "feat: remove questions from modal, add interview context support"
```

---

## Task 9: Update Prepare Page to Handle Context and Tweak Questions

**Files:**
- Modify: `frontend/src/app/app/drills/prepare/page.tsx:40-96`

**Step 1: Add imports and state for context**

Add import at top:

```typescript
import { tweakInterviewQuestions } from "@/lib/services/api";
```

Add state after existing state declarations:

```typescript
const [tweakedScenario, setTweakedScenario] = useState<InterviewScenario | null>(null);

// URL params - add context
const interviewerRole = searchParams.get("interviewerRole") || undefined;
const interviewingFor = searchParams.get("interviewingFor") || undefined;
```

**Step 2: Add effect to tweak questions on load**

Add after the drill data loading effect:

```typescript
// Tweak questions based on context
useEffect(() => {
  if (type !== "interview" || !scenario) return;
  if (!interviewerRole && !interviewingFor) {
    setTweakedScenario(scenario);
    return;
  }

  const tweak = async () => {
    try {
      const result = await tweakInterviewQuestions({
        questions: scenario.questions,
        interviewerRole,
        interviewingFor,
      });
      setTweakedScenario({
        ...scenario,
        questions: result.questions,
      });
    } catch {
      // Fallback to original questions
      setTweakedScenario(scenario);
    }
  };

  tweak();
}, [type, scenario, interviewerRole, interviewingFor]);
```

**Step 3: Update formatQuestionsAsContent usage**

Replace `scenario` with `tweakedScenario` where questions are displayed:

```typescript
{type === "interview" && tweakedScenario ? (
  <div className={styles.contentScroll}>
    <pre className={styles.contentText}>{formatQuestionsAsContent(tweakedScenario)}</pre>
  </div>
) : scenario ? (
  // ... existing DECA handling
) : null}
```

**Step 4: Commit**

```bash
git add frontend/src/app/app/drills/prepare/page.tsx
git commit -m "feat: tweak interview questions based on context on prep page"
```

---

## Task 10: Add Auto-Redirect When Timer Hits Zero

**Files:**
- Modify: `frontend/src/app/app/drills/prepare/page.tsx:98-124`

**Step 1: Add effect to auto-redirect on timer completion**

Add after the timer logic effect:

```typescript
// Auto-redirect when timer finishes
useEffect(() => {
  if (!isFinished) return;

  // Small delay to show "Time's up!" before redirect
  const redirectTimeout = setTimeout(() => {
    handleContinue();
  }, 1000);

  return () => clearTimeout(redirectTimeout);
}, [isFinished, handleContinue]);
```

**Step 2: Commit**

```bash
git add frontend/src/app/app/drills/prepare/page.tsx
git commit -m "feat: auto-redirect to camera when prep timer hits zero"
```

---

## Task 11: Pass Interview Context to Draft Storage

**Files:**
- Modify: `frontend/src/app/app/drills/prepare/page.tsx:160-171`

**Step 1: Update handleContinue to pass context to saveDraft**

Update the interview section of handleContinue:

```typescript
// For interview, use formatted questions with context
if (type === "interview" && tweakedScenario) {
  const content = formatQuestionsAsContent(tweakedScenario);
  const draft = saveDraft({
    mode: "jobInterviewPrep",
    subject: content,
    targetDurationSeconds: 10 * 60,
    interviewCluster: tweakedScenario.category as InterviewCluster,
    interviewerRole,
    interviewingFor,
  });

  router.push(`/app/self-practice/session?draftId=${draft.draftId}`);
}
```

**Step 2: Add InterviewCluster import if needed**

```typescript
import type { DecaRoleplay, InterviewScenario, InterviewCluster } from "@/lib/types/drills";
```

**Step 3: Commit**

```bash
git add frontend/src/app/app/drills/prepare/page.tsx
git commit -m "feat: pass interview context through draft to session"
```

---

## Task 12: Update Coach Endpoint to Use Interview Context

**Files:**
- Modify: `backend/src/routes/coach.ts:33-53`
- Modify: `backend/src/prompts/interview/core.ts`

**Step 1: Add context fields to CoachNotesRequestSchema**

Update the schema:

```typescript
export const CoachNotesRequestSchema = z.object({
  sessionId: z.string(),
  transcript: z.string().max(MAX_TRANSCRIPT_LENGTH, `Transcript exceeds maximum length of ${MAX_TRANSCRIPT_LENGTH} characters`),
  durationSeconds: z.number(),
  mode: z.enum(['jobInterviewPrep', 'classPresentation', 'publicSpeaking', 'deca']).optional(),
  decaCluster: z.enum(['marketing', 'finance', 'hospitalityTourism', 'businessManagementAdmin', 'entrepreneurship']).optional(),
  interviewCluster: z.enum(['general', 'finance', 'consulting', 'technical']).optional(),
  interviewerRole: z.string().max(50).optional(),
  interviewingFor: z.string().max(50).optional(),
  speechStats: z.object({
    wordCount: z.number(),
    fillerWordCount: z.number(),
    weakLanguageCount: z.number(),
    averageWPM: z.number(),
  }).optional(),
  postureStats: z.object({
    goodSeconds: z.number(),
    armsCrossedSeconds: z.number(),
    handsHiddenSeconds: z.number(),
    slouchingSeconds: z.number(),
  }).optional(),
  subject: z.string().optional(),
});
```

**Step 2: Update context building in coach route**

After extracting from parsed.data (around line 82), add context:

```typescript
const { sessionId, transcript, durationSeconds, speechStats, postureStats, subject, mode, decaCluster, interviewCluster, interviewerRole, interviewingFor } = parsed.data;

// ... existing context parts building ...

// Add interview context if provided
if (interviewerRole) {
  contextParts.push(`Interviewer role: ${interviewerRole}`);
}
if (interviewingFor) {
  contextParts.push(`Interviewing for: ${interviewingFor}`);
}
```

**Step 3: Update interview core prompt**

In `backend/src/prompts/interview/core.ts`, add section after line 127:

```typescript
## Interview Context Personalization

When interview context is provided (interviewer role and/or position interviewing for):
- Tailor feedback to be more relevant to the specific role/industry
- Reference the context when suggesting improvements
- E.g., "For a PM role, emphasize cross-functional collaboration"
- E.g., "Since you're interviewing with a Senior Manager, add more strategic framing"

If no context is provided, give general interview coaching.`;
```

**Step 4: Commit**

```bash
git add backend/src/routes/coach.ts backend/src/prompts/interview/core.ts
git commit -m "feat: use interview context in coach feedback"
```

---

## Task 13: Update Frontend Coach Call to Pass Context

**Files:**
- Modify: `frontend/src/lib/services/api.ts` (coach notes function)

**Step 1: Find and update the coach notes request function**

Add interviewerRole and interviewingFor to the request parameters and body:

```typescript
export interface CoachNotesRequest {
  sessionId: string;
  transcript: string;
  durationSeconds: number;
  mode?: string;
  decaCluster?: string;
  interviewCluster?: string;
  interviewerRole?: string;
  interviewingFor?: string;
  speechStats?: {
    wordCount: number;
    fillerWordCount: number;
    weakLanguageCount: number;
    averageWPM: number;
  };
  postureStats?: {
    goodSeconds: number;
    armsCrossedSeconds: number;
    handsHiddenSeconds: number;
    slouchingSeconds: number;
  };
  subject?: string;
}
```

**Step 2: Commit**

```bash
git add frontend/src/lib/services/api.ts
git commit -m "feat: add interview context to coach notes request"
```

---

## Task 14: Wire Context from Session to Coach Call

**Files:**
- Check session page that calls coach notes and ensure it reads context from draft

This task requires finding where coach notes are called and ensuring the interviewerRole and interviewingFor from the draft are passed through. The exact file depends on the session/transcript page implementation.

**Step 1: Find coach notes call location**

Search for where `coach-notes` API is called in the frontend.

**Step 2: Pass context from draft/session**

Ensure the draft's `interviewerRole` and `interviewingFor` are included in the coach notes request.

**Step 3: Commit**

```bash
git add <files>
git commit -m "feat: pass interview context from session to coach"
```

---

## Task 15: Test End-to-End Flow

**Step 1: Start dev servers**

```bash
./scripts/dev
```

**Step 2: Test modal changes**

1. Navigate to `/app/drills/job-interview/general`
2. Click on a scenario
3. Verify: Questions are NOT shown in modal
4. Verify: Two optional context inputs appear
5. Verify: Prep time dropdown has "Custom" option
6. Select "Custom", verify input field appears, enter "7"

**Step 3: Test prep page flow**

1. Fill in context: "Senior PM", "Tech startup"
2. Click "Start Practice"
3. Verify: Questions shown on prep page (potentially tweaked)
4. Let timer run to 0
5. Verify: Auto-redirects to camera page

**Step 4: Test coach feedback**

1. Complete a short practice session
2. Verify: Coach feedback references the interview context if provided

---

## Summary of Files Modified

| File | Changes |
|------|---------|
| `frontend/src/lib/types/practice.ts` | Add interviewerRole, interviewingFor to SelfPracticeDraft |
| `frontend/src/lib/storage/draftStorage.ts` | Accept context in saveDraft |
| `backend/src/routes/interviewQuestions.ts` | NEW - Question tweaking endpoint |
| `backend/src/routes/index.ts` | Register new route |
| `frontend/src/lib/services/api.ts` | Add tweakInterviewQuestions, update coach request |
| `frontend/src/components/ui/drill-modal.tsx` | Custom time, context inputs, updated onStart |
| `frontend/src/app/app/drills/job-interview/[category]/page.tsx` | Remove questions, pass context |
| `frontend/src/app/app/drills/prepare/page.tsx` | Tweak questions, auto-redirect, pass context |
| `backend/src/routes/coach.ts` | Accept and use interview context |
| `backend/src/prompts/interview/core.ts` | Add context personalization section |
