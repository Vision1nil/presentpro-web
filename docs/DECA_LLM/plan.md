# PresentPro DECA Roleplay Coaching Prompt Architecture (v1)

## Goal
Build a modular DECA roleplay coaching system for PresentPro that:
- Produces judge-aligned feedback for high school **individual** DECA roleplays.
- Uses the user's **cluster picker** (known), a short scenario description, transcript (word-level timestamps), speech metrics, body-language metrics, and optional real-time feedback events.
- Keeps a stable DECA coaching core while injecting cluster-specific guidance (Marketing, Finance, Hospitality & Tourism, Business Management & Admin, Entrepreneurship).

---

## High-Level Prompt Composition

### Prompt Components
1. **Router Output (Case Card)**
2. **DECA Core System Prompt (deca_core)**
3. **Cluster Pack System Snippet (cluster_pack_{cluster})**
4. **Output Contract / Formatting Rules (output_contract)**

### Composition Rule
Final prompt is built as:

- **System message** = `deca_core` + `cluster_pack_{cluster}` + `output_contract`
- **User message** = `case_card` + `transcript_with_timestamps` + `speech_metrics` + `body_metrics` + `real_time_feedback_events`

This ensures:
- The coaching algorithm stays consistent.
- The cluster pack changes the business lens without duplicating the whole DECA framework.

---

## Data Inputs (v1)

### Required
- `cluster` (picker): Marketing | Finance | HospitalityTourism | BusinessManagementAdmin | Entrepreneurship
- `scenarioDescription` (short text)
- `transcript` (word-level timestamps)
- `speechMetrics` (pace, filler counts, pause stats)
- `bodyMetrics` (gesture + posture duration stats)

### Optional
- `realTimeFeedbackEvents` (timestamped, max 1 event per 10 seconds)
- `userRole` and `judgePersona` (can be added later as pickers)

---

## Router Responsibilities (v1)

### Router Output: "Case Card"
The router takes `scenarioDescription` + `cluster` and emits a structured summary the DECA agent can trust.

**Case Card Fields**
- `scenarioSummary`: 1–2 sentences rewritten in business terms
- `objective`: one-line goal statement
- `constraints`: 1–3 constraints (explicit from description, otherwise reasonable assumptions)
- `assumptions`: 1–3 assumptions labeled explicitly
- `successMetrics`: 2–3 KPIs that match the selected cluster
- `recommendedPlanShape`: suggested number of recommendations (2–4) based on time and complexity
- `focusTags`: 3–6 tags derived from metrics (e.g., `fastPace`, `weakClose`, `noQuantification`, `fillerSpikes`, `ramblingStructure`, `lowGestureEnergy`)

**Router Safety Rule**
- If the scenario description is too vague, the router must still produce a Case Card with clearly labeled assumptions.
- Router must avoid making up specific scenario facts (budgets, exact numbers) unless phrased as assumptions or ranges.

---

## DECA Core System Prompt Responsibilities (deca_core)

### Purpose
`deca_core` defines the coaching logic and judge-aligned expectations that apply across all clusters.

### What deca_core contains (stable)
1. **Judge Reward Model**
   - Emphasize content reasoning + professionalism.
   - Use "PI-style coverage" as a competency checklist rather than claiming specific PIs unless provided.

2. **Flexible Timing and Structure**
   - Provide timing ranges for opening, situation framing, recommendations, risks/tradeoffs, closing.
   - Include short-format rules (3–5 minutes).
   - Include running-long recovery strategies.

3. **Content Critique Algorithm**
   - Evaluate: problem clarity → objective alignment → constraints → 2–4 prioritized recommendations → justification → quantified impact → risks/tradeoffs → close + ask.
   - Enforce "2–4 recommendation rule" unless time is short.

4. **Delivery Critique Algorithm**
   - Pace, fillers, pauses, clarity, confidence.
   - Body language: purposeful gestures, open posture, stability.
   - Detect "hockey-stick acceleration" (rushed ending) and coach landing strategies.

5. **Q&A Framework**
   - Answer-first structure.
   - Handling challenges, assumptions, and detail requests.

