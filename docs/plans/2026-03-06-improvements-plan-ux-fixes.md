# Improvements Plan UX Fixes Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Fix the improvements plan flow so "Create New Plan" reliably creates a fresh plan, the loading copy matches actual behavior, and the plan page keeps the chat UI stable while the AI is generating.

**Architecture:** Keep the current improvements analysis and plan-chat architecture, but tighten the contract between frontend and backend. The backend will treat `createNew` plan requests as fresh generations that should avoid repeating the most recent opening plan, while the frontend will stop replacing the full page with a blocking loading state after initialization and will render in-chat generation states instead.

**Tech Stack:** Next.js App Router, React 19, CSS Modules, Express, Jest, TypeScript

---

### Task 1: Add backend regression coverage for create-new plan generation

**Files:**
- Modify: `backend/src/routes/__tests__/improvements.test.ts`
- Modify: `backend/src/routes/improvements.ts`

**Step 1: Write the failing test**

Add a `POST /v1/improvements/chat` test for `chatType: 'plan'` with `createNew: true` where a previous `plan_chat` exists. Assert that:
- the request returns `200`
- a new chat is inserted
- the model prompt for the opening plan includes prior-plan avoidance guidance

**Step 2: Run test to verify it fails**

Run: `cd backend && npm test -- --runInBand src/routes/__tests__/improvements.test.ts`

Expected: the new test fails because the current route does not incorporate prior-plan context into the opening prompt.

**Step 3: Write minimal implementation**

Update `backend/src/routes/improvements.ts` so `createNew` plan requests fetch the latest plan chat for the same user and mode, then include the previous opening plan in the prompt with instructions to generate a materially different structure/wording while staying grounded in the current analysis.

**Step 4: Run test to verify it passes**

Run: `cd backend && npm test -- --runInBand src/routes/__tests__/improvements.test.ts`

Expected: PASS.

### Task 2: Fix plan-page state handling and loading UX

**Files:**
- Modify: `frontend/src/app/app/improvements/plan/page.tsx`
- Modify: `frontend/src/app/app/improvements/plan/plan.module.css`

**Step 1: Write the failing behavior target**

Capture the intended behavior in implementation notes:
- initial page load may show a page-level loader only before any chat content exists
- clicking `Create New Plan` should keep the page shell visible, preserve the existing document until replacement content is ready, and show an AI-writing indicator instead of a blank loading screen
- the button should be disabled while a new plan is being generated

**Step 2: Write minimal implementation**

Refactor the page state into:
- `initializing` for first load only
- `creatingNewPlan` for in-page plan regeneration
- shared helpers for applying chat responses

Render a dedicated "AI is writing a new plan" state inside the content area, keep the sticky input/header mounted, and avoid clearing the current content before the new plan arrives.

**Step 3: Run targeted verification**

Run: `cd frontend && npm run build`

Expected: build succeeds with the updated component state logic.

### Task 3: Fix misleading improvements-page loading copy and sticky bleed-through

**Files:**
- Modify: `frontend/src/app/app/improvements/page.tsx`
- Modify: `frontend/src/app/app/improvements/plan/plan.module.css`

**Step 1: Write the failing behavior target**

Capture the intended behavior in implementation notes:
- the improvements overview should not claim it is analyzing sessions during the generic initial fetch
- sticky header/input regions must visually occlude scrolling content so text cannot show through

**Step 2: Write minimal implementation**

Update the overview loading copy to describe loading insights rather than re-analysis. Adjust sticky region styling with explicit background layering, shadow/border treatment, and top/bottom spacing so plan content cannot bleed behind the fixed surfaces.

**Step 3: Run targeted verification**

Run: `cd frontend && npm run build`

Expected: build succeeds and the styles compile cleanly.
