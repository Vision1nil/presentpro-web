# Interview Drills Real-Time Mode Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Add a "Real-Time" interview drill mode that presents questions one at a time during recording, alongside the existing "Prep Time" mode.

**Architecture:** The feature extends the existing interview drills system by adding a `mode` field to scenarios, tabs to the category page for mode selection, and a question modal overlay system to the session page. Question timing data is tracked and stored for coach feedback.

**Tech Stack:** Next.js 14 (App Router), TypeScript, Framer Motion, Supabase (Postgres)

---

## Task 1: Update Type Definitions

**Files:**
- Modify: `frontend/src/lib/types/drills.ts`

**Step 1: Add ScenarioMode type and update QuestionType**

Add `ScenarioMode` type and update `QuestionType` to include the new question types from the question bank:

```typescript
// Add after line 98 (after existing QuestionType definition)
/**
 * Scenario mode - prep time vs real-time
 */
export type ScenarioMode = 'prep-time' | 'real-time';
```

Update `QuestionType` (replace lines 94-98):
```typescript
/**
 * Types of interview questions
 */
export type QuestionType =
  | 'behavioral'
  | 'technical'
  | 'motivational'
  | 'situational'
  | 'general';
```

**Step 2: Update InterviewScenario interface**

Update the `InterviewScenario` interface (lines 111-118) to include mode:

```typescript
/**
 * An interview practice scenario
 */
export interface InterviewScenario {
  id: string;
  category: InterviewCategory;
  mode: ScenarioMode;
  title: string;
  description: string;
  questionCount: 3 | 5 | 7;
  questions: InterviewQuestion[];
}
```

**Step 3: Add QuestionTiming types for real-time mode**

Add after the `InterviewScenario` interface:

```typescript
/**
 * Timing data for a single question in real-time mode
 */
export interface QuestionTiming {
  questionNumber: number;
  questionText: string;
  questionType: QuestionType;
  startTime: number;      // seconds into session
  endTime: number;        // when user clicked "Next" or session ended
  durationSeconds: number;
}

/**
 * Session data specific to real-time interview drills
 */
export interface RealTimeSessionData {
  mode: 'real-time';
  questionTimings: QuestionTiming[];
  totalQuestions: number;
}
```

**Step 4: Commit**

```bash
git add frontend/src/lib/types/drills.ts
git commit -m "feat(drills): add ScenarioMode type and QuestionTiming interfaces

- Add ScenarioMode type for prep-time vs real-time scenarios
- Update QuestionType to include motivational and general
- Add QuestionTiming and RealTimeSessionData interfaces for tracking

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>"
```

---

## Task 2: Create New Interview Scenarios Data File

**Files:**
- Replace: `frontend/src/lib/data/interview-scenarios.ts`

**Step 1: Create the new scenarios file**

Create a completely new `interview-scenarios.ts` with 96 scenarios (24 per category × 4 categories, split into 12 prep-time and 12 real-time each). The questions are sourced from `docs/interview_llm/morequestions.md` with company-specific names removed.

The file should:
1. Import the updated types from `drills.ts`
2. Export `INTERVIEW_SCENARIOS` array with all 96 scenarios
3. Each scenario has a `mode` field (`'prep-time'` or `'real-time'`)
4. Update helper functions to filter by mode

Key structure for each scenario:
```typescript
{
  id: 'consulting-prep-1',
  category: 'consulting',
  mode: 'prep-time',
  title: 'Leadership Experience',
  description: 'Practice demonstrating leadership through adversity...',
  questionCount: 3,
  questions: [
    {
      text: 'Tell me about a time when you led a team through a difficult situation...',
      type: 'behavioral',
    },
    // ...
  ],
}
```

Reformatting examples:
- "Why McKinsey specifically?" → "Why this firm specifically?"
- "Why Goldman Sachs over other bulge bracket banks?" → "Why this firm over competitors?"
- "Why do you want to work at Google?" → "Why do you want to work at this company?"

**Step 2: Update helper functions**

Add/update these helper functions:

