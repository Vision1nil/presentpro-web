# Team Roleplay Diarization Design

Date: 2026-03-26
Status: Validated design

## Problem Statement

PresentPro currently treats session transcripts as single-speaker text. That blocks an important requested use case: DECA team roleplays and two-person pitch practice where the platform must distinguish what each student said. The product needs to support both single-speaker and dual-speaker sessions without degrading existing solo flows or turning transcript, checkpoint, and coaching code into a tangled special-case system.

## User-Visible Outcome

- Users can continue running normal single-speaker sessions with no extra complexity.
- DECA team roleplay drills can be marked as two-speaker sessions through event metadata.
- DECA custom practice has an explicit toggle for `Is this a team roleplay?`
- Team-roleplay sessions show `Speaker 1` and `Speaker 2` on the final transcript/review experience.
- Coaching receives the speaker-labeled transcript when available.
- If speaker separation fails, the session still works and the review page shows a safe warning plus the merged transcript.

## Explicit Non-Goals

- No per-speaker analytics in v1.
- No custom names like "me" / "partner" in v1.
- No judge/interviewer diarization logic in v1.
- No requirement to display speaker labels during the live session UI.
- No requirement to enable diarization for all sessions.
- No broad refactor that merges all DECA metadata into one new abstraction unless concrete duplication forces it.

## Key Product Decisions

- Support both single-speaker and dual-speaker sessions.
- Dual-speaker mode is enabled only for DECA team roleplay drill flows and the DECA custom-practice toggle.
- Dual-speaker sessions assume exactly two student speakers.
- Final review transcript correctness matters more than how transcript state is managed internally.
- Long sessions must still open fast, so checkpoint-time transcript data remains important.
- Failure behavior is soft: if diarization is weak or unusable, review and coaching still work with fallback transcript content and a warning.

## Source Of Truth For Team Roleplay Activation

There should be one normalized session-level concept:

- `isTeamRoleplay: boolean`
- `expectedSpeakerCount: 2 | null`

This should be set from either:

- DECA drill event metadata for TDM events
- DECA custom-practice setup toggle

Downstream transcript, checkpoint, transcription, and coaching paths should depend on these normalized session flags rather than repeating TDM code checks in multiple files.

## DECA Team Roleplay Events

The first implementation slice is to add the TDM events as first-class metadata so admin generation and drills can target them.

Events:

- `BLTDM` Business Law and Ethics Team Decision Making
- `BTDM` Buying and Merchandising Team Decision Making
- `ETDM` Entrepreneurship Team Decision Making
- `FTDM` Financial Services Team Decision Making
- `HTDM` Hospitality Services Team Decision Making
- `MTDM` Marketing Management Team Decision Making
- `STDM` Sports and Entertainment Marketing Team Decision Making
- `TTDM` Travel and Tourism Team Decision Making

Seed/source links are maintained in [tdm_links.md](/Users/harshit/coding/presentpro-web/docs/DECA_LLM/tdm_links.md).

## Data Flow Summary

### 1. Metadata and setup

- Add the eight TDM events to backend DECA event metadata so admin catalog generation can target them.
- Add the same events to frontend DECA cluster/event metadata so they appear in drills under the correct clusters.
- Mark these events as team roleplays through metadata.
- Add the DECA custom-practice toggle and map it to the same normalized session flag.

### 2. Session start

- When a session starts, persist whether it is a team roleplay.
- Single-speaker sessions continue using the existing path.
- Team-roleplay sessions activate speaker-aware transcript handling.

### 3. Live checkpointing

- Continue incremental checkpointing for long-session responsiveness.
- For team-roleplay sessions, preserve speaker-aware transcript segments when available.
- Keep a merged text representation for backward compatibility and fallback handling.
- Treat checkpoint transcript state as provisional, not canonical.

### 4. Finalization

- Team-roleplay sessions run final diarized transcription using AssemblyAI with speaker diarization enabled.
- The finalized diarized transcript becomes the canonical review transcript.
- If the finalized diarized transcript differs from provisional checkpoint assembly, the finalized version wins.

### 5. Review and coaching

- Final review page renders speaker-separated utterances as `Speaker 1` / `Speaker 2`.
- Coaching consumes the canonical speaker-labeled transcript when available.
- If canonical speaker separation is unavailable, fall back to merged transcript plus warning.

## Transcript Model Design

Current shared transcript models only support merged text plus flat tokens. That is not sufficient for diarization.

V1 should extend the transcript contract to support both:

- merged transcript content for compatibility
- speaker-segmented content for team-roleplay sessions

Recommended shape:

- Keep `fullText`
- Keep flat `tokens` for compatibility where useful
- Add `utterances` or `segments` with:
  - stable order
  - `speakerId` such as `speaker_1` or `speaker_2`
  - text
  - start/end timing
  - optional token list

Important constraint:

- Single-speaker sessions must not be forced through team-roleplay-only logic.
- Team-roleplay support should extend the transcript contract rather than replace the existing one.

## Provider Strategy

AssemblyAI remains the transcription provider for this feature.

Recommended provider behavior:

- Keep current base model unless a specific AssemblyAI limitation forces a model change.
- For team-roleplay sessions, enable speaker diarization on the relevant AssemblyAI paths.
- Preserve provider-specific parsing inside the AssemblyAI service adapter rather than leaking diarization-specific response shapes into route handlers or UI components.

This keeps provider details isolated and makes the rest of the app depend on PresentPro-owned transcript types instead of raw provider payloads.

## Failure Behavior Summary

### Fail open with warning

If a team-roleplay session returns:

- only one speaker
- missing utterances
- unstable or unusable speaker labels
- provider fallback path without diarization

Then the product should:

- keep the session reviewable
- show the merged transcript
- display a warning that speaker separation was unavailable for this session
- continue allowing coaching

### Canonical precedence

- If provisional checkpoint speaker segmentation exists but final transcription returns a better canonical result, the canonical result replaces it for review and coaching.

## Security Implications

- Do not trust any speaker count or speaker identity supplied by the client as transcript truth.
- The client may signal that a session is a team roleplay, but canonical transcript content must come from validated backend/provider processing.
- All existing auth and ownership controls for session and transcript endpoints remain unchanged.
- New transcript fields must remain scoped to the authenticated user's session records and checkpoint rows.

## Performance Considerations

- Do not enable diarization for all sessions.
- Restrict team-roleplay diarization to explicit team-roleplay flows.
- Keep long-session responsiveness by continuing checkpoint-based transcript assembly.
- Avoid duplicating expensive provider work for single-speaker sessions.
- Isolate transcript parsing and assembly logic into small modules or helpers instead of expanding already-large route files with additional branching.

## Complexity Control And File Design

This feature can become tangled quickly if transcript logic, DECA metadata, and provider-specific parsing all get mixed together. The implementation should keep clear boundaries:

- DECA event metadata changes stay in DECA metadata files.
- Session activation logic stays near session creation/setup normalization.
- Provider response parsing stays in AssemblyAI service modules.
- Transcript contract transformations stay in transcript-focused helpers or types.
- Review-page rendering stays in UI components and route orchestration.

Avoid turning any single file into the feature hub. In particular:

- Do not pile all team-roleplay branching into one large route handler.
- Do not encode TDM event lists in multiple unrelated files without one clear metadata source per layer.
- Do not leak raw AssemblyAI utterance structures directly into frontend page code.

## Recommended Implementation Sequence

### Slice 1: TDM metadata and activation

- Add TDM events to backend DECA event metadata.
- Add TDM events to frontend DECA cluster metadata.
- Mark TDM events as team roleplays.
- Add DECA custom-practice team-roleplay toggle.
- Persist normalized session flags.

### Slice 2: transcript contract extension

- Extend shared transcript types to support speaker-segmented transcript data.
- Keep backward compatibility for existing single-speaker sessions and consumers.

### Slice 3: checkpoint support

- Extend checkpoint payloads and assembly logic to preserve speaker-aware segments for team-roleplay sessions.
- Preserve merged transcript fallback.

### Slice 4: canonical finalization

- Enable diarization for team-roleplay final transcription.
- Store canonical speaker-labeled transcript.
- Reconcile provisional checkpoint transcript with finalized transcript.

### Slice 5: review and coaching

- Render `Speaker 1` / `Speaker 2` in the final transcript UI.
- Pass labeled transcript to coaching.
- Add soft warning behavior when speaker separation is unavailable.

## Testing Strategy

### Metadata

- Verify all eight TDM events appear in admin generation summary and DECA drill cluster pages.
- Verify custom-practice toggle correctly sets the team-roleplay session flag.

### Single-speaker regression

- Verify existing solo DECA and non-DECA sessions continue working unchanged.
- Verify transcript and coaching paths still operate when no speaker segments exist.

### Team-roleplay transcript behavior

- Verify checkpoint transcript assembly accepts speaker-labeled segments.
- Verify finalized diarized transcript replaces provisional transcript when both exist.
- Verify final review page shows `Speaker 1` / `Speaker 2`.

### Failure behavior

- Verify weak or missing diarization produces merged transcript plus warning.
- Verify coaching still runs in fallback mode.

## Rollback Considerations

- If speaker-aware transcript changes prove unstable, the product can temporarily disable team-roleplay diarization while keeping TDM event metadata and setup toggle in place.
- Backward-compatible transcript contracts reduce rollback risk because merged transcript paths remain intact.

## Open Follow-Up Items

- Confirm the exact cluster mapping for each TDM event in frontend DECA event metadata.
- Decide whether TDM seeds will be created manually first or generated from [tdm_links.md](/Users/harshit/coding/presentpro-web/docs/DECA_LLM/tdm_links.md) by a follow-up ingestion path.
- Decide whether canonical diarized transcript should be persisted directly on `practice_sessions`, in a dedicated structured transcript field, or through a separate transcript artifact store.

## Recommended Next Step

Start implementation with the metadata slice:

- backend TDM event metadata
- frontend TDM event metadata
- DECA custom-practice team-roleplay toggle
- normalized session flag persistence

This creates the activation foundation before touching checkpoint or transcription contracts.
