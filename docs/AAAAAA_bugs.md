this is going to be used to list a bunch of bugs/fixes that i will get to throughout time

1) you can upload pdfs beyond character limit (eg your at 13k characters, upload something thats 5k it just resets to 2.5k or sum)
2) look at sessions carrying over text when reloading, leaving coming back etc 
3) camera doesnt initialize sometimes, just says u didnt allow camera and when u press try again just stays loading without doing anything 
4) buttons in drills dont have like the click button show up until ur very much hovering over it making the website feel clunky - multiple other spots this happens too
5) icons are horrible need to be fixed ASAP 
6) fo rthe interview scenarios it shouldnt show quesitons until the prep time starts
7) for the general interview at least and probably most of the scenarios it should allow input for who the intrviewer is (like position) and what you are interviewing for and then ai should use this to slightly edit the quesitons. 
8) interview questions screen looks very bummy like in the drills. ui overhaul is SOOOO necessary
9) need to overhaul the system prompt and the overall chat - probably limit initial feedback to like 300 words and then update chatting system prompt to have more information and also update base tier to have like 20 messages instead of 10 
10) build pricing page - have access to all features in initial testing at 10$ for now and then later will have features gated under paywall 
11) add a list of things to give to the chat bot that thye shoudl always have throughout message compacts etc - things like how long DECA/FBLA/HOSA presentations are
12) go through all of the links from the deca practice drills a lot of them are weird, also make it so that you cnat go to anywehere except PDFs in the drill frames



13) AI cost control - limit per-user usage based on pricing tier. Current token burn per request:

| Endpoint | Gemini calls/req | Max output tokens/call |
|---|---|---|
| POST /coach | up to 3 (perf indicators + feedback + transcript context) | 1200 + 1200 + 5000 |
| POST /coachChat | up to 3 (suggested Qs + rolling summary + chat reply) | 1024 + 2000 + 375 |
| POST /improvements/chat | up to 3 (opening msg + suggestions + reply) | 1800 + 180 + 1800 |
| GET /improvements/analysis | up to N+2 (per-session summaries + aggregation + repair) | 300*N + 1400 + 1400 |

Gate by tier: chat message limits, coach feedback limits, analysis refresh limits, etc.

14) No AI response output validation (possible XSS risk if any frontend path renders unsafely) — fix if an issue

15) Weak Zod validation on POST /v1/sessions (sessions.ts:39-50):
- `mode` accepts any string — should be z.enum(['jobInterviewPrep', 'deca']) like the coach endpoint already does. FIXED.
- `durationSeconds` had no upper bound — capped at 1500 (25 min). FIXED.
- `subject` and `decaCluster` are unbounded strings — theoretical max is ~10MB (Express body-parser limit). Real fix is rate-limiting how many sessions a user can create (e.g. max X per day/hour) rather than just capping string length, since an authenticated user could still spam many requests with large payloads.


Future Improvements:
1) Label parts of the transcript
2) Add during-session chunked streaming for video uploads (currently uploads after session ends)