```typescript
/**
 * Get all scenarios for a specific category and mode
 */
export function getScenariosByCategoryAndMode(
  category: InterviewCategory,
  mode: ScenarioMode
): InterviewScenario[] {
  return INTERVIEW_SCENARIOS.filter(
    scenario => scenario.category === category && scenario.mode === mode
  );
}

/**
 * Get scenario counts by mode for a category
 */
export function getScenarioCountsByMode(category: InterviewCategory): {
  prepTime: number;
  realTime: number;
} {
  const scenarios = INTERVIEW_SCENARIOS.filter(s => s.category === category);
  return {
    prepTime: scenarios.filter(s => s.mode === 'prep-time').length,
    realTime: scenarios.filter(s => s.mode === 'real-time').length,
  };
}

/**
 * Search scenarios by query string, filtered by category and optionally mode
 */
export function searchScenarios(
  query: string,
  category?: InterviewCategory,
  mode?: ScenarioMode
): InterviewScenario[] {
  const normalizedQuery = query.toLowerCase().trim();

  return INTERVIEW_SCENARIOS.filter(scenario => {
    // Filter by category if specified
    if (category && scenario.category !== category) return false;
    // Filter by mode if specified
    if (mode && scenario.mode !== mode) return false;

    if (!normalizedQuery) return true;

    // Check title and description
    if (
      scenario.title.toLowerCase().includes(normalizedQuery) ||
      scenario.description.toLowerCase().includes(normalizedQuery)
    ) {
      return true;
    }

    // Check question texts
    return scenario.questions.some(question =>
      question.text.toLowerCase().includes(normalizedQuery)
    );
  });
}
```

**Step 3: Commit**

```bash
git add frontend/src/lib/data/interview-scenarios.ts
git commit -m "feat(drills): add 96 interview scenarios with prep-time/real-time modes

- 24 scenarios per category (consulting, finance, technology, general)
- 12 prep-time + 12 real-time scenarios per category
- Questions sourced from comprehensive interview question bank
- Company-specific names removed for generic use
- Updated helper functions to filter by mode

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>"
```

---

## Task 3: Add Mode Tabs to Category Page

**Files:**
- Modify: `frontend/src/app/app/drills/job-interview/[category]/page.tsx`
- Modify: `frontend/src/app/app/drills/job-interview/[category]/scenarioList.module.css`

**Step 1: Update imports and add mode state**

Update imports and add mode state to `page.tsx`:

```typescript
import { useState, useMemo } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
// ... existing imports ...
import { getScenariosByCategoryAndMode, getScenarioCountsByMode, searchScenarios } from "@/lib/data/interview-scenarios";
import { InterviewScenario, InterviewCategory, ScenarioMode } from "@/lib/types/drills";
```

Add mode state inside the component:

```typescript
const searchParams = useSearchParams();

// Get mode from URL or default to prep-time
const modeParam = searchParams.get('mode') as ScenarioMode | null;
const [selectedMode, setSelectedMode] = useState<ScenarioMode>(
  modeParam === 'real-time' ? 'real-time' : 'prep-time'
);

// Get scenario counts for tabs
const scenarioCounts = useMemo(() => getScenarioCountsByMode(categoryId), [categoryId]);
```

**Step 2: Update scenarios filtering**

Update the scenarios memo to use mode:

```typescript
// Get scenarios, filtered by mode and optionally search
const scenarios = useMemo(() => {
  if (searchQuery.trim()) {
    return searchScenarios(searchQuery, categoryId, selectedMode);
  }
  return getScenariosByCategoryAndMode(categoryId, selectedMode);
}, [categoryId, selectedMode, searchQuery]);
```

**Step 3: Add mode switch handler**

```typescript
const handleModeChange = (mode: ScenarioMode) => {
  setSelectedMode(mode);
  // Update URL without navigation
  const params = new URLSearchParams(window.location.search);
  params.set('mode', mode);
  window.history.replaceState({}, '', `${window.location.pathname}?${params.toString()}`);
};
```

**Step 4: Add tabs UI before search section**

Add after the header and before the search section:

```typescript
<div className={styles.modeTabs}>
  <button
    className={`${styles.modeTab} ${selectedMode === 'prep-time' ? styles.modeTabActive : ''}`}
    onClick={() => handleModeChange('prep-time')}
  >
    Prep Time ({scenarioCounts.prepTime})
  </button>
  <button
    className={`${styles.modeTab} ${selectedMode === 'real-time' ? styles.modeTabActive : ''}`}
    onClick={() => handleModeChange('real-time')}
  >
    Real-Time ({scenarioCounts.realTime})
  </button>
</div>
```

**Step 5: Update handleStart to pass mode**

Update the `handleStart` function to include mode:

```typescript
const handleStart = (prepTimeMinutes: number, interviewerRole?: string, interviewingFor?: string) => {
  if (!selectedScenario) return;

  // Real-time mode skips prep page, goes directly to session
  if (selectedScenario.mode === 'real-time') {
    // Navigate directly to session page
    const params = new URLSearchParams({
      type: 'interview',
      id: selectedScenario.id,
      mode: 'real-time',
    });
    if (interviewerRole) params.set('interviewerRole', interviewerRole);
    if (interviewingFor) params.set('interviewingFor', interviewingFor);
    router.push(`/app/self-practice/session?${params.toString()}`);
    return;
  }

  // Prep-time mode goes to prepare page
  const params = new URLSearchParams({
    type: 'interview',
    id: selectedScenario.id,
    prepTime: prepTimeMinutes.toString(),
  });
  if (interviewerRole) params.set('interviewerRole', interviewerRole);
  if (interviewingFor) params.set('interviewingFor', interviewingFor);
  router.push(`/app/drills/prepare?${params.toString()}`);
};
```

**Step 6: Pass mode to DrillModal**

Update the DrillModal props:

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
  isRealTimeMode={selectedScenario?.mode === 'real-time'}
/>
```

**Step 7: Add CSS for tabs**

Add to `scenarioList.module.css`:

```css
/* Mode Tabs */
.modeTabs {
  display: flex;
  gap: 8px;
  margin-bottom: 24px;
  padding: 4px;
  background: var(--pp-bg-subtle);
  border-radius: var(--pp-radius);
  width: fit-content;
}

.modeTab {
  padding: 10px 20px;
  border: none;
  background: transparent;
  border-radius: calc(var(--pp-radius) - 4px);
  font-size: 14px;
  font-weight: 600;
  color: var(--pp-text-muted);
  cursor: pointer;
  transition: all 0.2s ease;
}

.modeTab:hover {
  color: var(--pp-text);
}

.modeTabActive {
  background: var(--pp-surface);
  color: var(--pp-text);
  box-shadow: var(--pp-shadow-soft);
}
```

**Step 8: Commit**

```bash
git add frontend/src/app/app/drills/job-interview/[category]/page.tsx frontend/src/app/app/drills/job-interview/[category]/scenarioList.module.css
git commit -m "feat(drills): add Prep Time / Real-Time mode tabs to category page

- Add tab switcher for prep-time vs real-time scenarios
- Update URL with mode query param
- Real-time mode skips prep page, goes directly to session
- Update scenario filtering to respect selected mode

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>"
```

---

## Task 4: Update DrillModal for Real-Time Mode

**Files:**
- Modify: `frontend/src/components/ui/drill-modal.tsx`

**Step 1: Add isRealTimeMode prop**

Update the interface:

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
  showInterviewContext?: boolean;
  isRealTimeMode?: boolean; // NEW
}
```

**Step 2: Update component to conditionally hide prep time selector**

Destructure the new prop:

```typescript
export function DrillModal({
  isOpen,
  onClose,
  onStart,
  title,
  subtitle,
  badges,
  description,
  children,
  showInterviewContext,
  isRealTimeMode,
}: DrillModalProps) {
```

**Step 3: Update handleStart for real-time mode**

```typescript
const handleStart = useCallback(() => {
  // For real-time mode, prepTime is 0 (skipped)
  const effectivePrepTime = isRealTimeMode ? 0 : (prepTime ?? 0);
  onStart(effectivePrepTime, interviewerRole || undefined, interviewingFor || undefined);
}, [onStart, prepTime, interviewerRole, interviewingFor, isRealTimeMode]);
```

**Step 4: Conditionally render prep time selector and add real-time note**

Replace the prep time selector section with conditional rendering:

```typescript
{/* Prep Time Selector - only show for prep-time mode */}
{!isRealTimeMode && (
  <div className="mb-6">
    {/* ... existing prep time selector code ... */}
  </div>
)}

{/* Real-Time Mode Info */}
{isRealTimeMode && (
  <div className="mb-6 rounded-xl border border-[var(--pp-border)] bg-[var(--pp-bg)] p-4">
    <p className="text-sm text-[var(--pp-text-muted)]">
      <span className="font-medium text-[var(--pp-text)]">Real-Time Mode:</span>{' '}
      Questions will appear one at a time during your recording. Each question shows briefly, then you respond before moving to the next.
    </p>
  </div>
)}
```

**Step 5: Commit**

```bash
git add frontend/src/components/ui/drill-modal.tsx
git commit -m "feat(drills): update DrillModal for real-time mode

- Add isRealTimeMode prop
- Hide prep time selector for real-time scenarios
- Show info note explaining real-time mode behavior
- Pass prepTime=0 for real-time mode

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>"
```

---

## Task 5: Create Question Modal Component

**Files:**
- Create: `frontend/src/components/ui/question-modal.tsx`
- Create: `frontend/src/components/ui/question-modal.module.css`

**Step 1: Create the question modal component**

