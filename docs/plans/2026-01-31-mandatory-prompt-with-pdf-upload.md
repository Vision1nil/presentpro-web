# Mandatory Prompt Input with PDF Upload Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Make the practice setup prompt mandatory (30-500 words), add PDF upload capability that appends extracted text, and generate AI session labels for better identification.

**Architecture:** Frontend validates word count with live counter and disabled submit. PDF extraction uses pdf-parse with Gemini 2.0 Flash fallback via new backend endpoint. Session labels generated server-side by Gemini and stored in database.

**Tech Stack:** Next.js, Express, pdf-parse (npm), @google/genai (existing), Supabase, Multer

---

## Task 1: Add Session Title Column to Database

**Files:**
- Create: `backend/supabase/migrations/20260131140000_practice_sessions_add_title.sql`

**Step 1: Write the migration SQL**

```sql
-- Add title column for AI-generated session labels
ALTER TABLE practice_sessions
ADD COLUMN title TEXT;

-- Add comment for documentation
COMMENT ON COLUMN practice_sessions.title IS 'AI-generated 20-word-max summary of the session topic';
```

**Step 2: Run migration in Supabase SQL Editor**

Run the SQL in Supabase Dashboard → SQL Editor.
Expected: Column added successfully, no errors.

**Step 3: Commit**

```bash
git add backend/supabase/migrations/20260131140000_practice_sessions_add_title.sql
git commit -m "feat(db): add title column to practice_sessions for AI-generated labels"
```

---

## Task 2: Add Word Count Validation to Setup Page

**Files:**
- Modify: `frontend/src/app/app/self-practice/setup/page.tsx`
- Modify: `frontend/src/app/app/self-practice/setup/setup.module.css`

**Step 1: Add word counting utility and state**

In `setup/page.tsx`, add after line 17 (after imports):

```typescript
// Word counting utility
function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(word => word.length > 0).length;
}

const MIN_WORDS = 30;
const MAX_WORDS = 500;
const MAX_CHARS = 10000;
```

**Step 2: Update the subject field to be a textarea with validation**

Replace the subject input section (around lines 219-241) with:

```typescript
<div className={styles.inputGroup}>
  <label htmlFor="subject" className={styles.label}>
    Topic or prompt <span className={styles.required}>*</span>
  </label>
  <p className={styles.hint}>
    Describe what your presentation is about. This helps the AI coach provide relevant feedback.
  </p>
  <textarea
    id="subject"
    className={`${styles.textArea} ${
      formData.subject.length > 0 &&
      (countWords(formData.subject) < MIN_WORDS || countWords(formData.subject) > MAX_WORDS || formData.subject.length > MAX_CHARS)
        ? styles.textAreaInvalid
        : countWords(formData.subject) >= MIN_WORDS
        ? styles.textAreaValid
        : ''
    }`}
    placeholder="e.g., I'm presenting our Q4 marketing strategy to the executive team. The presentation covers three main initiatives: expanding into new markets, launching our rebrand campaign, and implementing our new CRM system. I need to convince them to approve the $2M budget increase..."
    value={formData.subject}
    onChange={(e) => {
      if (e.target.value.length <= MAX_CHARS) {
        setFormData((prev) => ({ ...prev, subject: e.target.value }));
      }
    }}
    rows={6}
  />
  <div className={styles.wordCountContainer}>
    <span
      className={`${styles.wordCount} ${
        countWords(formData.subject) < MIN_WORDS
          ? styles.wordCountLow
          : countWords(formData.subject) > MAX_WORDS
          ? styles.wordCountHigh
          : styles.wordCountValid
      }`}
    >
      {countWords(formData.subject)} / {MIN_WORDS}-{MAX_WORDS} words
    </span>
    <span className={styles.charCount}>
      {formData.subject.length} / {MAX_CHARS} characters
    </span>
  </div>
</div>
```

**Step 3: Update validation function**

Find the `isStepValid` function and update the subject case (around line 152):

```typescript
case "subject":
  const wordCount = countWords(formData.subject);
  return wordCount >= MIN_WORDS && wordCount <= MAX_WORDS && formData.subject.length <= MAX_CHARS;
```

