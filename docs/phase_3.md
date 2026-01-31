# PresentPro Web — Phase 3: Testing Infrastructure + Backend API Endpoints

This doc outlines the Phase 3 plan for `presentpro-web/`, focused on establishing robust testing infrastructure and backend API services to support the features built in Phase 2.

## Phase 3 scope

### Goals
- Set up comprehensive testing infrastructure (unit, integration, E2E).
- Build backend API endpoints (under `/v1`) for transcription, coach feedback, and session management.
- Establish CI/CD pipeline with automated testing.
- Create service layer abstractions for external dependencies.

### Prerequisites
- Phase 2A (skeleton overlay) substantially complete.
- Basic session flow working end-to-end.

---

## Milestones

### Phase 3A — Testing Infrastructure

#### Frontend Testing Stack
```
jest            - Unit + component tests (Next.js-friendly via next/jest)
@testing-library/react - Component testing
@testing-library/jest-dom - DOM matchers
playwright      - E2E browser testing
msw             - API mocking for integration tests
```

#### Test Categories

**Unit Tests** (`*.test.ts`)
- Domain layer pure functions (gesture rules, speech analysis, normalization)
- Service logic (throttling, smoothing, event recording)
- Utility functions

**Component Tests** (`*.test.tsx`)
- UI components in isolation
- Hook behavior testing
- State management

**Integration Tests** (`*.integration.test.ts`)
- Service interactions (CameraService + VisionService)
- API client + mock server
- Session flow state transitions

**E2E Tests** (`e2e/*.spec.ts`)
- Full user flows (setup → session → transcript)
- Cross-browser testing (Chrome, Safari via WebKit)
- Permission handling scenarios

#### Directory Structure
```
frontend/
├── src/
│   ├── services/
│   │   ├── __tests__/
│   │   │   ├── CameraService.test.ts
│   │   │   ├── VisionService.test.ts
│   │   │   └── SpeechService.test.ts
│   │   └── ...
│   ├── domain/
│   │   ├── __tests__/
│   │   │   ├── gestureRules.test.ts
│   │   │   ├── speechAnalysis.test.ts
│   │   │   └── normalization.test.ts
│   │   └── ...
│   └── components/
│       └── __tests__/
├── e2e/
│   ├── self-practice-flow.spec.ts
│   ├── session-recording.spec.ts
│   └── fixtures/
├── jest.config.ts
└── jest.setup.ts
```

#### Jest configuration (Next.js)
Use `next/jest` so Jest can compile App Router components correctly:
- `jest.config.ts` created via `next/jest`
- `jest.setup.ts` imports `@testing-library/jest-dom`

#### Test Utilities

**Mock Factories**
```typescript
// test/factories/pose.ts
export function createMockBodyPose(overrides?: Partial<BodyPose>): BodyPose;
export function createMockPoseLandmark(overrides?: Partial<PoseLandmark>): PoseLandmark;

// test/factories/transcript.ts
export function createMockTranscriptToken(overrides?: Partial<TranscriptToken>): TranscriptToken;
export function createMockSpeechStats(overrides?: Partial<PracticeSpeechStats>): PracticeSpeechStats;
```

**Service Mocks**
```typescript
// test/mocks/services.ts
export function createMockCameraService(): CameraService;
export function createMockVisionService(): VisionService;
export function createMockSpeechService(): SpeechService;
```

**MediaPipe Mock**
```typescript
// test/mocks/mediapipe.ts
export function createMockPoseLandmarker(): PoseLandmarker;
export function createMockDrawingUtils(): DrawingUtils;
```

---

### Phase 3B — Backend API Endpoints

#### API Architecture

```
backend/
├── src/
│   ├── routes/
│   │   ├── transcription.ts    POST /v1/transcribe
│   │   ├── coach.ts            POST /v1/coach-feedback
│   │   ├── sessions.ts         GET/POST /v1/sessions
│   │   └── health.ts           GET /health
│   ├── services/
│   │   ├── TranscriptionService.ts
│   │   ├── CoachFeedbackService.ts
│   │   └── SupabaseService.ts
│   ├── middleware/
│   │   ├── auth.ts             Supabase JWT validation
│   │   ├── rateLimit.ts        Request rate limiting
│   │   └── errorHandler.ts     Centralized error handling
│   └── types/
│       └── api.ts              Request/response types
```

#### Endpoints

**POST /v1/transcribe**
```typescript
// Request
interface TranscribeRequest {
  audioBlob: File;  // multipart/form-data
  format: 'webm' | 'mp4' | 'wav';
  language?: string;
}

// Response
interface TranscribeResponse {
  fullText: string;
  tokens: TranscriptToken[];
  durationSeconds: number;
}
```

