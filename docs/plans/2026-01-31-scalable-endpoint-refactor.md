# Scalable Endpoint Refactor Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Refactor inline route handlers from `index.ts` into modular route files and add comprehensive test coverage for all endpoints.

**Architecture:** Extract each inline endpoint (transcribe, extract-pdf, generate-session-label, coach-notes, insights) into dedicated route files following the existing pattern in `sessions.ts`. Create a centralized test structure with helper utilities. All tests use Jest + Supertest with ESM mocking.

**Tech Stack:** Express, TypeScript, Jest 30, Supertest, Zod, ESM modules

---

## Phase 1: Test Infrastructure

### Task 1: Create Test Helpers Module

**Files:**
- Create: `backend/src/__tests__/helpers.ts`

**Step 1: Write the test helpers file**

```typescript
import express, { type Application, type Router } from 'express';
import { jest } from '@jest/globals';

/**
 * Creates a minimal Express app for testing a router
 */
export function createTestApp(router: Router, mountPath: string = '/'): Application {
  const app = express();
  app.use(express.json({ limit: '10mb' }));
  app.use(mountPath, router);
  return app;
}

/**
 * Creates mock Supabase client with chainable methods
 */
export function createMockSupabaseClient() {
  const mockFrom = jest.fn();
  const mockSelect = jest.fn();
  const mockEq = jest.fn();
  const mockOrder = jest.fn();
  const mockRange = jest.fn();
  const mockGte = jest.fn();
  const mockLte = jest.fn();
  const mockInsert = jest.fn();
  const mockSingle = jest.fn();

  return {
    client: { from: mockFrom },
    mocks: {
      from: mockFrom,
      select: mockSelect,
      eq: mockEq,
      order: mockOrder,
      range: mockRange,
      gte: mockGte,
      lte: mockLte,
      insert: mockInsert,
      single: mockSingle,
    },
    // Helper to setup common chain patterns
    setupSelectChain: (resolvedValue: any) => {
      mockFrom.mockReturnValue({ select: mockSelect });
      mockSelect.mockReturnValue({ eq: mockEq });
      mockEq.mockReturnValue({ order: mockOrder });
      mockOrder.mockReturnValue({ range: mockRange });
      mockRange.mockResolvedValue(resolvedValue);
    },
    setupInsertChain: (resolvedValue: any) => {
      mockFrom.mockReturnValue({ insert: mockInsert });
      mockInsert.mockReturnValue({ select: mockSelect });
      mockSelect.mockReturnValue({ single: mockSingle });
      mockSingle.mockResolvedValue(resolvedValue);
    },
  };
}

/**
 * Creates mock auth middleware that injects test user
 */
export function createMockAuthMiddleware(userId: string = 'test-user-id') {
  return jest.fn((req: any, _res: any, next: any) => {
    req.user = { id: userId };
    next();
  });
}

/**
 * Creates mock Gemini API response
 */
export function createMockGeminiResponse(text: string) {
  return {
    response: {
      text: () => text,
    },
  };
}

/**
 * Creates mock multer file object
 */
export function createMockFile(
  buffer: Buffer,
  mimetype: string,
  originalname: string = 'test-file'
): Express.Multer.File {
  return {
    buffer,
    mimetype,
    originalname,
    fieldname: 'file',
    encoding: '7bit',
    size: buffer.length,
    destination: '',
    filename: '',
    path: '',
    stream: null as any,
  };
}
```

**Step 2: Verify file was created**

Run: `ls -la backend/src/__tests__/helpers.ts`
Expected: File exists

**Step 3: Commit**

```bash
git add backend/src/__tests__/helpers.ts
git commit -m "feat(tests): add test helper utilities"
```

---

### Task 2: Create Test Script

**Files:**
- Create: `scripts/test`

**Step 1: Write the test script**

```bash
#!/bin/bash
set -e

cd "$(dirname "$0")/../backend"

echo "Running backend tests..."
npm test "$@"
```

**Step 2: Make script executable**

Run: `chmod +x scripts/test`

**Step 3: Verify script works**

Run: `./scripts/test --version`
Expected: Jest version output

**Step 4: Commit**

```bash
git add scripts/test
git commit -m "feat(scripts): add unified test runner script"
```

---

## Phase 2: Extract Route Handlers

### Task 3: Create Transcribe Router

**Files:**
- Create: `backend/src/routes/transcribe.ts`

**Step 1: Write the transcribe router**

```typescript
import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { env } from '../env.js';
import { authMiddleware } from '../middleware/auth.js';
import { transcriptionLimiter } from '../middleware/rateLimit.js';

export const transcribeRouter = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024 },
});

export const TranscriptTokenSchema = z.object({
  text: z.string(),
  timeOffsetSeconds: z.number(),
  durationSeconds: z.number().optional(),
});

export const TranscriptResponseSchema = z.object({
  fullText: z.string(),
  tokens: z.array(TranscriptTokenSchema),
});

export type TranscriptToken = z.infer<typeof TranscriptTokenSchema>;
export type TranscriptResponse = z.infer<typeof TranscriptResponseSchema>;

transcribeRouter.post(
  '/',
  authMiddleware,
  transcriptionLimiter,
  upload.single('audio'),
  async (req, res, next) => {
    try {
      const e = env();
      const apiKey = e.GEMINI_API_KEY;
      if (!apiKey) {
        res.status(501).json({
          error: 'Transcription not configured. Set GEMINI_API_KEY environment variable.',
        });
        return;
      }

      if (!req.file) {
        res.status(400).json({ error: 'No audio file provided' });
        return;
      }

      const genAI = new GoogleGenerativeAI(apiKey);
      const model = genAI.getGenerativeModel({
        model: e.GEMINI_TRANSCRIBE_MODEL ?? 'gemini-2.0-flash',
      });

      const audioBase64 = req.file.buffer.toString('base64');
      const mimeType = req.file.mimetype || 'audio/webm';

      const result = await model.generateContent([
        {
          inlineData: {
            mimeType,
            data: audioBase64,
          },
        },
        {
          text: `Transcribe this audio recording accurately. Return ONLY the transcription text, nothing else. No explanations, no formatting, just the spoken words.`,
        },
      ]);

      const fullText = result.response.text().trim();

      const words = fullText.split(/\s+/).filter(Boolean);
      const tokens: TranscriptToken[] = words.map((word, index) => ({
        text: word,
        timeOffsetSeconds: index * 0.3,
      }));

      const response: TranscriptResponse = {
        fullText,
        tokens,
      };

      res.json(response);
    } catch (error) {
      console.error('[Transcribe] Error:', error);
      next(error);
    }
  }
);
```

**Step 2: Verify file compiles**

Run: `cd backend && npx tsc --noEmit`
Expected: No errors

**Step 3: Commit**

```bash
git add backend/src/routes/transcribe.ts
git commit -m "feat(routes): extract transcribe endpoint to dedicated router"
```

---

### Task 4: Create PDF Router

