# Interview Drills: Real-Time Mode Design

## Overview

Add a new "Real-Time" interview drill mode alongside the existing "Prep Time" mode. Real-Time mode presents questions one at a time during recording, simulating live interview pressure. Questions sourced from a comprehensive 480-question bank across 4 industries.

## Data Structure

### Updated Types

```typescript
type QuestionType = 'behavioral' | 'technical' | 'motivational' | 'situational' | 'general';
type ScenarioMode = 'prep-time' | 'real-time';

interface InterviewQuestion {
  text: string;
  type: QuestionType;  // stored but not shown to user
}

interface InterviewScenario {
  id: string;
  category: InterviewCategory;  // 'consulting' | 'finance' | 'technology' | 'general'
  mode: ScenarioMode;
  title: string;
  description: string;
  questionCount: 3 | 5 | 7;
  questions: InterviewQuestion[];
}
```

### Question Bank

- **Source:** `docs/interview_llm/morequestions.md`
- **Total:** 96 scenarios (24 per industry × 4 industries)
- **Per category:** 12 Prep Time + 12 Real-Time scenarios
- **Per mode:** 4 × 3-question, 4 × 5-question, 4 × 7-question scenarios
- **Reformatting:** Remove company-specific names (e.g., "Why McKinsey?" → "Why this firm specifically?")
- AI personalizes questions based on user-provided interviewer role and position

## Navigation & UI

### Category Page (`/app/drills/job-interview/[category]`)

Tabs at top of scenario list:

```
[Prep Time (12)]     [Real-Time (12)]
```

- Default to "Prep Time" tab
- URL query param: `?mode=prep-time` or `?mode=real-time`
- Search filters within selected tab
- Existing grouping by question count (3/5/7) preserved

### DrillModal Changes

For Real-Time scenarios:
- Hide prep time selector (no prep phase)
- Show note: "Questions will appear one at a time during recording"
- "Start Practice" goes directly to session page (skips prepare page)

## Real-Time Recording Experience

### Session Page Layout

```
┌─────────────────────────────────────────────────────────────┐
│  ● Recording · Consulting Interview              Q2 of 5   │
│  (left - existing)                        (right - new)    │
├─────────────────────────────────────────────────────────────┤
│ ┌─────────────────────────────────────────────────────────┐ │
│ │  "Tell me about a time when you led a team through a    │ │
│ │   difficult situation..."                               │ │
│ │                                        [Got it ✓]       │ │
│ └─────────────────────────────────────────────────────────┘ │
│                        ↑ modal (temporary)                  │
│               ┌─────────────────────┐                       │
│               │                     │                       │
│               │    CAMERA FEED      │         02:45 / 09:00 │
│               │                     │                       │
│               └─────────────────────┘                       │
│                                                             │
│    [Show Question]    [End Session]    [Next Question →]    │
└─────────────────────────────────────────────────────────────┘
```

### Question Modal Behavior

- Appears immediately when recording starts (after 5-second countdown)
- Auto-dismiss time based on question length:
  - Under 100 chars: 10 seconds
  - 100-200 chars: 15 seconds
  - Over 200 chars: 20 seconds
- User can dismiss early by clicking "Got it"
- Subtle backdrop, doesn't fully block camera view

### Button Behavior

- **Show Question:** Reopens modal with current question
- **End Session:** Ends recording (existing behavior)
- **Next Question:** Advances to next question, shows new modal. Disabled on final question, label changes to "Final Question"

### Progress Indicator

- Displayed in header right side: "Q2 of 5"
- Updates when question changes
- Question type NOT shown to user (stored internally)

## Question Timing Data

### Data Model

```typescript
interface QuestionTiming {
  questionNumber: number;
  questionText: string;
  questionType: QuestionType;
  startTime: number;      // seconds into session
  endTime: number;        // when user clicked "Next" or session ended
  durationSeconds: number;
}

interface RealTimeSessionData {
  mode: 'real-time';
  questionTimings: QuestionTiming[];
  totalQuestions: number;
}
```

### Storage

- Add `question_timings` JSONB column to `practice_sessions` table
- Only populated for real-time interview drills

### Transcript Page Display

```
Question Breakdown

Q1    ████████████████░░░░  2:45
Q2    ██████░░░░░░░░░░░░░░  1:12
Q3    ████████████████████  3:33

Total: 7:30 / 9:00
```

### Coach Chat Context

Include timing data for AI coach feedback:

```
Session Type: Real-Time Interview Drill (Consulting)
Questions answered: 3

Q1 (Behavioral): "Tell me about a time when you led a team..." - 2:45
Q2 (Technical): "Walk me through a DCF model..." - 1:12
Q3 (Situational): "How would you handle a difficult client..." - 3:33

[Transcript follows...]
```

## Session Flow

### Prep Time Mode (unchanged)

1. Select scenario → DrillModal with prep time selector
2. "Start Practice" → Prepare page with all questions visible
3. Timer countdown → "Continue to Practice"
4. Session page → Record continuous response
5. End → Transcript page

### Real-Time Mode (new)

1. Select scenario → DrillModal (no prep time selector)
2. "Start Practice" → Session page directly (skip prepare page)
3. 5-second countdown
4. Recording starts → First question modal appears
5. User answers, clicks "Next Question" to advance
6. Final question → "Next Question" disabled
7. "End Session" or time limit reached
8. Transcript page with timing breakdown

## Edge Cases

| Situation | Behavior |
|-----------|----------|
| Page refresh during recording | Show browser "Leave site?" warning. If confirmed, session lost. |
| User ends before all questions | Save partial data, show "X of Y questions answered" |
| User never dismisses modal | Auto-dismiss at calculated time, timer continues |
| User clicks "Show Question" repeatedly | Modal reopens each time, no penalty |
| Session time runs out mid-question | End session, save current question timing |

## URL Routing

- **Prep Time:** `/drills/prepare?type=interview&id=...&prepTime=...` → `/self-practice/session`
- **Real-Time:** `/self-practice/session?type=interview&id=...&mode=real-time` (skips prepare)

## Files to Modify

| File | Change |
|------|--------|
| `frontend/src/lib/data/interview-scenarios.ts` | Replace with 96 reformatted scenarios |
| `frontend/src/lib/types/drills.ts` | Add `ScenarioMode`, update types |
| `frontend/src/app/app/drills/job-interview/[category]/page.tsx` | Add mode tabs |
| `frontend/src/components/ui/drill-modal.tsx` | Conditional UI for real-time mode |
| `frontend/src/app/app/self-practice/session/page.tsx` | Question modal, buttons, timing, beforeunload |
| `frontend/src/app/app/self-practice/session/session.module.css` | New component styles |
| `frontend/src/app/app/self-practice/transcript/page.tsx` | Timing breakdown display |
| `backend/src/routes/sessions.ts` | Accept `question_timings` field |
| `backend/supabase/migrations/` | Add `question_timings` column |

## Files Unchanged

- `/drills/prepare` page (Prep Time uses as-is, Real-Time skips)
- Coach chat backend (already accepts context)
