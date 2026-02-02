# PresentPro HOSA Coaching Prompt Architecture

## Goal

Build a modular HOSA competitive events coaching system for PresentPro that:
- Produces judge-aligned feedback for high school individual HOSA spoken/presentation events
- Uses the user's **event picker** (known), transcript (word-level timestamps), speech metrics, body-language metrics, and optional real-time feedback events
- Keeps a stable HOSA coaching core while injecting event-specific guidance

---

## High-Level Prompt Composition

### Prompt Components
1. **Router Output (Event Card)**
2. **HOSA Core System Prompt (hosa_core)**
3. **Event Pack System Snippet (event_pack_{event})**
4. **Output Contract / Formatting Rules (output_contract)**

### Composition Rule

Final prompt is built as:

- **System message** = `hosa_core` + `event_pack_{event}` + `output_contract`
- **User message** = `event_card` + `transcript_with_timestamps` + `speech_metrics` + `body_metrics` + `real_time_feedback_events`

This ensures:
- The coaching algorithm stays consistent across events
- The event pack changes the rubric focus and content guidance without duplicating the whole HOSA framework

---

## Data Inputs

### Required
- `eventType` (picker): prepared_speaking | researched_persuasive | job_seeking_skills | extemporaneous_speaking | health_career_photography | clinical_specialty
- `targetDuration` (from event rules): 3 | 4 | 5 | 6 minutes
- `transcript` (word-level timestamps)
- `speechMetrics` (pace, filler counts, pause stats)
- `bodyMetrics` (gesture + posture duration stats)