**Files:**
- Create: `backend/src/routes/pdf.ts`

**Step 1: Write the PDF router**

```typescript
import { Router } from 'express';
import multer from 'multer';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { PDFParse } from 'pdf-parse';
import { env } from '../env.js';
import { authMiddleware } from '../middleware/auth.js';
import { pdfLimiter } from '../middleware/rateLimit.js';

export const pdfRouter = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});

pdfRouter.post(
  '/',
  authMiddleware,
  pdfLimiter,
  upload.single('file'),
  async (req, res, next) => {
    try {
      const e = env();

      if (!req.file) {
        res.status(400).json({ error: 'No PDF file provided' });
        return;
      }

      if (req.file.mimetype !== 'application/pdf') {
        res.status(400).json({ error: 'File must be a PDF' });
        return;
      }

      const MAX_SIZE = 10 * 1024 * 1024;
      if (req.file.size > MAX_SIZE) {
        res.status(400).json({
          error: 'File too large. Maximum size is 10MB. Try removing images from your PDF.',
        });
        return;
      }

      const buffer = req.file.buffer;
      let extractedText = '';
      let usedFallback = false;

      try {
        const parser = new PDFParse({ data: buffer });
        const textResult = await parser.getText({ first: 10 });
        await parser.destroy();

        extractedText = textResult.text.trim();

        const wordCount = extractedText.split(/\s+/).filter((w: string) => w.length > 0).length;

        if (wordCount < 10) {
          throw new Error('Insufficient text extracted, falling back to Gemini');
        }
      } catch (pdfError) {
        console.log('[ExtractPDF] pdf-parse failed or insufficient text, using Gemini fallback:', pdfError);
        usedFallback = true;

        const apiKey = e.GEMINI_API_KEY;
        if (!apiKey) {
          res.status(422).json({
            error: 'Could not extract text from PDF. The file may contain mostly images. Please enter text manually.',
          });
          return;
        }

        const genAI = new GoogleGenerativeAI(apiKey);
        const model = genAI.getGenerativeModel({
          model: 'gemini-2.0-flash',
        });

        const base64Pdf = buffer.toString('base64');

        const result = await model.generateContent([
          {
            inlineData: {
              mimeType: 'application/pdf',
              data: base64Pdf,
            },
          },
          {
            text: 'Extract all text content from this PDF. Return only the extracted text, no commentary or formatting. If there are images with text, include that text as well. Maximum 10 pages.',
          },
        ]);

        extractedText = result.response.text().trim();

        if (!extractedText) {
          res.status(422).json({
            error: 'Could not extract text from PDF. The file may be corrupted or contain only images without readable text.',
          });
          return;
        }
      }

      res.json({
        text: extractedText,
        wordCount: extractedText.split(/\s+/).filter((w: string) => w.length > 0).length,
        usedFallback,
      });
    } catch (error) {
      console.error('[ExtractPDF] Error:', error);
      next(error);
    }
  }
);
```

**Step 2: Verify file compiles**

Run: `cd backend && npx tsc --noEmit`
Expected: No errors

**Step 3: Commit**

```bash
git add backend/src/routes/pdf.ts
git commit -m "feat(routes): extract PDF endpoint to dedicated router"
```

---

### Task 5: Create Coach Router

**Files:**
- Create: `backend/src/routes/coach.ts`

**Step 1: Write the coach router**

```typescript
import { Router } from 'express';
import { z } from 'zod';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { env } from '../env.js';
import { authMiddleware } from '../middleware/auth.js';
import { coachLimiter } from '../middleware/rateLimit.js';
import { buildCoachPrompt, type PracticeMode, type DecaCluster } from '../prompts/index.js';

export const coachRouter = Router();

export const CoachNotesRequestSchema = z.object({
  sessionId: z.string(),
  userId: z.string().optional(),
  transcript: z.string(),
  durationSeconds: z.number(),
  mode: z.enum(['jobInterviewPrep', 'classPresentation', 'publicSpeaking', 'deca']).optional(),
  decaCluster: z.enum(['marketing', 'finance', 'hospitalityTourism', 'businessManagementAdmin', 'entrepreneurship']).optional(),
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

export type CoachNotesRequest = z.infer<typeof CoachNotesRequestSchema>;

coachRouter.post('/', authMiddleware, coachLimiter, async (req, res, next) => {
  try {
    const e = env();
    const apiKey = e.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(501).json({
        error: 'Coach notes not configured. Set GEMINI_API_KEY environment variable.',
      });
      return;
    }

    const parsed = CoachNotesRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Invalid request body',
        details: parsed.error.issues,
      });
      return;
    }

    const { transcript, durationSeconds, speechStats, postureStats, subject, mode, decaCluster } = parsed.data;

    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({
      model: e.GEMINI_COACH_MODEL ?? 'gemini-2.0-flash',
    });

    const contextParts: string[] = [];

    if (subject) {
      contextParts.push(`Topic: ${subject.substring(0, 200)}...`);
    }
    contextParts.push(`Duration: ${Math.round(durationSeconds / 60)} minutes`);

    if (speechStats) {
      contextParts.push(`Speech: ${speechStats.wordCount} words, ${speechStats.averageWPM} WPM avg`);
      if (speechStats.fillerWordCount > 0) {
        contextParts.push(`Filler words: ${speechStats.fillerWordCount}`);
      }
      if (speechStats.weakLanguageCount > 0) {
        contextParts.push(`Weak language phrases: ${speechStats.weakLanguageCount}`);
      }
    }

    if (postureStats) {
      const totalPostureTime = postureStats.goodSeconds + postureStats.armsCrossedSeconds +
                               postureStats.handsHiddenSeconds + postureStats.slouchingSeconds;
      if (totalPostureTime > 0) {
        const goodPercent = Math.round((postureStats.goodSeconds / totalPostureTime) * 100);
        contextParts.push(`Good posture: ${goodPercent}% of session`);
        if (postureStats.armsCrossedSeconds > 5) {
          contextParts.push(`Arms crossed: ${Math.round(postureStats.armsCrossedSeconds)}s`);
        }
        if (postureStats.handsHiddenSeconds > 5) {
          contextParts.push(`Hands hidden: ${Math.round(postureStats.handsHiddenSeconds)}s`);
        }
      }
    }

    const prompt = buildCoachPrompt({
      mode: (mode as PracticeMode) || 'publicSpeaking',
      decaCluster: decaCluster as DecaCluster | undefined,
      sessionContext: contextParts.join('\n'),
      subject: subject || '',
      transcript: transcript,
    });

    const result = await model.generateContent(prompt);
    const response = result.response;
    const coachNotes = response.text();

    res.json({
      notes: coachNotes,
    });
  } catch (error) {
    console.error('[CoachNotes] Error:', error);
    next(error);
  }
});
```

**Step 2: Verify file compiles**

Run: `cd backend && npx tsc --noEmit`
Expected: No errors

**Step 3: Commit**