```typescript
"use client";

import { useEffect, useState, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import styles from "./question-modal.module.css";

export interface QuestionModalProps {
  question: string;
  isVisible: boolean;
  onDismiss: () => void;
  autoHideDuration?: number; // in seconds, calculated from question length
}

function calculateAutoHideDuration(questionLength: number): number {
  if (questionLength < 100) return 10;
  if (questionLength <= 200) return 15;
  return 20;
}

export function QuestionModal({
  question,
  isVisible,
  onDismiss,
  autoHideDuration,
}: QuestionModalProps) {
  const [timeRemaining, setTimeRemaining] = useState<number | null>(null);

  const duration = autoHideDuration ?? calculateAutoHideDuration(question.length);

  // Start countdown when modal becomes visible
  useEffect(() => {
    if (!isVisible) {
      setTimeRemaining(null);
      return;
    }

    setTimeRemaining(duration);

    const timer = setInterval(() => {
      setTimeRemaining(prev => {
        if (prev === null || prev <= 1) {
          clearInterval(timer);
          onDismiss();
          return null;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [isVisible, duration, onDismiss]);

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          className={styles.container}
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -20 }}
          transition={{ duration: 0.2 }}
        >
          <div className={styles.content}>
            <p className={styles.questionText}>&ldquo;{question}&rdquo;</p>
            <div className={styles.footer}>
              {timeRemaining !== null && (
                <span className={styles.timer}>
                  Auto-hiding in {timeRemaining}s
                </span>
              )}
              <button
                className={styles.dismissBtn}
                onClick={onDismiss}
              >
                <Check size={16} />
                Got it
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export default QuestionModal;
```

**Step 2: Create the CSS module**

```css
.container {
  position: absolute;
  top: 16px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 20;
  width: calc(100% - 32px);
  max-width: 700px;
}

.content {
  background: rgba(0, 0, 0, 0.85);
  backdrop-filter: blur(12px);
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: var(--pp-radius);
  padding: 20px 24px;
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.4);
}

.questionText {
  font-size: 16px;
  line-height: 1.6;
  color: rgba(255, 255, 255, 0.95);
  margin: 0 0 16px 0;
  font-style: italic;
}

.footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

.timer {
  font-size: 13px;
  color: rgba(255, 255, 255, 0.5);
}

.dismissBtn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 16px;
  border: none;
  border-radius: 999px;
  background: var(--pp-accent);
  color: white;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: transform 0.2s ease, box-shadow 0.2s ease;
}

.dismissBtn:hover {
  transform: translateY(-1px);
  box-shadow: 0 4px 12px rgba(116, 192, 68, 0.4);
}

@media (max-width: 768px) {
  .container {
    top: 12px;
    width: calc(100% - 24px);
  }

  .content {
    padding: 16px 20px;
  }

  .questionText {
    font-size: 14px;
  }
}
```

**Step 3: Commit**

```bash
git add frontend/src/components/ui/question-modal.tsx frontend/src/components/ui/question-modal.module.css
git commit -m "feat(drills): create QuestionModal component for real-time mode

- Auto-dismiss based on question length (10/15/20 seconds)
- User can dismiss early with 'Got it' button
- Animated entrance/exit with Framer Motion
- Shows countdown timer

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>"
```

---

## Task 6: Update Session Page for Real-Time Mode

**Files:**
- Modify: `frontend/src/app/app/self-practice/session/page.tsx`
- Modify: `frontend/src/app/app/self-practice/session/session.module.css`

**Step 1: Add imports and state for real-time mode**

Add imports:

```typescript
import { QuestionModal } from "@/components/ui/question-modal";
import { getScenarioById } from "@/lib/data/interview-scenarios";
import type { InterviewScenario, QuestionTiming, QuestionType } from "@/lib/types/drills";
```

Add state inside the component:

```typescript
// Real-time mode state
const [isRealTimeMode, setIsRealTimeMode] = useState(false);
const [realTimeScenario, setRealTimeScenario] = useState<InterviewScenario | null>(null);
const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
const [isQuestionModalVisible, setIsQuestionModalVisible] = useState(false);
const [questionTimings, setQuestionTimings] = useState<QuestionTiming[]>([]);
const questionStartTimeRef = useRef<number>(0);
```

**Step 2: Initialize real-time mode from URL params**

In the initial useEffect that loads the draft, add real-time mode detection:

```typescript
useEffect(() => {
  const mode = searchParams.get("mode");
  const scenarioId = searchParams.get("id");

  if (mode === "real-time" && scenarioId) {
    const scenario = getScenarioById(scenarioId);
    if (scenario) {
      setIsRealTimeMode(true);
      setRealTimeScenario(scenario);
      // Create a draft for real-time mode
      // ... (create draft with scenario details)
    }
  }

  // ... existing draft loading logic
}, [draftIdParam, router, searchParams]);
```

