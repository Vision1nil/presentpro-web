# PresentPro — Feedback Chat + LLM Coach Notes (v1 PRD)

## Goal
After a Self Practice session ends, let the user optionally generate post-session "Coach Notes" in a chat-style experience. This is where PresentPro integrates an LLM while keeping the core product privacy-first and real-time friendly.

## Core Principles
- **Opt-in + transparent:** The user explicitly chooses to generate feedback and can see what will be sent.
- **Post-session only:** No LLM calls during live coaching.
- **Deterministic-first:** App shows deterministic stats first (pace/fillers/gesture durations). LLM adds richer coaching.
- **Personalized, not templated:** Provide structure as guidance, but feedback must adapt to the session content + metrics.

## Scope (v1)
### In scope
- Transcript Review screen ends with two primary actions:
  - **Return home**
  - **Get feedback** (opens Feedback Chat)
- Feedback Chat screen with:
  - Initial "Generate feedback" action
  - Assistant response rendered as chat bubbles (not a rigid report UI)
  - Optional user follow-ups ("How do I improve my opening?", etc.)
- Backend via **Supabase Edge Function** (no API keys on-device).
- Subject routing:
  - **DECA roleplay**: uses DECA prompt architecture (router → domain).
  - **All other subjects**: uses a general coach prompt with open-ended output requirements.

### Not in scope (v1)
- Per-event DECA PI lists / event-specific judging nuance packs.
- Token-optimized transcript summarization (we will send full transcript for now).
- Multi-modal analysis (video upload, audio upload).
- Streaming responses (nice-to-have).

## User Experience

### Entry Point: Transcript Review → Feedback
After the user finishes a Self Practice session and lands on Transcript Review:
- Bottom buttons (2):
  1) **Return home**
  2) **Get feedback**

Transcript Review already supports editing the transcript; in v1, we treat the edited transcript as the text that gets sent.

### DECA Pickers (Setup Screen)
If the user selects **DECA** as the subject on setup, show DECA-specific inputs that make feedback materially better.

**Required**
- **Cluster** (picker): Marketing | Finance | Hospitality & Tourism | Business Management & Administration | Entrepreneurship
- **Scenario description** (text): required; enforce a minimum length (ex: at least 10 words) so the router can build a usable Case Card.

**Optional (v1.1+)**
- Event type (picker)
- User role (picker/text)
- Judge persona (friendly / skeptical / time-pressed)

### Screen: Feedback Chat (Coach Notes)
This screen should feel like a focused "coach conversation", not generic ChatGPT.

**Layout**
- Header:
  - Title: "Coach Notes"
  - Subtitle: subject (and DECA cluster if selected)
  - A small "Privacy" pill that opens a "What we send" sheet
- Body:
  - Chat transcript (assistant + user bubbles)
  - The first assistant bubble explains what it will do and asks the user to confirm sending data
- Bottom:
  - If not generated yet: a single primary button **Generate feedback**
  - After generated: a message composer with **Send** (follow-up questions)

**States**
- Empty state: shows intro assistant message + "Generate feedback" CTA.
- Loading: shows typing indicator + disables composer.
- Success: assistant message appended.
- Error: non-scary error bubble with retry and a secondary "Return home".

**Response Style Requirements**
- Conversational, coach-like tone.
- Allowed to use light structure (short headings or bullets) but **must not** behave like a rigid form.
- Always prioritize what matters most for score improvement, based on the actual session content and metrics.

**Trust / Privacy UI**
- Before the first request, show a "What we send" summary:
  - Transcript text (editable earlier on Transcript Review)
  - Timing/tokens metadata (duration, token count estimate)
  - Metrics summary (pace, filler counts, pauses, gesture durations)
  - DECA Case Card (if DECA)
- Explicit consent control (one-time per request):
  - "I agree to send this to generate feedback" (toggle or confirmation modal)
- Copy for v1:
  - "We don't store your transcript on our servers. We send it only to generate feedback."

## DECA Prompt Architecture (v1)
DECA feedback uses two conceptual prompt layers:

1) **Router (Case Card generator)**
- Input: `scenarioDescription` + `cluster` (+ optional role/judge persona later)
- Output: Case Card used as the factual anchor for coaching:
  - `scenarioSummary`, `objective`, `constraints`, `assumptions`, `successMetrics`, `recommendedPlanShape`, `focusTags`
- Safety: if scenario is vague, router must label assumptions and avoid fabricating specifics.

2) **DECA Domain Coach**
- System prompt: `deca_core` + `cluster_pack_{cluster}` (+ optional `output_contract`)
- User payload: Case Card + transcript + metrics (+ optional real-time feedback events)
- Output: chat-style coaching that is judge-aligned and session-specific.

Reference docs:
- `docs/DECA_LLM/deca_core_prompt.md`
- `docs/DECA_LLM/plan.md`
Cluster packs (current drafts):
- `docs/DECA_LLM/marketing_cluster.md`
- `docs/DECA_LLM/finance_cluster.md`
- `docs/DECA_LLM/hospitality_tourism.md`
- `docs/DECA_LLM/business_admin.md`
- `docs/DECA_LLM/entrepreneurship.md`