```bash
git add backend/src/routes/coach.ts
git commit -m "feat(routes): extract coach-notes endpoint to dedicated router"
```

---

### Task 6: Create Session Label Router

**Files:**
- Create: `backend/src/routes/sessionLabel.ts`

**Step 1: Write the session label router**

```typescript
import { Router } from 'express';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { env } from '../env.js';
import { authMiddleware } from '../middleware/auth.js';

export const sessionLabelRouter = Router();

sessionLabelRouter.post('/', authMiddleware, async (req, res, next) => {
  try {
    const e = env();
    const apiKey = e.GEMINI_API_KEY;

    const { prompt } = req.body;

    if (!prompt || typeof prompt !== 'string') {
      res.status(400).json({ error: 'Prompt is required' });
      return;
    }

    if (!apiKey) {
      res.json({ label: 'Practice Session' });
      return;
    }

    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({
      model: 'gemini-2.0-flash',
    });

    const result = await model.generateContent(
      `Create a brief, descriptive title (maximum 20 words) for a presentation practice session based on this topic description. Return only the title, no quotes or extra formatting.

Topic: ${prompt.slice(0, 2000)}`
    );

    let label = result.response.text().trim() || 'Practice Session';

    const words = label.split(/\s+/);
    if (words.length > 20) {
      label = words.slice(0, 20).join(' ');
    }

    label = label.replace(/^["']|["']$/g, '');

    res.json({ label });
  } catch (error) {
    console.error('[GenerateSessionLabel] Error:', error);
    res.json({ label: 'Practice Session' });
  }
});
```

**Step 2: Verify file compiles**

Run: `cd backend && npx tsc --noEmit`
Expected: No errors

**Step 3: Commit**

```bash
git add backend/src/routes/sessionLabel.ts
git commit -m "feat(routes): extract session-label endpoint to dedicated router"
```

---

### Task 7: Create Insights Router

**Files:**
- Create: `backend/src/routes/insights.ts`

**Step 1: Write the insights router**

```typescript
import { Router } from 'express';
import { z } from 'zod';
import { createSupabaseAdminClient } from '../supabase.js';

export const insightsRouter = Router();

const InsightsParamsSchema = z.object({
  userId: z.string().uuid(),
});

insightsRouter.get('/:userId', async (req, res, next) => {
  try {
    const parsed = InsightsParamsSchema.safeParse(req.params);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid userId' });
      return;
    }

    const supabase = createSupabaseAdminClient();
    if (!supabase) {
      res.status(501).json({
        error:
          'Backend not configured for Supabase admin access. Set SUPABASE_URL and SUPABASE_SECRET_KEY (or SUPABASE_SERVICE_ROLE_KEY).',
      });
      return;
    }

    const { userId } = parsed.data;
    const { data, error } = await supabase
      .from('practice_sessions')
      .select('duration_seconds, created_at')
      .eq('user_id', userId);

    if (error) {
      res.status(500).json({ error: error.message });
      return;
    }

    const totalSessions = data?.length ?? 0;
    const totalSeconds = (data ?? []).reduce(
      (sum, row) => sum + (row.duration_seconds ?? 0),
      0
    );
    const lastPracticedAt =
      (data ?? [])
        .map((r) => r.created_at as string | null)
        .filter(Boolean)
        .sort()
        .at(-1) ?? null;

    res.json({ totalSessions, totalSeconds, lastPracticedAt });
  } catch (err) {
    next(err);
  }
});
```

**Step 2: Verify file compiles**

Run: `cd backend && npx tsc --noEmit`
Expected: No errors

**Step 3: Commit**

```bash
git add backend/src/routes/insights.ts
git commit -m "feat(routes): extract insights endpoint to dedicated router"
```

---

### Task 8: Update Routes Index

**Files:**
- Modify: `backend/src/routes/index.ts`

**Step 1: Update routes/index.ts to export all routers**

```typescript
import { Router } from 'express';
import { healthRouter } from './health.js';
import { sessionsRouter } from './sessions.js';
import { transcribeRouter } from './transcribe.js';
import { pdfRouter } from './pdf.js';
import { coachRouter } from './coach.js';
import { sessionLabelRouter } from './sessionLabel.js';
import { insightsRouter } from './insights.js';

export const v1Router = Router();

v1Router.use('/sessions', sessionsRouter);
v1Router.use('/transcribe', transcribeRouter);
v1Router.use('/extract-pdf', pdfRouter);
v1Router.use('/coach-notes', coachRouter);
v1Router.use('/generate-session-label', sessionLabelRouter);
v1Router.use('/insights', insightsRouter);

v1Router.get('/version', (_req, res) => {
  res.json({ name: 'presentpro-web-backend', phase: 3 });
});

export { healthRouter };
```

**Step 2: Verify file compiles**

Run: `cd backend && npx tsc --noEmit`
Expected: No errors

**Step 3: Commit**

```bash
git add backend/src/routes/index.ts
git commit -m "feat(routes): update index to mount all extracted routers"
```

---

### Task 9: Clean Up index.ts

**Files:**
- Modify: `backend/src/index.ts`

**Step 1: Rewrite index.ts to only contain server setup**

```typescript
import 'dotenv/config';
import cors from 'cors';
import express from 'express';
import { env } from './env.js';
import { healthRouter, v1Router } from './routes/index.js';
import { errorHandler, defaultLimiter } from './middleware/index.js';

export const app = express();
app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: '10mb' }));

// Apply default rate limiting to all routes
app.use(defaultLimiter);

// Mount routers
app.use('/health', healthRouter);
app.use('/v1', v1Router);

// Error handler must be last
app.use(errorHandler);

// Only start server if not in test environment
if (process.env.NODE_ENV !== 'test') {
  const port = env().PORT;
  app.listen(port, () => {
    // eslint-disable-next-line no-console
    console.log(`presentpro-web-backend listening on http://localhost:${port}`);
  });
}
```

**Step 2: Verify application still starts**

Run: `cd backend && npm run dev &` then `curl http://localhost:4000/health` then kill the process

Expected: Health check returns JSON response

**Step 3: Verify existing tests still pass**

Run: `cd backend && npm test`
Expected: All tests pass

**Step 4: Commit**

```bash
git add backend/src/index.ts
git commit -m "refactor: clean up index.ts, remove inline handlers"
```

---

## Phase 3: Comprehensive Test Coverage

### Task 10: Create Health Router Tests

**Files:**
- Create: `backend/src/routes/__tests__/health.test.ts`

**Step 1: Write health router tests**