**Step 3: Show first question when recording starts**

In the countdown effect, after starting the session:

```typescript
// In the countdown effect, when phase.remaining <= 0:
if (isRealTimeMode && realTimeScenario) {
  setCurrentQuestionIndex(0);
  setIsQuestionModalVisible(true);
  questionStartTimeRef.current = 0; // Start of session
}
```

**Step 4: Add question navigation handlers**

```typescript
const handleDismissQuestion = useCallback(() => {
  setIsQuestionModalVisible(false);
}, []);

const handleShowQuestion = useCallback(() => {
  setIsQuestionModalVisible(true);
}, []);

const handleNextQuestion = useCallback(() => {
  if (!realTimeScenario) return;

  // Record timing for current question
  const currentTime = sessionStartTimeRef.current
    ? Math.floor((Date.now() - sessionStartTimeRef.current) / 1000)
    : 0;

  const currentQuestion = realTimeScenario.questions[currentQuestionIndex];
  const timing: QuestionTiming = {
    questionNumber: currentQuestionIndex + 1,
    questionText: currentQuestion.text,
    questionType: currentQuestion.type,
    startTime: questionStartTimeRef.current,
    endTime: currentTime,
    durationSeconds: currentTime - questionStartTimeRef.current,
  };

  setQuestionTimings(prev => [...prev, timing]);

  // Move to next question
  const nextIndex = currentQuestionIndex + 1;
  if (nextIndex < realTimeScenario.questions.length) {
    setCurrentQuestionIndex(nextIndex);
    setIsQuestionModalVisible(true);
    questionStartTimeRef.current = currentTime;
  }
}, [currentQuestionIndex, realTimeScenario]);

const isLastQuestion = realTimeScenario
  ? currentQuestionIndex >= realTimeScenario.questions.length - 1
  : false;
```

**Step 5: Update handleEndSession to save question timings**

In `handleEndSession`, record the final question timing and include in session data:

```typescript
// Before saving session, record final question timing if in real-time mode
if (isRealTimeMode && realTimeScenario) {
  const currentTime = sessionStartTimeRef.current
    ? Math.floor((Date.now() - sessionStartTimeRef.current) / 1000)
    : 0;

  const currentQuestion = realTimeScenario.questions[currentQuestionIndex];
  const finalTiming: QuestionTiming = {
    questionNumber: currentQuestionIndex + 1,
    questionText: currentQuestion.text,
    questionType: currentQuestion.type,
    startTime: questionStartTimeRef.current,
    endTime: currentTime,
    durationSeconds: currentTime - questionStartTimeRef.current,
  };

  const allTimings = [...questionTimings, finalTiming];

  // Include in session save payload
  // ... pass allTimings to saveCompletedSession
}
```

**Step 6: Add beforeunload warning**

Update the existing beforeunload handler:

```typescript
const handleBeforeUnload = (e: BeforeUnloadEvent) => {
  if (phaseTypeRef.current === "running" || phaseTypeRef.current === "countdown") {
    e.preventDefault();
    e.returnValue = ''; // Required for Chrome
    return '';
  }

  cameraRef.current?.stop();
  speechRef.current?.reset();
  videoRecorderRef.current?.reset();
  clearDraft();
};
```

**Step 7: Update JSX to include real-time UI**

Add progress indicator to header (right side):

```typescript
{showSession && (
  <header className={styles.header}>
    <div className={styles.sessionInfo}>
      {/* ... existing status badge and topic label ... */}
    </div>

    <div className={styles.headerRight}>
      {/* Progress indicator for real-time mode */}
      {isRealTimeMode && realTimeScenario && phase.type === "running" && (
        <span className={styles.questionProgress}>
          Q{currentQuestionIndex + 1} of {realTimeScenario.questions.length}
        </span>
      )}
      <div className={styles.timer}>
        {/* ... existing timer ... */}
      </div>
    </div>
  </header>
)}
```

Add question modal inside video container:

```typescript
<div className={styles.videoContainer}>
  <video ref={videoRef} ... />

  {/* Question Modal for real-time mode */}
  {isRealTimeMode && realTimeScenario && phase.type === "running" && (
    <QuestionModal
      question={realTimeScenario.questions[currentQuestionIndex].text}
      isVisible={isQuestionModalVisible}
      onDismiss={handleDismissQuestion}
    />
  )}

  {/* ... countdown overlay ... */}
</div>
```