## Non-DECA Prompt Architecture (v1)
For any subject that is not DECA:
- Use a single "General PresentPro Coach" system prompt.
- Keep output guidance open-ended:
  - prioritize the biggest issues
  - cite evidence from transcript (timestamps when available)
  - give a few concrete rewrites and practice actions
- Avoid heavy structure; do not require strict sections or JSON.

## Data Contract (App → Edge Function)

### Request (conceptual)
- `subject`: one of the app's practice subjects
- `mode`: self-practice mode metadata (duration, etc.)
- `scenarioDescription`: (optional, required for DECA; enforce a min length in UI)
- `deca`: (only if subject is DECA)
  - `cluster`: required picker
  - `caseCard`: optional if router runs server-side; otherwise include router inputs only
- `transcript`:
  - `fullText`: the transcript the user reviewed/edited
  - `tokens`: optional (word-level timestamps); may be large
  - `chunks`: recommended v1 default for payload size (8–10 second chunks with start time + text)
- `speechMetrics`: pace, filler counts, pause stats
- `bodyMetrics`: gesture/posture duration stats (v1 can be partial)
- `realTimeFeedbackEvents`: optional, timestamped, rate-limited (later)
- `conversation`:
  - `history`: list of {role, content} for follow-up chat

### Response (conceptual)
- `assistantMessage`: a single assistant message to append to chat
- `debug`: optional (server-side only), never shown to the user by default

## Backend Implementation (Supabase Edge Function)

### LLM Provider (v1)
Use **Gemini Flash** (your "Gemini 3 Flash") from inside the Supabase Edge Function.

- **No on-device key:** the iOS app never contains an LLM key.
- **Env vars (Edge Function):**
  - `GEMINI_API_KEY` (required)
  - `GEMINI_MODEL` (optional; default: `gemini-3-flash-preview`)
- **Model choice:** keep the model name configurable so we can switch Flash variants without app updates.

### Local vs Hosted (what changes)
- **Local Supabase dev:**
  - You run `supabase start` (Docker) and `supabase functions serve <fn>` (Deno) on your machine.
  - Secrets are loaded from an env file when serving functions.
  - Recommended local secret location: `supabase/functions/.env` (auto-loaded) or `supabase functions serve --env-file <path>`.
- **Hosted Supabase (production):**
  - Edge functions run on Supabase infrastructure.
  - Secrets are stored via `supabase secrets set ...` (or dashboard) and are injected at runtime.
  - The iOS app ships only `SUPABASE_URL` + `SUPABASE_ANON_KEY` (these are not secret); the Gemini key never ships.

### Hosted Setup Steps (Production)
Use hosted Supabase Edge Functions for production so the app never ships the Gemini API key.

**Pre-reqs**
- Supabase project created (hosted).
- App already uses Supabase Auth (so requests to the function include a valid user JWT).

**1) Add Edge Function secrets (Dashboard)**
In the Supabase dashboard:
1. Open your project.
2. Go to **Project Settings** → **Edge Functions** (wording may vary; look for "Functions" / "Edge Functions").
3. Add secrets:
   - `GEMINI_API_KEY` = your Gemini key
   - (Optional) `GEMINI_MODEL` = `gemini-3-flash-preview` (only set this if you want to override the default)
4. Save.

Notes:
- Your repo root `.env` is not automatically used by hosted functions; secrets must be set in the dashboard or via CLI.
- Do not store Gemini keys in the iOS app bundle, `Info.plist`, or shipped config files.

**2) Create + deploy the function**
You have two common deployment options:

- **Option A (CLI-first, recommended):**
  1. `supabase link --project-ref <your-project-ref>`
  2. `supabase functions new coach-feedback`
  3. Implement `coach-feedback` to call Gemini and return `{ assistantMessage, conversationId?, serverRequestId? }`.
  4. `supabase functions deploy coach-feedback`

- **Option B (Dashboard-created function):**
  1. Go to **Edge Functions** in the dashboard.
  2. Create a function named `coach-feedback`.
  3. Paste your function code (must read `GEMINI_API_KEY` from env).
  4. Deploy.

**3) Apply DB migrations (if needed)**
If you want to store DECA cluster on the remote `practice_sessions` row:
- Ensure the hosted DB has `practice_sessions.deca_cluster` applied (migration already exists in this repo).

**4) Verify (smoke test)**
From a signed-in client (preferred), call:
- `POST /functions/v1/coach-feedback` with the same request shape the iOS app will send.

If you test with curl, you must include:
- `Authorization: Bearer <user_access_token>`
- `apikey: <SUPABASE_ANON_KEY>`

If verification fails:
- confirm secrets exist in dashboard
- confirm function is deployed
- confirm the request includes a valid Supabase session token

### Gemini Request Shape (recommended)
In the edge function, represent the composed prompt as:
- `system_instruction`: the combined system prompt (DECA core + cluster pack + optional output contract, or general coach)
- `contents`: the user payload and any follow-up conversation turns