```typescript
import { describe, it, expect, jest, beforeEach, beforeAll } from '@jest/globals';
import request from 'supertest';
import express from 'express';
import type { Application } from 'express';

// Mock env
jest.unstable_mockModule('../../env.js', () => ({
  env: jest.fn(() => ({
    GEMINI_API_KEY: 'test-key',
  })),
}));

// Mock supabase
const mockSelect = jest.fn();
const mockLimit = jest.fn();
const mockFrom = jest.fn(() => ({ select: mockSelect }));
const mockSupabaseClient = { from: mockFrom };

jest.unstable_mockModule('../../supabase.js', () => ({
  createSupabaseAdminClient: jest.fn(() => mockSupabaseClient),
}));

const { healthRouter } = await import('../health.js');
const { createSupabaseAdminClient } = await import('../../supabase.js');
const { env } = await import('../../env.js');

const mockedCreateSupabaseAdminClient = createSupabaseAdminClient as jest.MockedFunction<typeof createSupabaseAdminClient>;
const mockedEnv = env as jest.MockedFunction<typeof env>;

describe('Health Routes', () => {
  let app: Application;

  beforeAll(() => {
    app = express();
    app.use('/health', healthRouter);
  });

  beforeEach(() => {
    jest.clearAllMocks();
    mockSelect.mockReturnValue({ limit: mockLimit });
    mockLimit.mockResolvedValue({ error: null });
    mockedCreateSupabaseAdminClient.mockReturnValue(mockSupabaseClient as any);
    mockedEnv.mockReturnValue({ GEMINI_API_KEY: 'test-key' } as any);
  });

  describe('GET /health', () => {
    it('returns ok when all services are up', async () => {
      const res = await request(app).get('/health');

      expect(res.status).toBe(200);
      expect(res.body.status).toBe('ok');
      expect(res.body.services.database).toBe('up');
      expect(res.body.services.gemini).toBe('up');
      expect(res.body.version).toBe('0.1.0');
      expect(res.body.timestamp).toBeDefined();
    });

    it('returns degraded when database is down', async () => {
      mockLimit.mockResolvedValue({ error: { message: 'connection failed' } });

      const res = await request(app).get('/health');

      expect(res.status).toBe(200);
      expect(res.body.status).toBe('degraded');
      expect(res.body.services.database).toBe('down');
    });

    it('returns unconfigured when Supabase client is null', async () => {
      mockedCreateSupabaseAdminClient.mockReturnValue(null);

      const res = await request(app).get('/health');

      expect(res.status).toBe(200);
      expect(res.body.services.database).toBe('unconfigured');
    });

    it('returns unconfigured when Gemini key is missing', async () => {
      mockedEnv.mockReturnValue({} as any);

      const res = await request(app).get('/health');

      expect(res.status).toBe(200);
      expect(res.body.services.gemini).toBe('unconfigured');
    });

    it('handles database query exception', async () => {
      mockSelect.mockImplementation(() => {
        throw new Error('unexpected error');
      });

      const res = await request(app).get('/health');

      expect(res.status).toBe(200);
      expect(res.body.services.database).toBe('down');
    });
  });
});
```

**Step 2: Run test to verify it passes**

Run: `cd backend && npm test -- --testPathPattern=health.test.ts`
Expected: All tests pass

**Step 3: Commit**

```bash
git add backend/src/routes/__tests__/health.test.ts
git commit -m "test(health): add comprehensive health endpoint tests"
```

---

### Task 11: Create Transcribe Router Tests

**Files:**
- Create: `backend/src/routes/__tests__/transcribe.test.ts`

**Step 1: Write transcribe router tests**

```typescript
import { describe, it, expect, jest, beforeEach, beforeAll } from '@jest/globals';
import request from 'supertest';
import express from 'express';
import type { Application } from 'express';

// Mock env
const mockEnv = jest.fn(() => ({
  GEMINI_API_KEY: 'test-api-key',
  GEMINI_TRANSCRIBE_MODEL: 'gemini-2.0-flash',
}));

jest.unstable_mockModule('../../env.js', () => ({
  env: mockEnv,
}));

// Mock auth middleware
jest.unstable_mockModule('../../middleware/auth.js', () => ({
  authMiddleware: jest.fn((req: any, _res: any, next: any) => {
    req.user = { id: 'test-user-id' };
    next();
  }),
}));

// Mock rate limiter
jest.unstable_mockModule('../../middleware/rateLimit.js', () => ({
  transcriptionLimiter: jest.fn((_req: any, _res: any, next: any) => next()),
}));

// Mock Gemini
const mockGenerateContent = jest.fn();
const mockGetGenerativeModel = jest.fn(() => ({
  generateContent: mockGenerateContent,
}));

jest.unstable_mockModule('@google/generative-ai', () => ({
  GoogleGenerativeAI: jest.fn(() => ({
    getGenerativeModel: mockGetGenerativeModel,
  })),
}));

const { transcribeRouter } = await import('../transcribe.js');
const { errorHandler } = await import('../../middleware/errorHandler.js');

describe('Transcribe Routes', () => {
  let app: Application;

  beforeAll(() => {
    app = express();
    app.use(express.json());
    app.use('/v1/transcribe', transcribeRouter);
    app.use(errorHandler);
  });

  beforeEach(() => {
    jest.clearAllMocks();
    mockEnv.mockReturnValue({
      GEMINI_API_KEY: 'test-api-key',
      GEMINI_TRANSCRIBE_MODEL: 'gemini-2.0-flash',
    } as any);
  });

  describe('POST /v1/transcribe', () => {
    it('returns 501 when GEMINI_API_KEY is not configured', async () => {
      mockEnv.mockReturnValue({} as any);

      const res = await request(app)
        .post('/v1/transcribe')
        .attach('audio', Buffer.from('fake-audio'), 'test.webm');

      expect(res.status).toBe(501);
      expect(res.body.error).toContain('Transcription not configured');
    });

    it('returns 400 when no audio file is provided', async () => {
      const res = await request(app).post('/v1/transcribe');

      expect(res.status).toBe(400);
      expect(res.body.error).toBe('No audio file provided');
    });

    it('transcribes audio and returns tokens', async () => {
      mockGenerateContent.mockResolvedValue({
        response: {
          text: () => 'Hello world this is a test',
        },
      });

      const res = await request(app)
        .post('/v1/transcribe')
        .attach('audio', Buffer.from('fake-audio-data'), {
          filename: 'test.webm',
          contentType: 'audio/webm',
        });

      expect(res.status).toBe(200);
      expect(res.body.fullText).toBe('Hello world this is a test');
      expect(res.body.tokens).toHaveLength(6);
      expect(res.body.tokens[0].text).toBe('Hello');
      expect(res.body.tokens[0].timeOffsetSeconds).toBe(0);
    });

    it('handles empty transcription', async () => {
      mockGenerateContent.mockResolvedValue({
        response: {
          text: () => '   ',
        },
      });

      const res = await request(app)
        .post('/v1/transcribe')
        .attach('audio', Buffer.from('fake-audio-data'), {
          filename: 'test.webm',
          contentType: 'audio/webm',
        });

      expect(res.status).toBe(200);
      expect(res.body.fullText).toBe('');
      expect(res.body.tokens).toHaveLength(0);
    });

    it('handles Gemini API error', async () => {
      mockGenerateContent.mockRejectedValue(new Error('API Error'));

      const res = await request(app)
        .post('/v1/transcribe')
        .attach('audio', Buffer.from('fake-audio-data'), {
          filename: 'test.webm',
          contentType: 'audio/webm',
        });

      expect(res.status).toBe(500);
    });
  });
});
```

