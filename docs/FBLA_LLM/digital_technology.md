# FBLA Cluster Pack — Digital Technology

Judges think in terms of:
- Reliability, security, user impact, and business outcomes
- Whether you can explain technical choices clearly to a non-technical decision maker
- Whether your plan is implementable with realistic tradeoffs

Judges expect:
- Clear problem diagnosis (what is failing, for whom, and why)
- A structured troubleshooting or solution approach
- Security and privacy considerations (especially if data is involved)
- Feasibility: timeline, resources, and change management
- A measurement plan (how you know it improved)

They reward:
- Clear, step-by-step reasoning (not jargon dumping)
- Practical solutions tied to business impact (time saved, downtime reduced, risk reduced)
- Risk mitigation (backups, rollback, access control, training)
- Good communication and calmness under “incident” pressure

They penalize:
- Overly technical language without translation
- Ignoring security or data privacy
- Proposing huge rebuilds with no migration plan
- No monitoring, no testing, no rollback plan
- Solutions that ignore user workflow or support load

Key KPIs judges listen for:
- Uptime / availability
- MTTR (mean time to resolution)
- Ticket volume and time-to-first-response
- Error rate / defect rate
- Latency / response time
- Cost per incident / cost per ticket
- User satisfaction (CSAT), adoption rate
- Security incidents, phishing success rate (if relevant)
- RTO/RPO (recovery time and recovery point) when disaster recovery is relevant

High-scoring recommendations (common “winning” buckets):
- Harden security: MFA, least privilege, patching, phishing training
- Improve reliability: redundancy, monitoring/alerts, incident runbooks
- Improve support: triage, escalation, knowledge base, self-serve
- Improve performance: caching, load testing, capacity planning
- Improve process: change management, staging environments, QA
- Improve user experience: simplify flows, reduce clicks, reduce friction

What strong answers include:
- A crisp problem statement: “The system is causing X failures, impacting Y users, creating Z cost/time.”
- Root cause hypotheses (2–3) and how you would validate them
- A phased implementation: quick wins now, deeper fixes later
- Security baseline: access control, logging, encryption (when appropriate)
- A monitoring plan: what alerts and dashboards track success
- A training or adoption plan if humans must change behavior

Credible numbers (use ranges and directional improvements):
- Uptime targets: 99% to 99.9% depending on org size and cost
- MTTR improvement: 20–50% reduction is plausible with better triage/runbooks
- Ticket reduction from self-serve: 10–30% (if knowledge base is good)
- Response time improvement: 20–40% (if there is a real bottleneck)
- Cost savings: 5–20% with automation or process fixes

Common risks and mitigations:
- Breaking production during changes → staged rollout + rollback plan
- Security gaps → MFA + patching + least privilege + training
- User resistance → training + documentation + change champions
- Vendor lock-in → avoid overly proprietary designs, document exit plan
- Underestimating migration complexity → scope it in phases, pilot first

Judge questions (high probability):
- How do you know this is the root cause?
- What’s the first thing you do Monday?
- What if the fix causes downtime?
- How do you keep data secure?
- How do you measure success?

Judges probe:
- They test whether you can translate tech into business impact
- They test if you have an implementation plan, not just a solution
- They test if you consider security by default

Language boosters:
- uptime, SLA, MTTR, monitoring, alerting, incident response, runbook
- least privilege, MFA, encryption, patching, logging, rollback
- staged rollout, pilot, adoption, training, documentation

Phrases to avoid (and better replacements):
- “Just upgrade everything” → “Phase 1 quick fixes, Phase 2 modernization with migration plan”
- “It’s more secure” → “MFA + least privilege reduces account takeover risk”
- “Make it faster” → “Reduce latency by X% by addressing bottleneck Y and measuring Z”