Update controls section for real-time mode:

```typescript
{showSession && (
  <div className={styles.controls}>
    {isRealTimeMode && phase.type === "running" && (
      <button
        className={styles.showQuestionBtn}
        onClick={handleShowQuestion}
      >
        Show Question
      </button>
    )}

    <button
      className={styles.endBtn}
      onClick={handleEndSession}
      disabled={phase.type !== "running"}
    >
      End Session
    </button>

    {isRealTimeMode && phase.type === "running" && (
      <button
        className={styles.nextQuestionBtn}
        onClick={handleNextQuestion}
        disabled={isLastQuestion}
      >
        {isLastQuestion ? "Final Question" : "Next Question →"}
      </button>
    )}
  </div>
)}
```

**Step 8: Add CSS for new elements**

Add to `session.module.css`:

```css
/* Header right section */
.headerRight {
  display: flex;
  align-items: center;
  gap: 20px;
}

/* Question progress indicator */
.questionProgress {
  font-size: 14px;
  font-weight: 700;
  color: rgba(255, 255, 255, 0.7);
  padding: 6px 12px;
  background: rgba(255, 255, 255, 0.1);
  border-radius: 999px;
}

/* Show Question button */
.showQuestionBtn {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 14px 24px;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.2);
  background: rgba(255, 255, 255, 0.1);
  font-weight: 700;
  font-size: 14px;
  color: white;
  cursor: pointer;
  transition: all 0.2s ease;
}

.showQuestionBtn:hover {
  background: rgba(255, 255, 255, 0.15);
  border-color: rgba(255, 255, 255, 0.3);
}

/* Next Question button */
.nextQuestionBtn {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 14px 24px;
  border-radius: 999px;
  border: none;
  background: var(--pp-accent);
  font-weight: 700;
  font-size: 14px;
  color: white;
  cursor: pointer;
  transition: all 0.2s ease;
}

.nextQuestionBtn:hover:not(:disabled) {
  transform: translateY(-1px);
  box-shadow: 0 8px 24px rgba(116, 192, 68, 0.4);
}

.nextQuestionBtn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
```

**Step 9: Commit**

```bash
git add frontend/src/app/app/self-practice/session/page.tsx frontend/src/app/app/self-practice/session/session.module.css
git commit -m "feat(drills): add real-time mode to session page

- Detect real-time mode from URL params
- Show question modal with auto-dismiss based on length
- Add Show Question / Next Question buttons
- Track question timings throughout session
- Add progress indicator (Q1 of 5)
- Add beforeunload warning during recording

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>"
```

---

## Task 7: Add Database Migration for Question Timings

**Files:**
- Create: `backend/supabase/migrations/20260203000000_add_question_timings.sql`

**Step 1: Create migration file**

```sql
-- Add question_timings column to practice_sessions
-- This stores timing data for real-time interview drill sessions

ALTER TABLE public.practice_sessions
ADD COLUMN IF NOT EXISTS question_timings jsonb DEFAULT NULL;

-- Add comment for documentation
COMMENT ON COLUMN public.practice_sessions.question_timings IS
  'JSON array of QuestionTiming objects for real-time interview drills. Contains questionNumber, questionText, questionType, startTime, endTime, durationSeconds for each question answered.';

-- Create index for sessions that have question timings (real-time mode)
CREATE INDEX IF NOT EXISTS idx_practice_sessions_has_question_timings
  ON public.practice_sessions ((question_timings IS NOT NULL))
  WHERE question_timings IS NOT NULL;
```

**Step 2: Commit**

```bash
git add backend/supabase/migrations/20260203000000_add_question_timings.sql
git commit -m "feat(db): add question_timings column to practice_sessions

- JSONB column for storing real-time mode question timing data
- Partial index for efficient queries on sessions with timing data

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>"
```

---

## Task 8: Update Backend Sessions Route

**Files:**
- Modify: `backend/src/routes/sessions.ts`

**Step 1: Update CreateSessionSchema to include question_timings**

```typescript
const QuestionTimingSchema = z.object({
  questionNumber: z.number().min(1),
  questionText: z.string().max(2000),
  questionType: z.enum(['behavioral', 'technical', 'motivational', 'situational', 'general']),
  startTime: z.number().min(0),
  endTime: z.number().min(0),
  durationSeconds: z.number().min(0),
});

const CreateSessionSchema = z.object({
  mode: z.string().min(1),
  durationSeconds: z.number().min(0),
  subject: z.string().optional(),
  decaCluster: z.string().optional(),
  interviewCluster: z.string().optional(),
  questionTimings: z.array(QuestionTimingSchema).max(10).optional(), // NEW
  speechStats: z.object({
    wordCount: z.number(),
    fillerWordCount: z.number(),
    avgWpm: z.number(),
  }).optional(),
});
```

