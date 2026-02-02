# Camera Initialization Bug Fix Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Fix the bug where camera initialization fails and clicking "Try Again" results in an infinite loading state.

**Architecture:** The bug is caused by `initStartedRef.current` not being reset when retrying. The fix involves: (1) resetting the init guard ref, (2) properly cleaning up services before retry, and (3) adding more robust error handling for specific camera permission scenarios.

**Tech Stack:** React 18, TypeScript, Next.js 14, MediaPipe Vision

---

### Task 1: Reset initStartedRef on Retry

**Files:**
- Modify: `frontend/src/app/app/self-practice/session/page.tsx`

**Step 1: Update handleRetry to reset the initialization guard**

Find handleRetry (around line 496-498) and update:

```typescript
const handleRetry = useCallback(() => {
  // Reset the init guard so initialization can run again
  initStartedRef.current = false;
  setPhase({ type: "initializing" });
}, []);
```

**Step 2: Verify the change compiles**

Run: `cd frontend && npm run build`

**Step 3: Commit**

```bash
git add frontend/src/app/app/self-practice/session/page.tsx
git commit -m "fix(session): reset initStartedRef on retry to allow re-initialization"
```

---

### Task 2: Clean Up Services Before Retry

**Files:**
- Modify: `frontend/src/app/app/self-practice/session/page.tsx`

**Step 1: Add service cleanup to handleRetry**

```typescript
const handleRetry = useCallback(() => {
  // Clean up any existing services from failed attempt
  cameraRef.current?.stop();
  cameraRef.current = null;

  visionRef.current?.dispose();
  visionRef.current = null;

  speechRef.current?.reset();
  speechRef.current = null;

  // Reset the init guard so initialization can run again
  initStartedRef.current = false;

  setPhase({ type: "initializing" });
}, []);
```

**Step 2: Commit**

```bash
git add frontend/src/app/app/self-practice/session/page.tsx
git commit -m "fix(session): clean up services before retry initialization"
```

---

### Task 3: Add Specific Error Messages for Camera Permission States

**Files:**
- Modify: `frontend/src/app/app/self-practice/session/page.tsx`

**Step 1: Add permission check before camera initialization**

In the `initServices` function, before camera.start(), add:

```typescript
// Check camera permission state before attempting to start
console.log("[Session] Checking camera permission...");
const permissionState = await CameraServiceImpl.checkPermission();
console.log("[Session] Camera permission state:", permissionState);

if (permissionState === "unavailable") {
  throw new Error("Camera is not available on this device. Please use a device with a camera.");
}

if (permissionState === "denied") {
  throw new Error("Camera access was denied. Please allow camera access in your browser settings and try again.");
}
```

**Step 2: Commit**

```bash
git add frontend/src/app/app/self-practice/session/page.tsx
git commit -m "fix(session): add permission check before camera initialization"
```

---

### Task 4: Add Error-Specific Retry Guidance in UI

**Files:**
- Modify: `frontend/src/app/app/self-practice/session/page.tsx`
- Modify: `frontend/src/app/app/self-practice/session/session.module.css`

**Step 1: Add helper function**

```typescript
const isPermissionError = (message: string | undefined): boolean => {
  if (!message) return false;
  const permissionKeywords = ["permission", "denied", "allow", "blocked", "settings"];
  return permissionKeywords.some(keyword => message.toLowerCase().includes(keyword));
};
```

**Step 2: Update error state UI**

```tsx
{isError && (
  <div className={styles.errorState}>
    <div className={styles.errorIcon}>!</div>
    <h2 className={styles.errorTitle}>
      {isPermissionError(phase.message) ? "Camera Access Required" : "Something went wrong"}
    </h2>
    <p className={styles.errorMessage}>{phase.message}</p>
    {isPermissionError(phase.message) && (
      <div className={styles.permissionHelp}>
        <p>To allow camera access:</p>
        <ol>
          <li>Click the camera icon in your browser&apos;s address bar</li>
          <li>Select &quot;Allow&quot; for camera access</li>
          <li>Click &quot;Try Again&quot; below</li>
        </ol>
      </div>
    )}
    <button className={styles.retryBtn} onClick={handleRetry}>
      Try Again
    </button>
  </div>
)}
```

**Step 3: Add CSS**

```css
.permissionHelp {
  margin: 1rem 0;
  padding: 1rem;
  background: var(--pp-surface);
  border-radius: var(--pp-radius);
  text-align: left;
  max-width: 400px;
}

.permissionHelp p {
  margin: 0 0 0.5rem 0;
  font-weight: 600;
  color: var(--pp-text);
}

.permissionHelp ol {
  margin: 0;
  padding-left: 1.25rem;
  color: var(--pp-text-muted);
}

.permissionHelp li {
  margin: 0.25rem 0;
}
```

**Step 4: Commit**

```bash
git add frontend/src/app/app/self-practice/session/page.tsx frontend/src/app/app/self-practice/session/session.module.css
git commit -m "feat(session): add permission-specific error guidance"
```

---

### Task 5: Add Retry Counter to Prevent Infinite Retry Loops

**Files:**
- Modify: `frontend/src/app/app/self-practice/session/page.tsx`

**Step 1: Add retry counter ref**

```typescript
const retryCountRef = useRef(0);
const MAX_RETRIES = 3;
```

**Step 2: Update handleRetry**

```typescript
const handleRetry = useCallback(() => {
  retryCountRef.current += 1;

  if (retryCountRef.current > MAX_RETRIES) {
    setPhase({
      type: "error",
      message: "Maximum retry attempts reached. Please refresh the page and try again.",
    });
    return;
  }

  // ... rest of cleanup code
}, []);
```

**Step 3: Reset counter on success**

In initServices, after successful countdown start:
```typescript
retryCountRef.current = 0; // Reset retry counter on success
```

**Step 4: Commit**

```bash
git add frontend/src/app/app/self-practice/session/page.tsx
git commit -m "fix(session): add retry counter to prevent infinite retry loops"
```

---

### Task 6: Manual Testing

1. Test normal camera flow - should initialize and start countdown
2. Test camera denial and retry - should show permission guidance, retry should work
3. Test max retries - after 3 failures, should show "refresh page" message
