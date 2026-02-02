# Session State Carryover Bug - Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Fix the bug where text/state from previous practice sessions persists incorrectly when users reload, leave, or return to the self-practice flow.

**Architecture:** The fix involves three main areas:
1. Reset singleton service state (SessionRecorder, SpeechService) when starting new sessions
2. Clear stale localStorage data when entering the setup flow
3. Add cleanup hooks for unexpected navigation/page unload scenarios

**Tech Stack:** Next.js 14 (App Router), TypeScript, React hooks, localStorage, IndexedDB

---

### Task 1: Add Reset Methods to Singleton Services

**Files:**
- Modify: `frontend/src/lib/services/SessionRecorder.ts`
- Modify: `frontend/src/lib/services/SpeechService.ts`

**Step 1: Add resetSessionRecorder function**

```typescript
export function resetSessionRecorder(): void {
  if (sessionRecorderInstance) {
    sessionRecorderInstance.reset();
  }
}
```

**Step 2: Add resetSpeechService function**

```typescript
export function resetSpeechService(): void {
  if (speechServiceInstance) {
    speechServiceInstance.reset();
  }
}
```

**Step 3: Export from index.ts**

**Step 4: Commit**

```bash
git add frontend/src/lib/services/SessionRecorder.ts frontend/src/lib/services/SpeechService.ts frontend/src/lib/services/index.ts
git commit -m "feat(services): add reset functions for singleton instances"
```

---

### Task 2: Add clearStaleSessionData Utility

**Files:**
- Modify: `frontend/src/lib/storage/draftStorage.ts`

**Step 1: Add cleanup function**

```typescript
export function clearStaleSessionData(): void {
  clearDraft();
  clearCompletedSession();
}
```

**Step 2: Commit**

```bash
git add frontend/src/lib/storage/draftStorage.ts
git commit -m "feat(storage): add clearStaleSessionData utility"
```

---

### Task 3: Clear State on Setup Page Entry

**Files:**
- Modify: `frontend/src/app/app/self-practice/setup/page.tsx`

**Step 1: Import cleanup utilities**

```typescript
import { saveDraft, clearStaleSessionData } from "@/lib/storage/draftStorage";
import { resetSessionRecorder } from "@/lib/services/SessionRecorder";
import { resetSpeechService } from "@/lib/services/SpeechService";
```

**Step 2: Add cleanup effect**

```typescript
useEffect(() => {
  clearStaleSessionData();
  resetSessionRecorder();
  resetSpeechService();
}, []);
```

**Step 3: Commit**

```bash
git add frontend/src/app/app/self-practice/setup/page.tsx
git commit -m "fix(setup): clear stale session data on page entry"
```

---

### Task 4: Reset Services Before Session Start

**Files:**
- Modify: `frontend/src/app/app/self-practice/session/page.tsx`

**Step 1: Import reset functions and call at start of initServices**

```typescript
const initServices = async () => {
  try {
    console.log("[Session] Starting initialization...");

    // Reset singleton services to ensure clean state
    resetSessionRecorder();
    resetSpeechService();
    // ... rest
```

**Step 2: Commit**

```bash
git add frontend/src/app/app/self-practice/session/page.tsx
git commit -m "fix(session): reset services before initialization"
```

---

### Task 5: Add Cleanup on Unexpected Navigation

**Files:**
- Modify: `frontend/src/app/app/self-practice/session/page.tsx`

**Step 1: Add beforeunload handler**

```typescript
useEffect(() => {
  const handleBeforeUnload = () => {
    cameraRef.current?.stop();
    visionRef.current?.dispose();
    speechRef.current?.reset();

    if (phase.type === "running" || phase.type === "countdown") {
      clearDraft();
    }
  };

  window.addEventListener("beforeunload", handleBeforeUnload);

  return () => {
    window.removeEventListener("beforeunload", handleBeforeUnload);
    cameraRef.current?.stop();
    visionRef.current?.dispose();
    speechRef.current?.reset();
  };
}, [phase.type]);
```

**Step 2: Commit**

```bash
git add frontend/src/app/app/self-practice/session/page.tsx
git commit -m "fix(session): add cleanup on page refresh/close"
```

---

### Task 6: Clear Completed Session on New Session Navigation

**Files:**
- Modify: `frontend/src/app/app/self-practice/transcript/page.tsx`

**Step 1: Ensure handleNewSession clears all data**

```typescript
const handleNewSession = async () => {
  clearCompletedSession();

  if (session?.sessionId) {
    try {
      await deleteSessionAudio(session.sessionId);
    } catch {
      // Ignore
    }
  }

  router.push("/app/self-practice/setup");
};
```

**Step 2: Commit**

```bash
git add frontend/src/app/app/self-practice/transcript/page.tsx
git commit -m "fix(transcript): ensure complete cleanup when starting new session"
```

---

### Task 7: Add Cleanup on Self-Practice Landing Page Entry

**Files:**
- Modify: `frontend/src/app/app/self-practice/page.tsx`

**Step 1: Add cleanup effect**

```typescript
useEffect(() => {
  clearStaleSessionData();
  resetSessionRecorder();
  resetSpeechService();
}, []);
```

**Step 2: Commit**

```bash
git add frontend/src/app/app/self-practice/page.tsx
git commit -m "fix(self-practice): clear stale data on landing page entry"
```

---

### Task 8: Manual Testing

1. Start session, speak, navigate away with back button, start new session - verify no old data
2. Refresh page during session - verify clean state on return
3. Complete full session, click "Practice Again" - verify clean setup
4. Close tab, reopen - verify clean state