**Step 4: Add CSS styles for textarea and word count**

In `setup.module.css`, add:

```css
.textArea {
  width: 100%;
  padding: 0.75rem 1rem;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  background: var(--input);
  color: var(--foreground);
  font-size: 0.9375rem;
  font-family: inherit;
  resize: vertical;
  min-height: 120px;
  transition: border-color 0.2s, box-shadow 0.2s;
}

.textArea:focus {
  outline: none;
  border-color: var(--primary);
  box-shadow: 0 0 0 2px rgba(116, 192, 68, 0.2);
}

.textAreaValid {
  border-color: var(--primary);
}

.textAreaInvalid {
  border-color: #ef4444;
}

.required {
  color: #ef4444;
}

.wordCountContainer {
  display: flex;
  justify-content: space-between;
  margin-top: 0.5rem;
  font-size: 0.8125rem;
}

.wordCount {
  font-weight: 500;
}

.wordCountLow {
  color: #f59e0b;
}

.wordCountHigh {
  color: #ef4444;
}

.wordCountValid {
  color: var(--primary);
}

.charCount {
  color: var(--muted-foreground);
}

.hint {
  font-size: 0.8125rem;
  color: var(--muted-foreground);
  margin-bottom: 0.5rem;
}
```

**Step 5: Verify the Continue button disables correctly**

The existing logic should already disable the button when `isStepValid` returns false. Verify the button has:

```typescript
disabled={!isStepValid(currentStep)}
```

**Step 6: Test manually**

Run: `cd frontend && npm run dev`
Expected:
- Textarea shows word count
- Continue disabled under 30 words
- Word count turns green at 30+ words
- Warning shown over 500 words

**Step 7: Commit**

```bash
git add frontend/src/app/app/self-practice/setup/page.tsx frontend/src/app/app/self-practice/setup/setup.module.css
git commit -m "feat(setup): add mandatory prompt with 30-500 word validation"
```

---

## Task 3: Install pdf-parse Dependency

**Files:**
- Modify: `backend/package.json`

**Step 1: Install pdf-parse**

```bash
cd backend && npm install pdf-parse && npm install -D @types/pdf-parse
```

**Step 2: Verify installation**

Run: `cat backend/package.json | grep pdf-parse`
Expected: `"pdf-parse": "^1.x.x"` in dependencies

**Step 3: Commit**

```bash
git add backend/package.json backend/package-lock.json
git commit -m "chore(backend): add pdf-parse for PDF text extraction"
```

---

## Task 4: Create PDF Extraction Backend Endpoint

**Files:**
- Modify: `backend/src/index.ts`

**Step 1: Add imports and types at top of file**

After existing imports (around line 10), add:

```typescript
import pdfParse from "pdf-parse";
```

**Step 2: Add PDF extraction endpoint**

After the `/v1/transcribe` endpoint (around line 152), add:

```typescript
// Rate limiter for PDF extraction
const pdfLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 10, // 10 requests per minute
  message: { error: "Too many PDF extraction requests, please try again later" },
  standardHeaders: true,
  legacyHeaders: false,
});

// PDF extraction endpoint
app.post(
  "/v1/extract-pdf",
  pdfLimiter,
  upload.single("file"),
  async (req: Request, res: Response) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: "No PDF file provided" });
      }

      // Validate file type
      if (req.file.mimetype !== "application/pdf") {
        return res.status(400).json({ error: "File must be a PDF" });
      }

      // Check file size (10MB max)
      const MAX_SIZE = 10 * 1024 * 1024;
      if (req.file.size > MAX_SIZE) {
        return res.status(400).json({
          error: "File too large. Maximum size is 10MB. Try removing images from your PDF.",
        });
      }

      const buffer = req.file.buffer;
      let extractedText = "";
      let usedFallback = false;

      try {
        // Try pdf-parse first (free)
        const pdfData = await pdfParse(buffer, {
          max: 10, // Max 10 pages
        });

        extractedText = pdfData.text.trim();

        // Check if extraction yielded meaningful text
        const wordCount = extractedText.split(/\s+/).filter(w => w.length > 0).length;

        if (wordCount < 10) {
          // Too little text - likely image-heavy PDF, use Gemini fallback
          throw new Error("Insufficient text extracted, falling back to Gemini");
        }
      } catch (pdfError) {
        // Fallback to Gemini 2.0 Flash for image-heavy PDFs
        console.log("pdf-parse failed or insufficient text, using Gemini fallback:", pdfError);
        usedFallback = true;

        const genAI = new GoogleGenAI({ apiKey: e.GEMINI_API_KEY });
        const model = genAI.models.get("gemini-2.0-flash");

        const base64Pdf = buffer.toString("base64");

        const result = await model.generateContent({
          contents: [
            {
              role: "user",
              parts: [
                {
                  inlineData: {
                    mimeType: "application/pdf",
                    data: base64Pdf,
                  },
                },
                {
                  text: "Extract all text content from this PDF. Return only the extracted text, no commentary or formatting. If there are images with text, include that text as well. Maximum 10 pages.",
                },
              ],
            },
          ],
        });

        extractedText = result.text?.trim() || "";

        if (!extractedText) {
          return res.status(422).json({
            error: "Could not extract text from PDF. The file may be corrupted or contain only images without readable text.",
          });
        }
      }

      // Truncate if needed (respect 500 word / 10000 char limit from frontend)
      const words = extractedText.split(/\s+/).filter(w => w.length > 0);
      if (words.length > 500) {
        extractedText = words.slice(0, 500).join(" ") + "...";
      }
      if (extractedText.length > 10000) {
        extractedText = extractedText.slice(0, 10000);
      }

      return res.json({
        text: extractedText,
        wordCount: extractedText.split(/\s+/).filter(w => w.length > 0).length,
        usedFallback,
      });
    } catch (error) {
      console.error("PDF extraction error:", error);
      return res.status(500).json({
        error: "Failed to extract text from PDF. Please try again or enter text manually.",
      });
    }
  }
);
```

**Step 3: Test the endpoint**

Run: `cd backend && npm run dev`

Create a test PDF and test with curl:
```bash
curl -X POST http://localhost:4000/v1/extract-pdf \
  -F "file=@test.pdf" \
  -H "Content-Type: multipart/form-data"
```

Expected: JSON response with `text`, `wordCount`, `usedFallback` fields

**Step 4: Commit**

```bash
git add backend/src/index.ts
git commit -m "feat(backend): add /v1/extract-pdf endpoint with pdf-parse and Gemini fallback"
```

---

## Task 5: Add PDF Upload UI to Setup Page

**Files:**
- Modify: `frontend/src/app/app/self-practice/setup/page.tsx`
- Modify: `frontend/src/app/app/self-practice/setup/setup.module.css`
- Modify: `frontend/src/lib/services/api.ts`

**Step 1: Add API function for PDF extraction**

In `frontend/src/lib/services/api.ts`, add:

```typescript
export interface PdfExtractResponse {
  text: string;
  wordCount: number;
  usedFallback: boolean;
}

export async function extractPdfText(file: File): Promise<PdfExtractResponse> {
  const formData = new FormData();
  formData.append("file", file);

  const response = await fetch(`${API_BASE_URL}/v1/extract-pdf`, {
    method: "POST",
    body: formData,
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || "Failed to extract PDF text");
  }

  return response.json();
}
```

**Step 2: Add PDF upload state and handler to setup page**

In `setup/page.tsx`, add after the word count constants:

```typescript
import { extractPdfText } from "@/lib/services/api";
```

Inside the component, add state:

```typescript
const [pdfUploading, setPdfUploading] = useState(false);
const [pdfError, setPdfError] = useState<string | null>(null);
const [pdfFileName, setPdfFileName] = useState<string | null>(null);
```

Add handler function:

```typescript
const handlePdfUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
  const file = e.target.files?.[0];
  if (!file) return;

  // Validate file type
  if (file.type !== "application/pdf") {
    setPdfError("Please upload a PDF file");
    return;
  }

  // Validate file size (10MB)
  if (file.size > 10 * 1024 * 1024) {
    setPdfError("File too large. Maximum size is 10MB. Try removing images from your PDF.");
    return;
  }

  setPdfUploading(true);
  setPdfError(null);
  setPdfFileName(file.name);

  try {
    const result = await extractPdfText(file);

    // Append to existing text
    const newText = formData.subject
      ? `${formData.subject}\n\n--- Extracted from ${file.name} ---\n\n${result.text}`
      : result.text;

    // Respect character limit
    const truncatedText = newText.slice(0, MAX_CHARS);

    setFormData((prev) => ({ ...prev, subject: truncatedText }));

    if (result.usedFallback) {
      // Optionally inform user that AI was used for extraction
      console.log("PDF extracted using AI fallback");
    }
  } catch (error) {
    setPdfError(error instanceof Error ? error.message : "Failed to extract PDF text");
    setPdfFileName(null);
  } finally {
    setPdfUploading(false);
    // Reset file input
    e.target.value = "";
  }
};
```

**Step 3: Add PDF upload UI after the textarea**

After the wordCountContainer div, add:

```typescript
<div className={styles.pdfUploadSection}>
  <div className={styles.dividerWithText}>
    <span>or upload a PDF</span>
  </div>

  <label htmlFor="pdfUpload" className={`${styles.pdfUploadLabel} ${pdfUploading ? styles.pdfUploading : ''}`}>
    <input
      id="pdfUpload"
      type="file"
      accept="application/pdf"
      onChange={handlePdfUpload}
      disabled={pdfUploading}
      className={styles.pdfInput}
    />
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <polyline points="14 2 14 8 20 8" />
      <line x1="12" y1="18" x2="12" y2="12" />
      <line x1="9" y1="15" x2="15" y2="15" />
    </svg>
    {pdfUploading ? "Extracting text..." : "Upload PDF (max 10 pages, 10MB)"}
  </label>

  {pdfFileName && !pdfError && (
    <p className={styles.pdfSuccess}>
      Text extracted from {pdfFileName}
    </p>
  )}

  {pdfError && (
    <p className={styles.pdfError}>{pdfError}</p>
  )}
</div>
```

**Step 4: Add CSS for PDF upload**

In `setup.module.css`, add:

```css
.pdfUploadSection {
  margin-top: 1rem;
}

.dividerWithText {
  display: flex;
  align-items: center;
  margin-bottom: 1rem;
  color: var(--muted-foreground);
  font-size: 0.8125rem;
}

.dividerWithText::before,
.dividerWithText::after {
  content: "";
  flex: 1;
  height: 1px;
  background: var(--border);
}

.dividerWithText span {
  padding: 0 1rem;
}

.pdfInput {
  display: none;
}

.pdfUploadLabel {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  padding: 0.75rem 1rem;
  border: 2px dashed var(--border);
  border-radius: var(--radius);
  background: var(--input);
  color: var(--muted-foreground);
  font-size: 0.875rem;
  cursor: pointer;
  transition: all 0.2s;
}

.pdfUploadLabel:hover {
  border-color: var(--primary);
  color: var(--primary);
  background: rgba(116, 192, 68, 0.05);
}

.pdfUploading {
  opacity: 0.7;
  cursor: wait;
}

.pdfSuccess {
  margin-top: 0.5rem;
  font-size: 0.8125rem;
  color: var(--primary);
}

.pdfError {
  margin-top: 0.5rem;
  font-size: 0.8125rem;
  color: #ef4444;
}
```

**Step 5: Test the full flow**

Run: `cd frontend && npm run dev` and `cd backend && npm run dev`

1. Navigate to self-practice setup
2. Upload a PDF
3. Verify text appends to textarea
4. Verify word count updates
5. Verify validation still works

**Step 6: Commit**

```bash
git add frontend/src/app/app/self-practice/setup/page.tsx frontend/src/app/app/self-practice/setup/setup.module.css frontend/src/lib/services/api.ts
git commit -m "feat(setup): add PDF upload with text extraction and append"
```

---

## Task 6: Create Session Label Generation Endpoint