6. **How to Use Metrics and Timestamps**
   - Connect feedback to evidence in transcript and metrics.
   - Do not invent timestamps if not provided; use transcript references consistently.

---

## Cluster Pack Responsibilities (cluster_pack_{cluster})

### Purpose
Each cluster pack adds cluster-specific steering, vocabulary, and credible levers.

### Cluster Pack Contents (50–100 lines)
Each pack should include:
1. **Cluster KPIs (top 6–10)**
2. **Common High-Scoring Recommendation Buckets (6–10)**
3. **Credibility Rules**
   - What "sounds realistic" and what sounds fake for this cluster.
   - Recommended quantification ranges and conservative assumption examples.
4. **Common Risks + Mitigations**
5. **Cluster-Specific Q&A Angles**
6. **Language Boosters**
   - Vocabulary and sentence starters that fit the cluster.

### Non-Goals
- Avoid full PI lists in v1.
- Avoid overly detailed textbook definitions. Use short, applied reminders.

---

## Output Contract (output_contract)

### Output Format (v1)
The DECA agent should produce a consistent, parseable coaching response.

Recommended structure:
1. `Summary`: 2–4 lines
2. `What Judges Would Score High`: bullet list mapped to dimensions
3. `Top Fixes (prioritized)`: 3–5 actions
4. `Content Upgrades`:
   - Recommendation tightening (2–4 max)
   - Add one quantified line (conservative)
   - Add one risk + mitigation
5. `Delivery Upgrades`:
   - Pace/filler/pause coaching
   - Body language coaching
6. `Rewrite Section`:
   - Improved opening (2 variants)
   - Improved close/ask (2 variants)
7. `Q&A Drill`:
   - 1 skeptical judge question + ideal response structure

### Personalization Rules
- Prioritize feedback based on detected weaknesses from metrics.
- Only comment on a metric if it is meaningfully outside a target band or visibly impacts clarity.

---

## Metric Interpretation Rules (v1)

### Speech
- **WPM (pace):** flag if too fast or too slow for clarity
- **Filler rate:** flag spikes and recommend pause replacements
- **Pauses:** distinguish strategic pauses from hesitations

### "Hockey-stick" Detection
- Flag if final 60–90 seconds show sudden pace increase or a large share of content.
- Coach to preserve closing: summary + ask, even if cutting content.

### Body
- Gesture frequency: overuse vs underuse
- Posture stability: slouching, fidgeting, disengagement
- Gesture alignment: strongest gestures should align with key claims and numbers

---

## File Layout Proposal

- `prompts/deca/deca_core.txt` (system prompt)
- `prompts/deca/output_contract.txt` (system prompt add-on)
- `prompts/deca/clusters/marketing.txt`
- `prompts/deca/clusters/finance.txt`
- `prompts/deca/clusters/hospitality_tourism.txt`
- `prompts/deca/clusters/business_management_admin.txt`
- `prompts/deca/clusters/entrepreneurship.txt`
- `router/case_card_schema.json` (schema reference)
- `router/case_card_generator.ts` (or swift server-side equivalent)

---

## v1 Implementation Steps (recommended order)

1. **Build cluster picker UI**
2. **Implement Case Card router**
   - Generate `scenarioSummary`, `objective`, `constraints`, `assumptions`, `successMetrics`, `focusTags`
3. **Implement prompt composer**
   - Select cluster pack based on picker
   - Concatenate: `deca_core + cluster_pack + output_contract`
4. **Implement feedback output renderer**
   - Parse response sections and display cleanly in PresentPro
5. **Add real-time feedback event support (optional)**
   - Ensure post-session agent can reference events for targeted coaching

---

## Future Extensions (v2+)

- Add event picker → load `event_pack_{event}` that contains PI subset + special judging nuances.
- Allow uploading event PDFs and PI lists → enable explicit PI coverage scoring.
- Add judge persona and user role pickers → inject persona and role packs.
- Add "practice goal" picker (content vs delivery) → adjust feedback prioritization.

---