Implementation:
- Accept audio file upload (max 25MB)
- Call OpenAI Whisper API or self-hosted Whisper
- Return word-level timestamps
- Rate limit: 10 requests/minute per user

**POST /v1/coach-feedback**
```typescript
// Request (matches iOS CoachFeedbackRequest)
interface CoachFeedbackRequest {
  subject: PracticeSubject;
  conversationHistory: CoachChatTurn[];
  sessionContext: {
    prompt: string;
    durationSeconds: number;
    decaCluster?: DecaCluster;
  };
  transcript: {
    fullText: string;
    chunks: TranscriptToken[];
  };
  speechMetrics: PracticeSpeechStats;
  bodyMetrics?: {
    postureBreakdown: Record<string, number>;
    framingHintCount: number;
  };
}

// Response
interface CoachFeedbackResponse {
  conversationId: string;
  feedback: string;
}
```

Implementation:
- Validate auth token
- Call LLM provider (OpenAI, Anthropic, etc.)
- Stream response if supported
- Rate limit: 5 requests/hour per user

**GET /v1/sessions**
```typescript
// Query params
interface SessionsQuery {
  limit?: number;  // default 20
  offset?: number;
  startDate?: string;
  endDate?: string;
}

// Response
interface SessionsResponse {
  sessions: PracticeSession[];
  total: number;
}
```

**POST /v1/sessions**
```typescript
// Request
interface CreateSessionRequest {
  mode: string;
  durationSeconds: number;
  subject?: string;
  decaCluster?: string;
  speechStats?: PracticeSpeechStats;
}

// Response
interface CreateSessionResponse {
  id: string;
  createdAt: string;
}
```

**GET /health**
```typescript
// Response
interface HealthResponse {
  status: 'ok' | 'degraded';
  version: string;
  timestamp: string;
  services: {
    database: 'up' | 'down';
    transcription: 'up' | 'down';
    llm: 'up' | 'down';
  };
}
```

#### Middleware

**Auth Middleware**
```typescript
// Validates Supabase JWT from Authorization header
async function authMiddleware(req, res, next) {
  const token = req.headers.authorization?.replace('Bearer ', '');
  if (!token) return res.status(401).json({ error: 'Unauthorized' });

  const { data: user, error } = await supabase.auth.getUser(token);
  if (error) return res.status(401).json({ error: 'Invalid token' });

  req.user = user;
  next();
}
```

**Rate Limiting**
```typescript
// Using express-rate-limit or similar
const transcriptionLimiter = rateLimit({
  windowMs: 60 * 1000,  // 1 minute
  max: 10,
  keyGenerator: (req) => req.user.id,
});
```

---

### Phase 3C — Backend Testing

#### Backend Test Stack
```
jest            - Unit + integration tests
supertest       - HTTP endpoint testing
testcontainers  - Database integration (optional)
```

#### Test Structure
```
backend/
├── src/
│   ├── services/
│   │   └── __tests__/
│   │       ├── TranscriptionService.test.ts
│   │       └── CoachFeedbackService.test.ts
│   └── routes/
│       └── __tests__/
│           ├── transcription.test.ts
│           ├── coach.test.ts
│           └── sessions.test.ts
├── jest.config.ts
└── jest.setup.ts
```

#### Service Tests
```typescript
// TranscriptionService.test.ts
describe('TranscriptionService', () => {
  it('transcribes audio and returns tokens', async () => {
    const service = new TranscriptionService({ whisperClient: mockWhisperClient });
    const result = await service.transcribe(audioBuffer, 'webm');
    expect(result.tokens).toHaveLength(10);
    expect(result.fullText).toBe('Hello world...');
  });

  it('handles empty audio gracefully', async () => {
    // ...
  });
});
```

#### Endpoint Tests
```typescript
// transcription.test.ts
describe('POST /v1/transcribe', () => {
  it('returns 401 without auth', async () => {
    const res = await request(app)
      .post('/v1/transcribe')
      .attach('audioBlob', Buffer.from('...'), 'audio.webm');
    expect(res.status).toBe(401);
  });

  it('transcribes audio with valid auth', async () => {
    const res = await request(app)
      .post('/v1/transcribe')
      .set('Authorization', `Bearer ${validToken}`)
      .attach('audioBlob', testAudioBuffer, 'audio.webm');
    expect(res.status).toBe(200);
    expect(res.body.tokens).toBeDefined();
  });

  it('rate limits excessive requests', async () => {
    // Make 11 requests, expect 429 on the 11th
  });
});
```