**Step 2: Run test to verify it passes**

Run: `cd backend && npm test -- --testPathPattern=transcribe.test.ts`
Expected: All tests pass

**Step 3: Commit**

```bash
git add backend/src/routes/__tests__/transcribe.test.ts
git commit -m "test(transcribe): add comprehensive transcribe endpoint tests"
```

---

### Task 12: Create PDF Router Tests

**Files:**
- Create: `backend/src/routes/__tests__/pdf.test.ts`

**Step 1: Write PDF router tests**

```typescript
import { describe, it, expect, jest, beforeEach, beforeAll } from '@jest/globals';
import request from 'supertest';
import express from 'express';
import type { Application } from 'express';

// Mock env
const mockEnv = jest.fn(() => ({
  GEMINI_API_KEY: 'test-api-key',
}));

jest.unstable_mockModule('../../env.js', () => ({
  env: mockEnv,
}));

// Mock auth middleware
jest.unstable_mockModule('../../middleware/auth.js', () => ({
  authMiddleware: jest.fn((req: any, _res: any, next: any) => {
    req.user = { id: 'test-user-id' };
    next();
  }),
}));

// Mock rate limiter
jest.unstable_mockModule('../../middleware/rateLimit.js', () => ({
  pdfLimiter: jest.fn((_req: any, _res: any, next: any) => next()),
}));

// Mock pdf-parse
const mockGetText = jest.fn();
const mockDestroy = jest.fn();

jest.unstable_mockModule('pdf-parse', () => ({
  PDFParse: jest.fn().mockImplementation(() => ({
    getText: mockGetText,
    destroy: mockDestroy,
  })),
}));

// Mock Gemini
const mockGenerateContent = jest.fn();

jest.unstable_mockModule('@google/generative-ai', () => ({
  GoogleGenerativeAI: jest.fn(() => ({
    getGenerativeModel: jest.fn(() => ({
      generateContent: mockGenerateContent,
    })),
  })),
}));

const { pdfRouter } = await import('../pdf.js');
const { errorHandler } = await import('../../middleware/errorHandler.js');

describe('PDF Routes', () => {
  let app: Application;

  beforeAll(() => {
    app = express();
    app.use(express.json());
    app.use('/v1/extract-pdf', pdfRouter);
    app.use(errorHandler);
  });

  beforeEach(() => {
    jest.clearAllMocks();
    mockEnv.mockReturnValue({ GEMINI_API_KEY: 'test-api-key' } as any);
    mockDestroy.mockResolvedValue(undefined);
  });

  describe('POST /v1/extract-pdf', () => {
    it('returns 400 when no file is provided', async () => {
      const res = await request(app).post('/v1/extract-pdf');

      expect(res.status).toBe(400);
      expect(res.body.error).toBe('No PDF file provided');
    });

    it('returns 400 when file is not a PDF', async () => {
      const res = await request(app)
        .post('/v1/extract-pdf')
        .attach('file', Buffer.from('not a pdf'), {
          filename: 'test.txt',
          contentType: 'text/plain',
        });

      expect(res.status).toBe(400);
      expect(res.body.error).toBe('File must be a PDF');
    });

    it('extracts text from PDF using pdf-parse', async () => {
      mockGetText.mockResolvedValue({
        text: 'This is extracted text from the PDF document with enough words to pass validation',
      });

      const res = await request(app)
        .post('/v1/extract-pdf')
        .attach('file', Buffer.from('fake-pdf-content'), {
          filename: 'test.pdf',
          contentType: 'application/pdf',
        });

      expect(res.status).toBe(200);
      expect(res.body.text).toContain('This is extracted text');
      expect(res.body.wordCount).toBeGreaterThan(0);
      expect(res.body.usedFallback).toBe(false);
    });

    it('falls back to Gemini when pdf-parse returns insufficient text', async () => {
      mockGetText.mockResolvedValue({ text: 'short' });
      mockGenerateContent.mockResolvedValue({
        response: {
          text: () => 'Extracted via Gemini with sufficient content for the test to pass properly',
        },
      });

      const res = await request(app)
        .post('/v1/extract-pdf')
        .attach('file', Buffer.from('fake-pdf-content'), {
          filename: 'test.pdf',
          contentType: 'application/pdf',
        });

      expect(res.status).toBe(200);
      expect(res.body.usedFallback).toBe(true);
    });

    it('returns 422 when both pdf-parse and Gemini fail', async () => {
      mockGetText.mockResolvedValue({ text: 'short' });
      mockEnv.mockReturnValue({} as any);

      const res = await request(app)
        .post('/v1/extract-pdf')
        .attach('file', Buffer.from('fake-pdf-content'), {
          filename: 'test.pdf',
          contentType: 'application/pdf',
        });

      expect(res.status).toBe(422);
      expect(res.body.error).toContain('Could not extract text');
    });

    it('returns 422 when Gemini returns empty text', async () => {
      mockGetText.mockResolvedValue({ text: 'short' });
      mockGenerateContent.mockResolvedValue({
        response: { text: () => '' },
      });

      const res = await request(app)
        .post('/v1/extract-pdf')
        .attach('file', Buffer.from('fake-pdf-content'), {
          filename: 'test.pdf',
          contentType: 'application/pdf',
        });

      expect(res.status).toBe(422);
    });
  });
});
```

**Step 2: Run test to verify it passes**

Run: `cd backend && npm test -- --testPathPattern=pdf.test.ts`
Expected: All tests pass

**Step 3: Commit**

```bash
git add backend/src/routes/__tests__/pdf.test.ts
git commit -m "test(pdf): add comprehensive PDF extraction endpoint tests"
```

---

### Task 13: Create Coach Router Tests

**Files:**
- Create: `backend/src/routes/__tests__/coach.test.ts`

**Step 1: Write coach router tests**

