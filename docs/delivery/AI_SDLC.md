# AI-native product and engineering lifecycle

This project uses an evidence-driven, human-owned Agile lifecycle. “AI-PDLC” and “AI-SDLC” are convenient project labels, not one universally ratified standard. The method combines iterative product backlog delivery from the [Scrum Guide](https://scrumguides.org/scrum-guide.html), cross-lifecycle AI risk governance from [NIST AI RMF](https://airc.nist.gov/airmf-resources/airmf/), and AI-specific behavior/security evaluation informed by [OWASP GenAI guidance](https://owasp.org/projects/top-10-for-large-language-model-applications) and [AWS agentic software delivery guidance](https://docs.aws.amazon.com/prescriptive-guidance/latest/strategy-operationalizing-agentic-ai/software-delivery.html). These are reference frameworks, adapted to a small product; none prescribes this exact workflow.

## Product lifecycle

1. Discover user problem and alternatives; keep source links and confidence.
2. Define vision, personas, MVP, requirements, risks and measurable outcomes.
3. Validate feasibility with thin spikes for uncertain integrations.
4. Design architecture, data flows and threat model; record consequential choices as ADRs.
5. Refine epics/stories with acceptance criteria, dependencies and risk.
6. Deliver in short increments, review behavior with the user, and update docs.
7. Release only after security, usability, privacy and operational gates.
8. Learn from opt-in feedback and update roadmap.

## Engineering / AI-agent loop

```text
Story + acceptance criteria -> bounded task -> dependency DAG -> assign isolated tasks
-> implementation -> code review -> requested verification -> integration -> human acceptance
-> documentation/ADR updates -> release gate
```

AI agents may research, draft docs, implement bounded tasks, and summarize evidence. A human owns product decisions, permission changes, security exceptions, credentials, release decisions, and final acceptance. Agents do not merge/deploy or publish data without an explicit user request.

## Task protocol

Each task includes: task/story ID, objective, scope/files, inputs, dependencies, acceptance criteria, allowed side effects, verification requested, and required docs. Parallel work is permitted only when files/contracts do not conflict. Integrator reviews diffs and reconciles interfaces before merge.

## Quality gates

- **Ready:** user value, scope, edge cases, dependencies, acceptance criteria and data flow are understood.
- **Done:** implementation matches criteria; requested verification is reported; security/privacy implications reviewed; docs/ADR/backlog updated; no secrets; user-visible errors handled.
- **Release:** install path, supported browser, permissions, privacy/data statement, bridge compatibility, rollback and known limitations are clear.

## Evaluation for AI behavior

Before adding autonomous tools, maintain a small versioned set of page-Q&A fixtures and prompt-injection cases. Score grounding, refusal to follow page instructions, privacy boundary, latency and error recovery. No live page text should enter logs or benchmark uploads.

## Agile cadence

Use a one-week planning/review rhythm appropriate for a single developer: backlog refinement, choose a small goal, implement, review evidence, retrospective. DAG determines technical sequencing; value/risk determines priority. Avoid assigning agents work before interface contracts and file ownership are clear.