**Step 2: Update insert to include question_timings**

In the POST route, add question_timings to the insert:

```typescript
const { mode, durationSeconds, subject, decaCluster, interviewCluster, questionTimings, speechStats } = parsed.data;

const { data, error } = await supabase
  .from('practice_sessions')
  .insert({
    user_id: userId,
    mode,
    duration_seconds: durationSeconds,
    subject,
    deca_cluster: decaCluster,
    interview_cluster: interviewCluster,
    question_timings: questionTimings ?? null, // NEW
    word_count: speechStats?.wordCount,
    filler_word_count: speechStats?.fillerWordCount,
    avg_wpm: speechStats?.avgWpm,
  })
  .select('id, created_at')
  .single();
```

**Step 3: Commit**

```bash
git add backend/src/routes/sessions.ts
git commit -m "feat(api): accept question_timings in session creation

- Add QuestionTimingSchema for validation
- Accept questionTimings array (max 10 questions)
- Store in question_timings JSONB column

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>"
```

---

## Task 9: Update Transcript Page to Show Question Timing Breakdown

**Files:**
- Modify: `frontend/src/app/app/self-practice/transcript/page.tsx`
- Modify: `frontend/src/app/app/self-practice/transcript/transcript.module.css`

**Step 1: Add state and types for question timings**

Add imports and state:

```typescript
import type { QuestionTiming } from "@/lib/types/drills";

// Add to component state
const [questionTimings, setQuestionTimings] = useState<QuestionTiming[] | null>(null);
```

**Step 2: Load question timings from database**

Add a function to load question timings:

```typescript
async function tryLoadQuestionTimings(sessionId: string): Promise<QuestionTiming[] | null> {
  try {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return null;

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return null;

    const { data, error } = await supabase
      .from("practice_sessions")
      .select("question_timings")
      .eq("id", sessionId)
      .eq("user_id", user.id)
      .single();

    if (error || !data) return null;
    return data.question_timings as QuestionTiming[] | null;
  } catch {
    return null;
  }
}
```

Load in useEffect:

```typescript
useEffect(() => {
  const loadQuestionTimings = async () => {
    if (!session || !isUuid(session.sessionId)) return;
    const timings = await tryLoadQuestionTimings(session.sessionId);
    setQuestionTimings(timings);
  };
  loadQuestionTimings();
}, [session]);
```

**Step 3: Add Question Breakdown card to JSX**

Add after the stats grid, before the transcript card:

```typescript
{/* Question Breakdown - only for real-time mode */}
{questionTimings && questionTimings.length > 0 && (
  <div className={styles.card} style={{ marginTop: 24 }}>
    <div className={styles.cardHeader}>
      <h2 className={styles.cardTitle}>
        <svg className={styles.cardTitleIcon} width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="10"/>
          <polyline points="12 6 12 12 16 14"/>
        </svg>
        Question Breakdown
      </h2>
    </div>
    <div className={styles.cardBody}>
      <div className={styles.timingBreakdown}>
        {questionTimings.map((timing, index) => {
          const maxDuration = Math.max(...questionTimings.map(t => t.durationSeconds));
          const percentage = (timing.durationSeconds / maxDuration) * 100;

          return (
            <div key={index} className={styles.timingRow}>
              <span className={styles.timingLabel}>Q{timing.questionNumber}</span>
              <div className={styles.timingBarContainer}>
                <div
                  className={styles.timingBar}
                  style={{ width: `${percentage}%` }}
                />
              </div>
              <span className={styles.timingValue}>
                {formatDuration(timing.durationSeconds)}
              </span>
            </div>
          );
        })}
      </div>
      <div className={styles.timingTotal}>
        Total: {formatDuration(questionTimings.reduce((sum, t) => sum + t.durationSeconds, 0))} / {formatDuration(session?.targetDurationSeconds ?? 0)}
      </div>
    </div>
  </div>
)}
```

**Step 4: Add CSS for timing breakdown**

Add to `transcript.module.css`:

```css
/* Question Timing Breakdown */
.timingBreakdown {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.timingRow {
  display: flex;
  align-items: center;
  gap: 12px;
}

.timingLabel {
  font-size: 14px;
  font-weight: 600;
  color: var(--pp-text-muted);
  min-width: 32px;
}

.timingBarContainer {
  flex: 1;
  height: 24px;
  background: var(--pp-bg-subtle);
  border-radius: 4px;
  overflow: hidden;
}

.timingBar {
  height: 100%;
  background: linear-gradient(90deg, var(--pp-accent), #5a9a35);
  border-radius: 4px;
  transition: width 0.3s ease;
}

.timingValue {
  font-size: 14px;
  font-weight: 600;
  color: var(--pp-text);
  min-width: 48px;
  text-align: right;
  font-variant-numeric: tabular-nums;
}

.timingTotal {
  margin-top: 16px;
  padding-top: 12px;
  border-top: 1px solid var(--pp-border);
  font-size: 14px;
  color: var(--pp-text-muted);
  text-align: right;
}
```

**Step 5: Commit**

```bash
git add frontend/src/app/app/self-practice/transcript/page.tsx frontend/src/app/app/self-practice/transcript/transcript.module.css
git commit -m "feat(transcript): add question timing breakdown for real-time mode

- Load question_timings from database
- Display visual bar chart of time per question
- Show total time vs target duration

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>"
```

---

## Task 10: Update Coach Notes Context with Question Timings

**Files:**
- Modify: `frontend/src/lib/services/api.ts`
- Modify: `backend/src/routes/coach.ts` (if exists, otherwise the relevant coach endpoint)

**Step 1: Update coach notes request to include question timings**

In the frontend API service, update the coach notes request to include timing data:

```typescript
// In api.ts, update the getCoachNotes function parameters and request body
export async function getCoachNotes(params: {
  sessionId: string;
  transcript: string;
  durationSeconds: number;
  targetDurationSeconds: number;
  subject?: string;
  mode: string;
  decaCluster?: string;
  interviewCluster?: string;
  interviewerRole?: string;
  interviewingFor?: string;
  speechStats?: { ... };
  postureStats?: { ... };
  questionTimings?: QuestionTiming[]; // NEW
}) {
  // ... include questionTimings in request body
}
```

**Step 2: Update coach prompt to use timing data**

The coach should receive context like:
```
Session Type: Real-Time Interview Drill (Consulting)
Questions answered: 3 of 5

Q1 (Behavioral): "Tell me about a time when you led a team..." - 2:45
Q2 (Technical): "Walk me through a DCF model..." - 1:12
Q3 (Situational): "How would you handle a difficult client..." - 3:33

[Transcript follows...]
```

**Step 3: Commit**

```bash
git add frontend/src/lib/services/api.ts
git commit -m "feat(coach): include question timings in coach notes context

- Pass questionTimings to coach notes API
- Coach can now provide feedback on time management per question

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>"
```

---

## Task 11: Add Helper Function for Getting Scenario by ID

**Files:**
- Modify: `frontend/src/lib/data/interview-scenarios.ts`

**Step 1: Add getScenarioById helper**

```typescript
/**
 * Get a scenario by its ID
 */
export function getScenarioById(id: string): InterviewScenario | undefined {
  return INTERVIEW_SCENARIOS.find(scenario => scenario.id === id);
}
```

**Step 2: Commit**

```bash
git add frontend/src/lib/data/interview-scenarios.ts
git commit -m "feat(drills): add getScenarioById helper function

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>"
```

---

## Task 12: Update Practice Types for Question Timings

**Files:**
- Modify: `frontend/src/lib/types/practice.ts`

**Step 1: Update CompletedSessionContext to include question timings**

Add to the `CompletedSessionContext` interface:

```typescript
export interface CompletedSessionContext {
  // ... existing fields ...
  questionTimings?: QuestionTiming[];
}
```

**Step 2: Commit**

```bash
git add frontend/src/lib/types/practice.ts
git commit -m "feat(types): add questionTimings to CompletedSessionContext

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>"
```

---

## Summary

This plan implements the Interview Drills Real-Time Mode feature in 12 tasks:

1. **Type definitions** - Add ScenarioMode and QuestionTiming types
2. **Scenarios data** - Replace 48 scenarios with 96 (prep-time + real-time)
3. **Category page** - Add mode tabs and mode-aware navigation
4. **DrillModal** - Conditional UI for real-time mode
5. **QuestionModal** - New component for displaying questions during recording
6. **Session page** - Real-time mode logic, question navigation, timing tracking
7. **Database migration** - Add question_timings JSONB column
8. **Backend route** - Accept question_timings in session creation
9. **Transcript page** - Display question timing breakdown
10. **Coach integration** - Include timing data in coach context
11. **Helper function** - Add getScenarioById
12. **Practice types** - Update CompletedSessionContext

Each task is self-contained and can be committed independently. Run the database migration (Task 7) in Supabase SQL Editor before deploying backend changes.