```typescript
import { describe, it, expect, jest, beforeEach, beforeAll } from '@jest/globals';
import request from 'supertest';
import express from 'express';
import type { Application } from 'express';

// Mock env
const mockEnv = jest.fn(() => ({
  GEMINI_API_KEY: 'test-api-key',
  GEMINI_COACH_MODEL: 'gemini-2.0-flash',
}));

jest.unstable_mockModule('../../env.js', () => ({
  env: mockEnv,
}));

// Mock auth middleware
jest.unstable_mockModule('../../middleware/auth.js', () => ({
  authMiddleware: jest.fn((req: any, _res: any, next: any) => {
    req.user = { id: 'test-user-id' };
    next();
  }),
}));

// Mock rate limiter
jest.unstable_mockModule('../../middleware/rateLimit.js', () => ({
  coachLimiter: jest.fn((_req: any, _res: any, next: any) => next()),
}));

// Mock prompts
jest.unstable_mockModule('../../prompts/index.js', () => ({
  buildCoachPrompt: jest.fn(() => 'mock prompt'),
}));

// Mock Gemini
const mockGenerateContent = jest.fn();

jest.unstable_mockModule('@google/generative-ai', () => ({
  GoogleGenerativeAI: jest.fn(() => ({
    getGenerativeModel: jest.fn(() => ({
      generateContent: mockGenerateContent,
    })),
  })),
}));

const { coachRouter } = await import('../coach.js');
const { errorHandler } = await import('../../middleware/errorHandler.js');

describe('Coach Routes', () => {
  let app: Application;

  beforeAll(() => {
    app = express();
    app.use(express.json());
    app.use('/v1/coach-notes', coachRouter);
    app.use(errorHandler);
  });

  beforeEach(() => {
    jest.clearAllMocks();
    mockEnv.mockReturnValue({
      GEMINI_API_KEY: 'test-api-key',
      GEMINI_COACH_MODEL: 'gemini-2.0-flash',
    } as any);
  });

  const validRequest = {
    sessionId: 'session-123',
    transcript: 'This is my presentation transcript',
    durationSeconds: 300,
  };

  describe('POST /v1/coach-notes', () => {
    it('returns 501 when GEMINI_API_KEY is not configured', async () => {
      mockEnv.mockReturnValue({} as any);

      const res = await request(app)
        .post('/v1/coach-notes')
        .send(validRequest);

      expect(res.status).toBe(501);
      expect(res.body.error).toContain('Coach notes not configured');
    });

    it('returns 400 when request body is invalid', async () => {
      const res = await request(app)
        .post('/v1/coach-notes')
        .send({ transcript: 'missing required fields' });

      expect(res.status).toBe(400);
      expect(res.body.error).toBe('Invalid request body');
    });

    it('returns 400 when sessionId is missing', async () => {
      const res = await request(app)
        .post('/v1/coach-notes')
        .send({ transcript: 'test', durationSeconds: 300 });

      expect(res.status).toBe(400);
    });

    it('generates coach notes successfully', async () => {
      mockGenerateContent.mockResolvedValue({
        response: {
          text: () => '## Feedback\n\nGreat presentation!',
        },
      });

      const res = await request(app)
        .post('/v1/coach-notes')
        .send(validRequest);

      expect(res.status).toBe(200);
      expect(res.body.notes).toContain('Great presentation');
    });

    it('handles request with all optional fields', async () => {
      mockGenerateContent.mockResolvedValue({
        response: { text: () => 'Detailed feedback' },
      });

      const res = await request(app)
        .post('/v1/coach-notes')
        .send({
          ...validRequest,
          mode: 'deca',
          decaCluster: 'marketing',
          subject: 'Marketing Campaign Analysis',
          speechStats: {
            wordCount: 500,
            fillerWordCount: 5,
            weakLanguageCount: 2,
            averageWPM: 120,
          },
          postureStats: {
            goodSeconds: 250,
            armsCrossedSeconds: 30,
            handsHiddenSeconds: 10,
            slouchingSeconds: 10,
          },
        });

      expect(res.status).toBe(200);
      expect(res.body.notes).toBe('Detailed feedback');
    });

    it('handles invalid mode gracefully', async () => {
      mockGenerateContent.mockResolvedValue({
        response: { text: () => 'feedback' },
      });

      const res = await request(app)
        .post('/v1/coach-notes')
        .send({
          ...validRequest,
          mode: 'invalidMode',
        });

      expect(res.status).toBe(400);
    });

    it('handles Gemini API error', async () => {
      mockGenerateContent.mockRejectedValue(new Error('API Error'));

      const res = await request(app)
        .post('/v1/coach-notes')
        .send(validRequest);

      expect(res.status).toBe(500);
    });
  });
});
```

**Step 2: Run test to verify it passes**

Run: `cd backend && npm test -- --testPathPattern=coach.test.ts`
Expected: All tests pass

**Step 3: Commit**

```bash
git add backend/src/routes/__tests__/coach.test.ts
git commit -m "test(coach): add comprehensive coach-notes endpoint tests"
```

---

### Task 14: Create Session Label Router Tests

**Files:**
- Create: `backend/src/routes/__tests__/sessionLabel.test.ts`

**Step 1: Write session label router tests**

```typescript
import { describe, it, expect, jest, beforeEach, beforeAll } from '@jest/globals';
import request from 'supertest';
import express from 'express';
import type { Application } from 'express';

// Mock env
const mockEnv = jest.fn(() => ({
  GEMINI_API_KEY: 'test-api-key',
}));

jest.unstable_mockModule('../../env.js', () => ({
  env: mockEnv,
}));

// Mock auth middleware
jest.unstable_mockModule('../../middleware/auth.js', () => ({
  authMiddleware: jest.fn((req: any, _res: any, next: any) => {
    req.user = { id: 'test-user-id' };
    next();
  }),
}));

// Mock Gemini
const mockGenerateContent = jest.fn();

jest.unstable_mockModule('@google/generative-ai', () => ({
  GoogleGenerativeAI: jest.fn(() => ({
    getGenerativeModel: jest.fn(() => ({
      generateContent: mockGenerateContent,
    })),
  })),
}));

const { sessionLabelRouter } = await import('../sessionLabel.js');
const { errorHandler } = await import('../../middleware/errorHandler.js');

describe('Session Label Routes', () => {
  let app: Application;

  beforeAll(() => {
    app = express();
    app.use(express.json());
    app.use('/v1/generate-session-label', sessionLabelRouter);
    app.use(errorHandler);
  });

  beforeEach(() => {
    jest.clearAllMocks();
    mockEnv.mockReturnValue({ GEMINI_API_KEY: 'test-api-key' } as any);
  });

  describe('POST /v1/generate-session-label', () => {
    it('returns 400 when prompt is missing', async () => {
      const res = await request(app)
        .post('/v1/generate-session-label')
        .send({});

      expect(res.status).toBe(400);
      expect(res.body.error).toBe('Prompt is required');
    });

    it('returns 400 when prompt is not a string', async () => {
      const res = await request(app)
        .post('/v1/generate-session-label')
        .send({ prompt: 123 });

      expect(res.status).toBe(400);
    });

    it('returns default label when GEMINI_API_KEY is not configured', async () => {
      mockEnv.mockReturnValue({} as any);

      const res = await request(app)
        .post('/v1/generate-session-label')
        .send({ prompt: 'My presentation topic' });

      expect(res.status).toBe(200);
      expect(res.body.label).toBe('Practice Session');
    });

    it('generates session label from prompt', async () => {
      mockGenerateContent.mockResolvedValue({
        response: {
          text: () => 'Marketing Strategy Overview',
        },
      });

      const res = await request(app)
        .post('/v1/generate-session-label')
        .send({ prompt: 'A presentation about marketing strategies for Q1' });

      expect(res.status).toBe(200);
      expect(res.body.label).toBe('Marketing Strategy Overview');
    });

    it('truncates label to 20 words', async () => {
      const longLabel = Array(25).fill('word').join(' ');
      mockGenerateContent.mockResolvedValue({
        response: { text: () => longLabel },
      });

      const res = await request(app)
        .post('/v1/generate-session-label')
        .send({ prompt: 'Some topic' });

      expect(res.status).toBe(200);
      expect(res.body.label.split(/\s+/).length).toBeLessThanOrEqual(20);
    });

    it('strips quotes from label', async () => {
      mockGenerateContent.mockResolvedValue({
        response: { text: () => '"Quoted Label"' },
      });

      const res = await request(app)
        .post('/v1/generate-session-label')
        .send({ prompt: 'topic' });

      expect(res.status).toBe(200);
      expect(res.body.label).toBe('Quoted Label');
    });

    it('returns default label on API error', async () => {
      mockGenerateContent.mockRejectedValue(new Error('API Error'));

      const res = await request(app)
        .post('/v1/generate-session-label')
        .send({ prompt: 'topic' });

      expect(res.status).toBe(200);
      expect(res.body.label).toBe('Practice Session');
    });

    it('returns default label when Gemini returns empty', async () => {
      mockGenerateContent.mockResolvedValue({
        response: { text: () => '' },
      });

      const res = await request(app)
        .post('/v1/generate-session-label')
        .send({ prompt: 'topic' });

      expect(res.status).toBe(200);
      expect(res.body.label).toBe('Practice Session');
    });
  });
});
```