**Files:**
- Modify: `backend/src/index.ts`

**Step 1: Add session label generation endpoint**

After the `/v1/extract-pdf` endpoint, add:

```typescript
// Session label generation endpoint
app.post("/v1/generate-session-label", async (req: Request, res: Response) => {
  try {
    const { prompt } = req.body;

    if (!prompt || typeof prompt !== "string") {
      return res.status(400).json({ error: "Prompt is required" });
    }

    const genAI = new GoogleGenAI({ apiKey: e.GEMINI_API_KEY });
    const model = genAI.models.get("gemini-2.0-flash");

    const result = await model.generateContent({
      contents: [
        {
          role: "user",
          parts: [
            {
              text: `Create a brief, descriptive title (maximum 20 words) for a presentation practice session based on this topic description. Return only the title, no quotes or extra formatting.

Topic: ${prompt.slice(0, 2000)}`,
            },
          ],
        },
      ],
    });

    let label = result.text?.trim() || "Practice Session";

    // Ensure max 20 words
    const words = label.split(/\s+/);
    if (words.length > 20) {
      label = words.slice(0, 20).join(" ");
    }

    // Remove any quotes that might be included
    label = label.replace(/^["']|["']$/g, "");

    return res.json({ label });
  } catch (error) {
    console.error("Session label generation error:", error);
    // Return a default label on error
    return res.json({ label: "Practice Session" });
  }
});
```

**Step 2: Test the endpoint**

```bash
curl -X POST http://localhost:4000/v1/generate-session-label \
  -H "Content-Type: application/json" \
  -d '{"prompt": "I am presenting our Q4 marketing strategy to the executive team focusing on budget allocation"}'
```

Expected: JSON with `label` field containing a concise title

**Step 3: Commit**

```bash
git add backend/src/index.ts
git commit -m "feat(backend): add /v1/generate-session-label endpoint"
```

---

## Task 7: Integrate Session Label Generation in Frontend

**Files:**
- Modify: `frontend/src/lib/services/api.ts`
- Modify: `frontend/src/app/app/self-practice/session/page.tsx`

**Step 1: Add API function for label generation**

In `frontend/src/lib/services/api.ts`, add:

```typescript
export async function generateSessionLabel(prompt: string): Promise<string> {
  try {
    const response = await fetch(`${API_BASE_URL}/v1/generate-session-label`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ prompt }),
    });

    if (!response.ok) {
      throw new Error("Failed to generate label");
    }

    const data = await response.json();
    return data.label || "Practice Session";
  } catch (error) {
    console.error("Label generation error:", error);
    return "Practice Session";
  }
}
```

**Step 2: Update session creation to include title**

In `frontend/src/app/app/self-practice/session/page.tsx`, find the `tryCreatePracticeSessionRow` function and update it:

First, update the function signature and parameters (around line 19):

```typescript
async function tryCreatePracticeSessionRow(params: {
  mode: string;
  durationSeconds: number;
  subject?: string;
  decaCluster?: string;
  title?: string;
}): Promise<string | null> {
```

Update the insert call to include title:

```typescript
const { data, error } = await supabase
  .from("practice_sessions")
  .insert({
    user_id: user.id,
    mode: params.mode,
    duration_seconds: params.durationSeconds,
    subject: params.subject,
    deca_cluster: params.decaCluster,
    title: params.title,
  })
  .select("id")
  .single();
```

**Step 3: Generate label before creating session**

Find where `tryCreatePracticeSessionRow` is called (in the session initialization logic) and add label generation:

Import at top:
```typescript
import { generateSessionLabel } from "@/lib/services/api";
```

Before calling `tryCreatePracticeSessionRow`, generate the label:

```typescript
// Generate session label from prompt
const sessionTitle = draft.subject
  ? await generateSessionLabel(draft.subject)
  : "Practice Session";

const sessionId = await tryCreatePracticeSessionRow({
  mode: draft.mode,
  durationSeconds: draft.durationSeconds,
  subject: draft.subject,
  decaCluster: draft.decaCluster,
  title: sessionTitle,
});
```

