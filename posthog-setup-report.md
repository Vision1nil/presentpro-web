# PostHog post-wizard report

The wizard has completed a deep integration of PostHog into your PresentPro Web project. This integration includes:

- **Client-side initialization** via `instrumentation-client.ts` (Next.js 15+ recommended approach)
- **Server-side tracking** using `posthog-node` for authentication events
- **User identification** that links anonymous events to authenticated users
- **Reverse proxy rewrites** to bypass ad blockers and ensure reliable event delivery
- **Error tracking** via `capture_exceptions` for client-side errors

## Events Implemented

| Event Name | Description | File Path |
|------------|-------------|-----------|
| `user_signed_in` | User successfully logged in to their account | `frontend/src/app/login/actions.ts` |
| `user_signed_out` | User signed out of their account | `frontend/src/app/app/actions.ts` |
| `practice_session_started` | User started a practice session (DECA, interview, or general presentation) | `frontend/src/app/app/custom-practice/session/hooks/useSessionFlow.ts` |
| `practice_session_completed` | User completed a practice session | `frontend/src/app/app/custom-practice/session/hooks/useSessionFinalization.ts` |
| `coach_notes_generated` | AI coach notes were generated for a session | `frontend/src/app/app/custom-practice/transcript/page.tsx` |
| `coach_chat_message_sent` | User sent a message in the AI coach chat | `frontend/src/components/coach/ChatInterface.tsx` |
| `deca_cluster_selected` | User selected a DECA cluster for practice | `frontend/src/app/app/drills/deca/page.tsx` |
| `deca_event_selected` | User selected a specific DECA event | `frontend/src/app/app/drills/deca/page.tsx` |
| `improvement_chat_started` | User started a conversation in the improvements chat | `frontend/src/app/app/improvements/ChatInterface.tsx` |
| `profile_updated` | User updated their profile information | `frontend/src/app/app/profile/ProfileForm.tsx` |

## Files Created/Modified

### New Files
- `frontend/instrumentation-client.ts` - PostHog client-side initialization
- `frontend/src/lib/posthog-server.ts` - PostHog server-side client utility
- `frontend/src/components/PostHogIdentify.tsx` - User identification component

### Modified Files
- `frontend/next.config.mjs` - Added reverse proxy rewrites and skipTrailingSlashRedirect
- `frontend/.env.local` - PostHog environment variables (already configured)
- `frontend/.env.example` - Added PostHog variable templates
- `frontend/src/app/app/layout.tsx` - Added PostHogIdentify component for authenticated users
- `frontend/src/app/login/actions.ts` - Added login tracking and user identification
- `frontend/src/app/app/actions.ts` - Added sign out tracking
- `frontend/src/app/app/profile/SignOutCard.tsx` - Added PostHog reset on sign out
- Plus event tracking in session, coach, drills, and profile components

## Next steps

We've built some insights and a dashboard for you to keep an eye on user behavior, based on the events we just instrumented:

### Dashboard
- [Analytics basics](https://us.posthog.com/project/309585/dashboard/1265958) - Core analytics dashboard for PresentPro

### Insights
- [User Authentication Activity](https://us.posthog.com/project/309585/insights/VpRW3brD) - Track daily sign-ins and sign-outs
- [Practice Session Activity](https://us.posthog.com/project/309585/insights/rZUdhBSx) - Track sessions started vs completed
- [Practice Session Completion Funnel](https://us.posthog.com/project/309585/insights/fEIpKTNu) - Session start to completion conversion rate
- [AI Coach Engagement](https://us.posthog.com/project/309585/insights/4rKIPf16) - Coach notes and chat message activity
- [DECA Drill Engagement](https://us.posthog.com/project/309585/insights/chGa2MtZ) - DECA cluster and event selection tracking

### Agent skill

We've left an agent skill folder in your project at `.claude/skills/posthog-nextjs-app-router/`. You can use this context for further agent development when using Claude Code. This will help ensure the model provides the most up-to-date approaches for integrating PostHog.