**Step 2: Run test to verify it passes**

Run: `cd backend && npm test -- --testPathPattern=sessionLabel.test.ts`
Expected: All tests pass

**Step 3: Commit**

```bash
git add backend/src/routes/__tests__/sessionLabel.test.ts
git commit -m "test(sessionLabel): add comprehensive session-label endpoint tests"
```

---

### Task 15: Create Insights Router Tests

**Files:**
- Create: `backend/src/routes/__tests__/insights.test.ts`

**Step 1: Write insights router tests**

```typescript
import { describe, it, expect, jest, beforeEach, beforeAll } from '@jest/globals';
import request from 'supertest';
import express from 'express';
import type { Application } from 'express';

// Mock supabase
const mockSelect = jest.fn();
const mockEq = jest.fn();
const mockFrom = jest.fn();
const mockSupabaseClient = { from: mockFrom };

jest.unstable_mockModule('../../supabase.js', () => ({
  createSupabaseAdminClient: jest.fn(() => mockSupabaseClient),
}));

const { insightsRouter } = await import('../insights.js');
const { errorHandler } = await import('../../middleware/errorHandler.js');
const { createSupabaseAdminClient } = await import('../../supabase.js');

const mockedCreateSupabaseAdminClient = createSupabaseAdminClient as jest.MockedFunction<typeof createSupabaseAdminClient>;

describe('Insights Routes', () => {
  let app: Application;

  beforeAll(() => {
    app = express();
    app.use(express.json());
    app.use('/v1/insights', insightsRouter);
    app.use(errorHandler);
  });

  beforeEach(() => {
    jest.clearAllMocks();
    mockedCreateSupabaseAdminClient.mockReturnValue(mockSupabaseClient as any);
    mockFrom.mockReturnValue({ select: mockSelect });
    mockSelect.mockReturnValue({ eq: mockEq });
  });

  describe('GET /v1/insights/:userId', () => {
    const validUserId = '550e8400-e29b-41d4-a716-446655440000';

    it('returns 400 for invalid userId format', async () => {
      const res = await request(app).get('/v1/insights/not-a-uuid');

      expect(res.status).toBe(400);
      expect(res.body.error).toBe('Invalid userId');
    });

    it('returns 501 when Supabase is not configured', async () => {
      mockedCreateSupabaseAdminClient.mockReturnValue(null);

      const res = await request(app).get(`/v1/insights/${validUserId}`);

      expect(res.status).toBe(501);
      expect(res.body.error).toContain('Backend not configured');
    });

    it('returns aggregated insights for user', async () => {
      mockEq.mockResolvedValue({
        data: [
          { duration_seconds: 300, created_at: '2026-01-30T10:00:00Z' },
          { duration_seconds: 600, created_at: '2026-01-31T10:00:00Z' },
        ],
        error: null,
      });

      const res = await request(app).get(`/v1/insights/${validUserId}`);

      expect(res.status).toBe(200);
      expect(res.body.totalSessions).toBe(2);
      expect(res.body.totalSeconds).toBe(900);
      expect(res.body.lastPracticedAt).toBe('2026-01-31T10:00:00Z');
    });

    it('returns zeros when user has no sessions', async () => {
      mockEq.mockResolvedValue({
        data: [],
        error: null,
      });

      const res = await request(app).get(`/v1/insights/${validUserId}`);

      expect(res.status).toBe(200);
      expect(res.body.totalSessions).toBe(0);
      expect(res.body.totalSeconds).toBe(0);
      expect(res.body.lastPracticedAt).toBeNull();
    });

    it('handles null data from Supabase', async () => {
      mockEq.mockResolvedValue({
        data: null,
        error: null,
      });

      const res = await request(app).get(`/v1/insights/${validUserId}`);

      expect(res.status).toBe(200);
      expect(res.body.totalSessions).toBe(0);
    });

    it('returns 500 on database error', async () => {
      mockEq.mockResolvedValue({
        data: null,
        error: { message: 'Database error' },
      });

      const res = await request(app).get(`/v1/insights/${validUserId}`);

      expect(res.status).toBe(500);
      expect(res.body.error).toBe('Database error');
    });

    it('handles sessions with null duration_seconds', async () => {
      mockEq.mockResolvedValue({
        data: [
          { duration_seconds: null, created_at: '2026-01-30T10:00:00Z' },
          { duration_seconds: 300, created_at: '2026-01-31T10:00:00Z' },
        ],
        error: null,
      });

      const res = await request(app).get(`/v1/insights/${validUserId}`);

      expect(res.status).toBe(200);
      expect(res.body.totalSeconds).toBe(300);
    });
  });
});
```

**Step 2: Run test to verify it passes**

Run: `cd backend && npm test -- --testPathPattern=insights.test.ts`
Expected: All tests pass

**Step 3: Commit**

```bash
git add backend/src/routes/__tests__/insights.test.ts
git commit -m "test(insights): add comprehensive insights endpoint tests"
```

---

### Task 16: Create Error Handler Tests

**Files:**
- Create: `backend/src/middleware/__tests__/errorHandler.test.ts`

**Step 1: Write error handler tests**