**Step 4: Test the integration**

1. Go through setup with a detailed prompt
2. Start a session
3. Check Supabase dashboard that `title` column is populated

**Step 5: Commit**

```bash
git add frontend/src/lib/services/api.ts frontend/src/app/app/self-practice/session/page.tsx
git commit -m "feat(session): generate and store AI session labels"
```

---

## Task 8: Display Session Title Instead of ID

**Files:**
- Modify: `frontend/src/app/app/self-practice/transcript/page.tsx`
- Modify: `frontend/src/app/app/profile/page.tsx` (if sessions listed there)

**Step 1: Update transcript page to show title**

In `transcript/page.tsx`, find where the session ID is displayed (around line 725) and update:

```typescript
{/* Replace session ID display with title */}
<span className={styles.sessionTitle}>
  {session.title || session.sessionId.slice(0, 16) + "..."}
</span>
```

Ensure the session object includes the title by updating the type or query if needed.

**Step 2: Update profile page to show title**

In `profile/page.tsx`, find where sessions are displayed and update to show title:

```typescript
{session.title || `Session ${session.id.slice(0, 8)}`}
```

**Step 3: Test displays**

1. Complete a practice session
2. Verify transcript page shows the AI-generated title
3. Verify profile/history shows titles

**Step 4: Commit**

```bash
git add frontend/src/app/app/self-practice/transcript/page.tsx frontend/src/app/app/profile/page.tsx
git commit -m "feat(ui): display AI-generated session titles instead of IDs"
```

---

## Task 9: Update Types and Clean Up

**Files:**
- Modify: `frontend/src/lib/types/practice.ts`

**Step 1: Add title to session types**

In `practice.ts`, update any session-related types to include title:

```typescript
export interface PracticeSession {
  id: string;
  userId: string;
  mode: string;
  durationSeconds: number;
  subject?: string;
  title?: string;  // AI-generated label
  decaCluster?: string;
  createdAt: string;
  // ... other fields
}
```

**Step 2: Verify all type usages compile**

Run: `cd frontend && npm run build`
Expected: No type errors

**Step 3: Commit**

```bash
git add frontend/src/lib/types/practice.ts
git commit -m "chore(types): add title field to practice session types"
```

---

## Task 10: Final Integration Testing

**Step 1: Full flow test**

1. Start fresh: `./scripts/dev`
2. Navigate to self-practice
3. Enter less than 30 words → verify Continue is disabled
4. Enter 30+ words → verify Continue enables
5. Upload a PDF → verify text appends
6. Verify word count updates correctly
7. Enter over 500 words → verify warning shown
8. Complete setup and start session
9. Verify session title generated and stored
10. Complete session and verify title displays

**Step 2: Edge case testing**

- Empty PDF → error message
- Large PDF (>10MB) → error message
- Image-only PDF → Gemini fallback extracts text
- Corrupted PDF → error message

**Step 3: Final commit**

```bash
git add -A
git commit -m "feat: complete mandatory prompt with PDF upload and AI session labels"
```

---

## Summary of Changes

| Component | Change |
|-----------|--------|
| Database | New `title` column in `practice_sessions` |
| Backend | `/v1/extract-pdf` endpoint with pdf-parse + Gemini fallback |
| Backend | `/v1/generate-session-label` endpoint |
| Frontend Setup | Textarea with 30-500 word validation |
| Frontend Setup | PDF upload with extraction and append |
| Frontend Session | Label generation before session creation |
| Frontend UI | Display titles instead of session IDs |

## Files Modified

- `backend/supabase/migrations/20260131140000_practice_sessions_add_title.sql` (new)
- `backend/src/index.ts`
- `backend/package.json`
- `frontend/src/app/app/self-practice/setup/page.tsx`
- `frontend/src/app/app/self-practice/setup/setup.module.css`
- `frontend/src/app/app/self-practice/session/page.tsx`
- `frontend/src/app/app/self-practice/transcript/page.tsx`
- `frontend/src/app/app/profile/page.tsx`
- `frontend/src/lib/services/api.ts`
- `frontend/src/lib/types/practice.ts`