### Optional
- `topic` (for prepared speaking, researched persuasive)
- `focusArea` (user's self-identified improvement area)
- `division` (middleSchool | secondary | postsecondary)
- `competitionLevel` (practice | regional | state | ilc)
- `realTimeFeedbackEvents` (timestamped, max 1 event per 10 seconds)

---

## Router Responsibilities

### Router Output: "Event Card"

The router takes `eventType` + any user-provided context and emits a structured summary the HOSA agent can trust.

**Event Card Fields**
- `eventType`: Selected event from picker
- `targetDuration`: Max time for this event
- `rulesReference`: Key rules (materials allowed, handshakes, etc.)
- `rubricWeights`: Content %, Organization %, Delivery %
- `topicIfApplicable`: Annual theme or debate topic
- `focusTags`: 3-6 tags derived from metrics (e.g., `fastPace`, `weakClose`, `fillerSpikes`, `noHealthcareTerminology`, `shortContent`)
- `coachingPriorities`: Ranked list based on event rubric

---

## HOSA Core Responsibilities (hosa_core.md)

### What hosa_core contains (stable across all events)

1. **Judge Reward Model**
   - Healthcare content accuracy
   - Professional delivery
   - Structure and organization
   - The "IT factor" (passion, authenticity)

2. **Universal Delivery Criteria**
   - Voice evaluation (5 points standard)
   - Stage Presence evaluation (5 points standard)
   - Diction/Pronunciation/Grammar (5 points standard)

3. **Content Strategy Framework**
   - Healthcare evidence hierarchy
   - Terminology standards
   - Ethical considerations

4. **Language Standards**
   - Phrases to avoid
   - Professional replacements
   - Filler elimination

5. **Q&A Framework**
   - AER response method
   - Common question types
   - Composure techniques

6. **Metric Interpretation Rules**
   - Pace targets (130-150 WPM optimal)
   - Filler thresholds
   - Pause analysis
   - Body language signals
   - Hockey-stick detection

---

## Event Pack Responsibilities

### What each event pack contains (50-100 lines)

1. **Event Overview**
   - Format, time limit, divisions
   - Total points and rubric weights

2. **What Judges Reward**
   - Event-specific success factors
   - From actual ILC judge feedback

3. **Rubric Breakdown**
   - Point allocation by section
   - Excellent performance indicators

4. **Timing Allocation**
   - Section breakdown for this event's time limit

5. **High-Scoring Content Patterns**
   - Event-specific templates and examples
   - What strong responses include

6. **Common Failure Modes**
   - Event-specific mistakes
   - Fixes for each

7. **Coaching Priorities**
   - Ranked by rubric point value

### Available Event Packs

| Event | File | Time | Key Focus |
|-------|------|------|-----------|
| Prepared Speaking | `prepared_speaking.md` | 5 min | Theme integration, personal connection |
| Researched Persuasive | `researched_persuasive.md` | 4 min | Persuasiveness, unique arguments |
| Job Seeking Skills | `job_seeking_skills.md` | 5 min | STAR responses, professional presence |
| Extemporaneous Speaking | `extemporaneous_speaking.md` | 4 min | Structure despite limited prep |
| Health Career Photography | `health_career_photography.md` | 3 min | Healthcare system connections |
| Clinical Specialty | `clinical_specialty.md` | 6 min | Career understanding, skill video |

---

## Output Contract

### Output Format

The HOSA agent should produce a consistent, parseable coaching response.

Recommended structure:
1. `Summary`: 2-4 lines overall assessment
2. `What Judges Would Score High`: Bullet list mapped to rubric dimensions
3. `Top Fixes (prioritized)`: 3-5 actions ranked by rubric impact
4. `Content Upgrades`:
   - Healthcare terminology improvements
   - Evidence/citation additions
   - Structure tightening
5. `Delivery Upgrades`:
   - Pace/filler/pause coaching
   - Body language coaching
6. `Rewrite Section`:
   - Improved opening (2 variants)
   - Improved close (2 variants)
7. `Event-Specific Coaching`:
   - Rubric-aligned feedback for this event type
8. `Q&A Prep` (if applicable):
   - 1-2 likely judge questions + ideal response structure

### Personalization Rules
- Prioritize feedback based on detected weaknesses from metrics
- Weight feedback by rubric point values
- Only comment on a metric if it meaningfully impacts scoring

---

## File Layout

```
docs/HOSA_LLM/
├── hosa_core.md                    # Core coaching system
├── prepared_speaking.md            # Event pack
├── researched_persuasive.md        # Event pack
├── job_seeking_skills.md           # Event pack
├── extemporaneous_speaking.md      # Event pack
├── health_career_photography.md    # Event pack
├── clinical_specialty.md           # Event pack
└── plan.md                         # This file
```

---

## Implementation Steps

1. **Build event picker UI**
   - User selects from 6 spoken/presentation events

2. **Implement Event Card router**
   - Generate `eventType`, `targetDuration`, `rubricWeights`, `focusTags`, `coachingPriorities`

3. **Implement prompt composer**
   - Select event pack based on picker
   - Concatenate: `hosa_core + event_pack_{event} + output_contract`

4. **Implement feedback output renderer**
   - Parse response sections and display cleanly in PresentPro

5. **Add real-time feedback event support (optional)**
   - Ensure post-session agent can reference events for targeted coaching

---

## Future Extensions

- Add more events as needed (Health Career Preparation for Middle School, etc.)
- Add topic/theme picker for events with annual topics
- Add division picker (Middle School, Secondary, Postsecondary) for calibrated expectations
- Add competition level picker (practice, regional, state, ILC) for rigor adjustment
- Allow uploading event PDFs → enable explicit rubric scoring
- Add "practice goal" picker (content vs delivery) → adjust feedback prioritization

---

## Comparison to DECA/FBLA Structure

| Component | DECA | FBLA | HOSA |
|-----------|------|------|------|
| Core prompt | deca_core.md | fbla_core.md | hosa_core.md |
| Cluster/Event packs | 5 clusters (Marketing, Finance, etc.) | 11 clusters | 6 events (speaking/interview types) |
| Differentiation | Business domain lens | Business domain lens | Event format + healthcare accuracy |
| Terminology focus | Business/industry | Business/technology | Medical/clinical |
| Evidence standard | Business metrics | Business metrics | Healthcare research hierarchy |