```typescript
import { describe, it, expect, jest, beforeEach } from '@jest/globals';
import type { Request, Response, NextFunction } from 'express';
import { ZodError, z } from 'zod';
import { errorHandler, type AppError } from '../errorHandler.js';

describe('errorHandler', () => {
  let mockReq: Partial<Request>;
  let mockRes: Partial<Response>;
  let mockNext: NextFunction;
  let originalNodeEnv: string | undefined;

  beforeEach(() => {
    mockReq = {};
    mockRes = {
      status: jest.fn().mockReturnThis() as unknown as Response['status'],
      json: jest.fn() as unknown as Response['json'],
    };
    mockNext = jest.fn();
    originalNodeEnv = process.env.NODE_ENV;
    jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    process.env.NODE_ENV = originalNodeEnv;
    jest.restoreAllMocks();
  });

  it('handles ZodError with 400 status', () => {
    const schema = z.object({ name: z.string() });
    let zodError: ZodError;
    try {
      schema.parse({ name: 123 });
    } catch (e) {
      zodError = e as ZodError;
    }

    errorHandler(zodError!, mockReq as Request, mockRes as Response, mockNext);

    expect(mockRes.status).toHaveBeenCalledWith(400);
    expect(mockRes.json).toHaveBeenCalledWith({
      error: 'Validation error',
      details: expect.any(Array),
    });
  });

  it('handles AppError with custom status code', () => {
    const error: AppError = new Error('Not found');
    error.statusCode = 404;
    error.code = 'NOT_FOUND';

    errorHandler(error, mockReq as Request, mockRes as Response, mockNext);

    expect(mockRes.status).toHaveBeenCalledWith(404);
    expect(mockRes.json).toHaveBeenCalledWith({
      error: 'Not found',
      code: 'NOT_FOUND',
    });
  });

  it('defaults to 500 status for generic errors', () => {
    const error = new Error('Something went wrong');

    errorHandler(error, mockReq as Request, mockRes as Response, mockNext);

    expect(mockRes.status).toHaveBeenCalledWith(500);
  });

  it('hides error details in production for 500 errors', () => {
    process.env.NODE_ENV = 'production';
    const error = new Error('Internal secret error');

    errorHandler(error, mockReq as Request, mockRes as Response, mockNext);

    expect(mockRes.status).toHaveBeenCalledWith(500);
    expect(mockRes.json).toHaveBeenCalledWith({ error: 'Internal server error' });
  });

  it('shows error details in development for 500 errors', () => {
    process.env.NODE_ENV = 'development';
    const error = new Error('Debug info visible');

    errorHandler(error, mockReq as Request, mockRes as Response, mockNext);

    expect(mockRes.json).toHaveBeenCalledWith({ error: 'Debug info visible' });
  });

  it('logs error to console', () => {
    const error = new Error('Test error');

    errorHandler(error, mockReq as Request, mockRes as Response, mockNext);

    expect(console.error).toHaveBeenCalledWith('[Error]', error);
  });
});
```

**Step 2: Run test to verify it passes**

Run: `cd backend && npm test -- --testPathPattern=errorHandler.test.ts`
Expected: All tests pass

**Step 3: Commit**

```bash
git add backend/src/middleware/__tests__/errorHandler.test.ts
git commit -m "test(middleware): add comprehensive error handler tests"
```

---

### Task 17: Create Rate Limiter Tests

**Files:**
- Create: `backend/src/middleware/__tests__/rateLimit.test.ts`

**Step 1: Write rate limiter tests**

```typescript
import { describe, it, expect } from '@jest/globals';
import {
  transcriptionLimiter,
  coachLimiter,
  defaultLimiter,
  pdfLimiter,
} from '../rateLimit.js';

describe('Rate Limiters', () => {
  describe('transcriptionLimiter', () => {
    it('is defined and is a function', () => {
      expect(transcriptionLimiter).toBeDefined();
      expect(typeof transcriptionLimiter).toBe('function');
    });
  });

  describe('coachLimiter', () => {
    it('is defined and is a function', () => {
      expect(coachLimiter).toBeDefined();
      expect(typeof coachLimiter).toBe('function');
    });
  });

  describe('defaultLimiter', () => {
    it('is defined and is a function', () => {
      expect(defaultLimiter).toBeDefined();
      expect(typeof defaultLimiter).toBe('function');
    });
  });

  describe('pdfLimiter', () => {
    it('is defined and is a function', () => {
      expect(pdfLimiter).toBeDefined();
      expect(typeof pdfLimiter).toBe('function');
    });
  });
});
```

**Step 2: Run test to verify it passes**

Run: `cd backend && npm test -- --testPathPattern=rateLimit.test.ts`
Expected: All tests pass

**Step 3: Commit**

```bash
git add backend/src/middleware/__tests__/rateLimit.test.ts
git commit -m "test(middleware): add rate limiter smoke tests"
```

---

## Phase 4: Final Verification

### Task 18: Run Full Test Suite and Verify Coverage

**Step 1: Run all tests**

Run: `cd backend && npm test`
Expected: All tests pass

**Step 2: Run tests with coverage**

Run: `cd backend && npm run test:coverage`
Expected: Coverage report generated

**Step 3: Verify application starts correctly**

Run: `cd backend && npm run dev &` then `sleep 3` then `curl http://localhost:4000/health` then `pkill -f "node.*src/index.ts"`
Expected: Health check returns valid response

**Step 4: Final commit**

```bash
git add -A
git commit -m "chore: complete scalable endpoint refactor with comprehensive tests"
```

---

## Summary

This plan delivers:

1. **Test Infrastructure** (Tasks 1-2)
   - Reusable test helpers
   - Unified test script

2. **Route Extraction** (Tasks 3-9)
   - `transcribe.ts` - Audio transcription
   - `pdf.ts` - PDF text extraction
   - `coach.ts` - AI coaching notes
   - `sessionLabel.ts` - Session title generation
   - `insights.ts` - User analytics
   - Clean `index.ts` (~30 lines)

3. **Comprehensive Tests** (Tasks 10-17)
   - Health endpoint tests
   - Transcribe endpoint tests
   - PDF endpoint tests
   - Coach endpoint tests
   - Session label endpoint tests
   - Insights endpoint tests
   - Error handler tests
   - Rate limiter tests

4. **Verification** (Task 18)
   - Full test suite run
   - Coverage report
   - Application startup verification

**Final Structure:**
```
backend/src/
├── index.ts              # ~30 lines (server setup only)
├── __tests__/
│   └── helpers.ts        # Test utilities
├── routes/
│   ├── index.ts          # Router aggregation
│   ├── health.ts
│   ├── sessions.ts
│   ├── transcribe.ts     # NEW
│   ├── pdf.ts            # NEW
│   ├── coach.ts          # NEW
│   ├── sessionLabel.ts   # NEW
│   ├── insights.ts       # NEW
│   └── __tests__/
│       ├── sessions.test.ts
│       ├── health.test.ts      # NEW
│       ├── transcribe.test.ts  # NEW
│       ├── pdf.test.ts         # NEW
│       ├── coach.test.ts       # NEW
│       ├── sessionLabel.test.ts # NEW
│       └── insights.test.ts    # NEW
└── middleware/
    └── __tests__/
        ├── auth.test.ts
        ├── errorHandler.test.ts # NEW
        └── rateLimit.test.ts    # NEW
```