Keep the iOS app payload model-independent; the edge function is responsible for translating it into Gemini's expected request body.

Example (conceptual):
```json
{
  "system_instruction": { "parts": [{ "text": "<system prompt>" }] },
  "contents": [
    { "role": "user", "parts": [{ "text": "<case card + transcript + metrics>" }] },
    { "role": "user", "parts": [{ "text": "<optional follow-up question>" }] }
  ]
}
```

### Function: `coach-feedback` (name can vary)
- Auth: require Supabase JWT; reject unauthenticated requests.
- Rate limits (v1): per-user limits to prevent abuse (basic implementation acceptable).
- Secrets:
  - `GEMINI_API_KEY` stored in Supabase env vars (never in the iOS app).
- Logging:
  - Log request metadata (subject, payload size, timing) but avoid storing transcript text in logs.
  - Return request IDs for debugging user reports.

### API Sketch (recommended)
- `POST /functions/v1/coach-feedback`
  - Request: `FeedbackRequest`
  - Response: `FeedbackResponse`

**`FeedbackRequest` (high-level)**
- `subject` (string)
- `conversationId` (uuid, optional)
- `messageHistory` ([{role, content}])
- `sessionContext` (object)
  - `durationSeconds`
  - `scenarioDescription` (required for DECA)
  - `decaCluster` (required for DECA)
- `transcript` (object)
  - `fullText`
  - `chunks` ([{startSeconds, text}])
- `metrics` (object)
  - `speech`
  - `body`
  - `events` (optional)

**`FeedbackResponse`**
- `conversationId` (uuid)
- `assistantMessage` (string)
- `serverRequestId` (string)

### Execution Flow (v1)
1) Validate input (subject present, transcript non-empty, DECA fields present if subject == DECA).
2) Build `messages` for the model:
   - If DECA: run router step (either internal prompt call or deterministic server logic) to produce Case Card, then call DECA domain coach.
   - Else: call general coach.
3) Call **Gemini Flash** `generateContent` with a message list representing the system instructions + user payload.
4) Return a single assistant message.

### Gemini Edge Function Notes (implementation requirement)
- Use the Gemini REST API from the edge function.
- Pass the key via request header (recommended) or query param; do not expose it to the client.
- Parse the response into a single assistant message string (join parts if needed).
- Keep a strict "no transcript logging" rule.

Minimal call outline (conceptual):
```ts
const apiKey = Deno.env.get("GEMINI_API_KEY")!
const model = Deno.env.get("GEMINI_MODEL") ?? "<gemini-flash-model-name>"

const res = await fetch(
  `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
  {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-goog-api-key": apiKey,
    },
    body: JSON.stringify(geminiRequestBody),
  }
)
```

### Error Handling
- Model/provider errors: return a safe message + `retryable = true`.
- Input too large: return a helpful message suggesting transcript trimming and/or chunk mode (and log a TODO for transcript simplification tooling).
- Timeouts: return retryable error and recommend trying again.

## Prompt Versioning (v1)
- Every request should include:
  - `promptVersion` (e.g., `deca_v1`, `general_v1`)
  - `appVersion` (optional)
- This lets us evolve prompt logic without breaking stored conversations.

## iOS Implementation Notes (v1)

### Where this lives in the app
- Self Practice flow currently ends at `TranscriptReviewView`.
- Add a new "Feedback Chat" step/screen after review.

### Data building on-device (before sending)
- Prefer sending **chunked transcript** instead of full token arrays:
  - Use the existing transcript chunking approach (similar to Transcript Review "Show timestamps").
  - Chunks are easier for the model to cite and reduce payload size.
- Compute and attach speech stats from `SpeechStatsAnalyzer`.
- Attach any available gesture/posture durations (even if coarse in v1).

### Storage
- Store "Coach Notes" conversation locally (SwiftData) so the user can revisit without re-calling the LLM.
- Provide a delete control to remove coach notes and associated transcript sessions.

## Success Metrics (v1)
- % of users who tap "Get feedback" after a transcript session.
- % of users who complete opt-in and generate feedback successfully.
- Median time to first token (or first response) and failure rate.
- Qualitative: user reports that feedback feels "DECA-judge aligned" and "specific".

## Open Questions
- Streaming vs single-shot: keep v1 single-shot; add streaming later if UX demands it.
- Where the router lives:
  - v1 can run router + domain inside the edge function.
  - Later, move some router logic on-device if it becomes deterministic enough.
- Should we persist Case Cards locally for DECA sessions (recommended for consistent re-renders)?

## TODO / Future Improvements
- Add a "Simplify transcript" pathway to reduce payload size:
  - UX: a small button in Feedback Chat (before generating) to create a condensed version (chunked + key moments).
  - Implementation: on-device chunking + optional short summary generation (opt-in).
- Add DECA event picker and event-specific packs (PIs and judging nuance).
- Add response streaming and partial rendering.