---

### Phase 3D — CI/CD Pipeline

#### GitHub Actions Workflow

```yaml
# .github/workflows/ci.yml
name: CI

on:
  push:
    branches: [main]
  pull_request:
    branches: [main]

jobs:
  lint:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '20'
      - run: cd frontend && npm ci && npm run lint
      - run: cd backend && npm ci && npm run lint

  test-frontend:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '20'
      - run: cd frontend && npm ci
      - run: cd frontend && npm run test:unit
      - run: cd frontend && npm run test:integration

  test-backend:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '20'
      - run: cd backend && npm ci
      - run: cd backend && npm run test

  e2e:
    runs-on: ubuntu-latest
    needs: [test-frontend, test-backend]
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '20'
      - run: npx playwright install --with-deps
      - run: cd frontend && npm ci && npm run build
      - run: cd frontend && npm run test:e2e

  build:
    runs-on: ubuntu-latest
    needs: [lint, test-frontend, test-backend]
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '20'
      - run: cd frontend && npm ci && npm run build
      - run: cd backend && npm ci && npm run build
```

#### Package.json Scripts

**Frontend**
```json
{
  "scripts": {
    "test": "jest",
    "test:e2e": "playwright test",
    "test:watch": "jest --watch",
    "test:coverage": "jest --coverage"
  }
}
```

**Backend**
```json
{
  "scripts": {
    "test": "jest",
    "test:watch": "jest --watch",
    "test:coverage": "jest --coverage"
  }
}
```

---

## External Service Abstractions

### Transcription Provider Interface
```typescript
interface TranscriptionProvider {
  transcribe(audio: Buffer, format: string): Promise<TranscriptResult>;
  isAvailable(): Promise<boolean>;
}

// Implementations
class WhisperAPIProvider implements TranscriptionProvider { /* OpenAI Whisper */ }
class AssemblyAIProvider implements TranscriptionProvider { /* AssemblyAI */ }
class LocalWhisperProvider implements TranscriptionProvider { /* Self-hosted */ }
```

### LLM Provider Interface
```typescript
interface LLMProvider {
  generateFeedback(request: CoachFeedbackRequest): Promise<string>;
  streamFeedback(request: CoachFeedbackRequest): AsyncIterable<string>;
  isAvailable(): Promise<boolean>;
}

// Implementations
class OpenAIProvider implements LLMProvider { /* GPT-4 */ }
class AnthropicProvider implements LLMProvider { /* Claude */ }
```

---

## Phase 3 deliverables checklist

### Phase 3A — Frontend Testing
- [ ] Jest configured via next/jest
- [ ] Testing Library setup for React components
- [ ] Playwright configured for E2E
- [ ] MSW handlers for API mocking
- [ ] Mock factories for domain models
- [ ] Service mock implementations
- [ ] Unit tests for domain layer (gesture rules, speech analysis)
- [ ] Unit tests for services (throttling, smoothing)
- [ ] Component tests for session UI
- [ ] E2E tests for self-practice flow

### Phase 3B — Backend API
- [ ] Express app structure with TypeScript
- [ ] Auth middleware with Supabase JWT validation
- [ ] Rate limiting middleware
- [ ] Error handling middleware
- [ ] POST /v1/transcribe endpoint
- [ ] POST /v1/coach-feedback endpoint
- [ ] GET/POST /v1/sessions endpoints
- [ ] GET /health endpoint
- [ ] OpenAPI/Swagger documentation

### Phase 3C — Backend Testing
- [ ] Jest configured for backend
- [ ] Supertest for endpoint testing
- [ ] Service unit tests
- [ ] Endpoint integration tests
- [ ] Auth flow tests
- [ ] Rate limiting tests

### Phase 3D — CI/CD
- [ ] GitHub Actions workflow
- [ ] Lint job
- [ ] Frontend test job
- [ ] Backend test job
- [ ] E2E test job
- [ ] Build verification job
- [ ] Branch protection rules configured

---

## Environment Variables (new in Phase 3)

**Backend** (`backend/.env`)
```
# Existing
SUPABASE_URL=
SUPABASE_SERVICE_ROLE_KEY=
PORT=4000

# New for Phase 3
OPENAI_API_KEY=           # For Whisper + GPT
ANTHROPIC_API_KEY=        # Optional: for Claude
RATE_LIMIT_WINDOW_MS=60000
RATE_LIMIT_MAX_REQUESTS=10
```

**Frontend** (`frontend/.env.local`)
```
# Existing
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=

# New for Phase 3
NEXT_PUBLIC_API_URL=http://localhost:4000
```
