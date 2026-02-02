# PDF Character Limit Bug Fix - Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Fix the data integrity bug where uploading a PDF when at high character counts causes the total to unexpectedly reset, and ensure character limits are properly enforced for combined manual + PDF content.

**Architecture:** The fix requires: (1) validate combined total before accepting PDF uploads, (2) show a confirmation when replacing existing PDF content, (3) enforce the total character limit in `canProceed()` validation, and (4) add a Remove PDF button.

**Tech Stack:** Next.js 14, TypeScript, React hooks

---

### Task 1: Add PDF Replacement Confirmation

**Files:**
- Modify: `frontend/src/app/app/self-practice/setup/page.tsx`

**Step 1: Add confirmation state**

```typescript
const [showPdfReplaceConfirm, setShowPdfReplaceConfirm] = useState(false);
const [pendingPdfFile, setPendingPdfFile] = useState<File | null>(null);
```

**Step 2: Modify handlePdfUpload to check for existing PDF**

```typescript
const handlePdfUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
  const file = e.target.files?.[0];
  if (!file) return;

  if (file.type !== "application/pdf") {
    setPdfError("Please upload a PDF file");
    return;
  }

  if (file.size > 10 * 1024 * 1024) {
    setPdfError("File too large. Maximum size is 10MB.");
    return;
  }

  // If there's already PDF content, show confirmation
  if (pdfText.length > 0) {
    setPendingPdfFile(file);
    setShowPdfReplaceConfirm(true);
    e.target.value = "";
    return;
  }

  await processPdfUpload(file);
  e.target.value = "";
};
```

**Step 3: Add processPdfUpload and confirmation handlers**

```typescript
const processPdfUpload = async (file: File) => {
  // existing upload logic
};

const handleConfirmPdfReplace = async () => {
  if (pendingPdfFile) {
    setShowPdfReplaceConfirm(false);
    await processPdfUpload(pendingPdfFile);
    setPendingPdfFile(null);
  }
};

const handleCancelPdfReplace = () => {
  setShowPdfReplaceConfirm(false);
  setPendingPdfFile(null);
};
```

**Step 4: Commit**

```bash
git add frontend/src/app/app/self-practice/setup/page.tsx
git commit -m "fix(setup): add PDF replacement confirmation dialog"
```

---

### Task 2: Add Confirmation Dialog UI

**Files:**
- Modify: `frontend/src/app/app/self-practice/setup/page.tsx`
- Modify: `frontend/src/app/app/self-practice/setup/setup.module.css`

**Step 1: Add dialog JSX**

```tsx
{showPdfReplaceConfirm && (
  <div className={styles.confirmOverlay}>
    <div className={styles.confirmDialog}>
      <h3 className={styles.confirmTitle}>Replace PDF?</h3>
      <p className={styles.confirmMessage}>
        You already have PDF content ({pdfText.length.toLocaleString()} characters).
        Uploading a new PDF will replace it.
      </p>
      <div className={styles.confirmActions}>
        <button type="button" className={styles.confirmCancel} onClick={handleCancelPdfReplace}>
          Cancel
        </button>
        <button type="button" className={styles.confirmReplace} onClick={handleConfirmPdfReplace}>
          Replace PDF
        </button>
      </div>
    </div>
  </div>
)}
```

**Step 2: Add CSS for dialog**

```css
.confirmOverlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
}

.confirmDialog {
  background: var(--pp-surface);
  border: 1px solid var(--pp-border);
  border-radius: var(--pp-radius);
  padding: 24px;
  max-width: 400px;
}

.confirmTitle {
  margin: 0 0 12px 0;
  font-weight: 800;
  font-size: 18px;
}

.confirmActions {
  display: flex;
  gap: 12px;
  justify-content: flex-end;
}

.confirmReplace {
  background: #ef4444;
  color: white;
}
```

**Step 3: Commit**

```bash
git add frontend/src/app/app/self-practice/setup/page.tsx frontend/src/app/app/self-practice/setup/setup.module.css
git commit -m "feat(setup): add PDF replacement confirmation dialog UI"
```

---

### Task 3: Fix canProceed Validation

**Files:**
- Modify: `frontend/src/app/app/self-practice/setup/page.tsx`

**Step 1: Update canProceed to check combined total**

```typescript
case "subject":
  const manualWordCount = countWords(formData.subject);
  const pdfWordCount = countWords(pdfText);
  const hasEnoughWords = manualWordCount >= MIN_WORDS || pdfWordCount >= MIN_WORDS;
  const combinedLength = formData.subject.length + pdfText.length;
  const withinManualLimit = formData.subject.length <= MAX_CHARS_MANUAL;
  const withinTotalLimit = combinedLength <= MAX_CHARS_TOTAL;
  return hasEnoughWords && withinManualLimit && withinTotalLimit;
```

**Step 2: Add over-limit warning styling**

```tsx
<span className={`${styles.charCount} ${
  (formData.subject.length + pdfText.length) > MAX_CHARS_TOTAL ? styles.charCountOver : ''
}`}>
```

```css
.charCountOver {
  color: #ef4444;
  font-weight: 600;
}
```

**Step 3: Commit**

```bash
git add frontend/src/app/app/self-practice/setup/page.tsx frontend/src/app/app/self-practice/setup/setup.module.css
git commit -m "fix(setup): validate combined character total in canProceed"
```

---

### Task 4: Add Remove PDF Button

**Files:**
- Modify: `frontend/src/app/app/self-practice/setup/page.tsx`
- Modify: `frontend/src/app/app/self-practice/setup/setup.module.css`

**Step 1: Add handleRemovePdf**

```typescript
const handleRemovePdf = () => {
  setPdfText("");
  setPdfFileName(null);
  setPdfError(null);
};
```

**Step 2: Update PDF success UI**

```tsx
{pdfFileName && !pdfError && (
  <div className={styles.pdfSuccessRow}>
    <p className={styles.pdfSuccess}>Text extracted from {pdfFileName}</p>
    <button type="button" className={styles.pdfRemoveBtn} onClick={handleRemovePdf}>
      Remove
    </button>
  </div>
)}
```

**Step 3: Commit**

```bash
git add frontend/src/app/app/self-practice/setup/page.tsx frontend/src/app/app/self-practice/setup/setup.module.css
git commit -m "feat(setup): add Remove button for uploaded PDFs"
```

---

### Task 5: Enforce Total Limit During Typing

**Files:**
- Modify: `frontend/src/app/app/self-practice/setup/page.tsx`

**Step 1: Update textarea onChange**

```typescript
onChange={(e) => {
  const newValue = e.target.value;
  const newCombinedLength = newValue.length + pdfText.length;

  if (newValue.length <= MAX_CHARS_MANUAL && newCombinedLength <= MAX_CHARS_TOTAL) {
    setFormData((prev) => ({ ...prev, subject: newValue }));
  } else if (newValue.length <= MAX_CHARS_MANUAL && newCombinedLength > MAX_CHARS_TOTAL) {
    const maxAllowedManual = MAX_CHARS_TOTAL - pdfText.length;
    setFormData((prev) => ({ ...prev, subject: newValue.slice(0, maxAllowedManual) }));
  }
}}
```

**Step 2: Commit**

```bash
git add frontend/src/app/app/self-practice/setup/page.tsx
git commit -m "fix(setup): enforce total character limit when typing"
```

---

### Task 6: Manual Testing

1. Add 5k manual text, upload PDF, verify correct truncation
2. Try uploading replacement PDF, verify confirmation dialog
3. Verify Continue disabled when over limit
4. Test Remove button
5. Test typing limit with PDF uploaded
