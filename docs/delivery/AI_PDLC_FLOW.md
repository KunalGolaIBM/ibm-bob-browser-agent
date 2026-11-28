# AI product development lifecycle and Agile operating flow

**Version:** 0.1 · **Applied to:** IBM Bob Browser Agent · **Updated:** 2026-11-28

This project uses an iterative product lifecycle with AI governance and engineering evidence at every stage. “AI-PDLC” is the name of this project's tailored process, not a claim that there is one universal AI product lifecycle standard.

## Lifecycle flow and gates

```mermaid
flowchart TD
 A[1 Discover problem and market] --> G1{Gate 1: problem and evidence}
 G1 -->|Ready| B[2 Define product and MVP]
 B --> G2{Gate 2: user value, scope, success measures}
 G2 -->|Ready| C[3 Validate feasibility and risks]
 C --> G3{Gate 3: uncertain integrations tested}
 G3 -->|Ready| D[4 Design architecture, data flow, threat model]
 D --> G4{Gate 4: architecture and security review}
 G4 -->|Ready| E[5 Refine epics, stories and tasks]
 E --> G5{Gate 5: Definition of Ready}
 G5 -->|Ready| F[6 Sprint plan and dependency DAG]
 F --> H[7 Implement bounded work, parallel only when independent]
 H --> I[8 Integrate, review and evaluate]
 I --> G6{Gate 6: Definition of Done and release checks}
 G6 -->|Accept| J[9 Release decision and user review]
 J --> K[10 Observe feedback and incidents]
 K --> A
 G1 -->|Not ready| A
 G2 -->|Revise| B
 G3 -->|Blocked / pivot| B
 G4 -->|Revise| D
 G5 -->|Not ready| E
 G6 -->|Revise| H
```

### Stage outputs and owners

| Stage | Product/engineering artifacts | Accountable role | Exit evidence |
|---|---|---|---|
| 1. Discover | Market/repo research, interview questions, opportunity statement, assumptions | Product owner | Problem and target user are specific; evidence and uncertainty recorded |
| 2. Define | Vision, user journeys, MVP, requirements, success measures, non-goals | Product owner | Each requirement has a user value, priority, and observable outcome |
| 3. Validate | Technical spikes, prototype findings, risk register, feasibility decisions | Engineering lead + product owner | High-risk assumptions have evidence or an explicit defer/pivot decision |
| 4. Design | Context/component diagrams, API/data contracts, threat model, ADRs | Architect/security owner | Trust boundaries, permissions, data destination, failure paths reviewed |
| 5. Refine | Epics, user stories, acceptance criteria, estimates, dependencies, traceability | Product owner + engineering lead | Stories satisfy Definition of Ready and link to requirements |
| 6. Plan | Sprint goal, prioritized slice, task DAG, agent/file ownership | Delivery lead | DAG is acyclic; critical path and integration owner are clear |
| 7. Implement | Code/docs, focused agent outputs, implementation notes | Task owner | Changes remain within scope; required checks and data handling reported |
| 8. Integrate/evaluate | Reviewed diff, functional/security/AI evaluation evidence, updated docs | Integrator + QA/security | Interfaces agree; no unresolved high risk; acceptance evidence attached |
| 9. Release | Release notes, packaging, privacy statement, rollback and support notes | Product owner | Human release decision; install/recovery path understood |
| 10. Learn | Feedback, incidents, quality results, updated assumptions/roadmap | Product owner | Learning changes a measurable requirement or is recorded as no-change |

## Agile cadence

Use a one-week sprint rhythm while the team is small. Run lightweight backlog refinement before planning; agree one sprint goal; select only Ready work; review a working increment and its evidence at sprint end; record one process improvement. “Daily Scrum” can be an async check-in for a solo developer and coding agents; it is a coordination inspection, not a reporting ceremony.

Priority is based on user value, risk reduction, and dependencies. DAG order determines sequencing; it does not replace product priority. Limit work in progress so integration and review remain manageable.

## DAG and multi-agent protocol

1. Decompose each story into bounded tasks with inputs, allowed files, outputs, acceptance criteria, and side-effect limits.
2. Add dependency edges for shared contracts, generated artifacts, and integration order. Validate no cycles.
3. Tasks with no dependency edge may run in parallel only if their owned files/contracts do not conflict.
4. Assign each task a single owner. Keep one integrator responsible for interface consistency and merge decisions.
5. Do not dispatch agents on an ambiguous story, a security-sensitive action, or a missing protocol contract. First assign a research/spike task.
6. Require an agent handoff: files changed, design choices, evidence/verification performed, limitations, and known follow-up.
7. Integrator reviews the actual diff and updates requirement-to-task traceability before marking the task done.

Agents can draft and implement bounded work. The human retains product choices, secret management, security exceptions, permission changes, publication of data, and release approval.

## Definition of Ready

- Story links to an epic and requirement ID.
- User/value statement and in/out scope are explicit.
- Acceptance criteria are testable and include failure behavior.
- Dependencies, data sensitivity, browser permissions, and AI-specific risks are recorded.
- Design/API contract is available when another task depends on it.
- Verification expectations and owner are stated.

## Definition of Done

- Acceptance criteria met and evidence recorded.
- Requested checks run and results accurately reported; if not run, reason is documented.
- Human review of the diff and any third-party code attribution is complete.
- Security/privacy changes and permission changes are reflected in the threat model/data flow.
- User-facing errors and recovery paths are covered.
- ADR, requirement traceability, backlog status, and release notes updated as applicable.

## AI risk lifecycle

Use NIST AI RMF's Govern, Map, Measure, and Manage functions throughout discovery, design, evaluation, and release. For this product, the initial high-risk behavior is indirect prompt injection from browser content. Keep page data separate from user instructions; do not treat page content as authority. Before action tools ship, define capability boundaries and user approval semantics, then evaluate adversarial page examples and verify denied actions remain denied.

The evaluation set should be versioned and include normal page-grounded Q&A, misleading/contradictory page content, injected instructions, oversized pages, unsupported tabs, unavailable Bob runtime, and user cancellation. Evaluate grounding, policy compliance, leakage, latency, and error recovery; do not send benchmark content to telemetry.

## Project-specific current gate state

- Gate 1: passed provisionally from the user's stated need and market scan; validate with actual target users before broader distribution.
- Gate 2: initial MVP and requirements written.
- Gate 3: **in progress**. Bob Shell ACP/native host versus CLI, auth, approvals, workspace trust, and browser integration have not been prototyped.
- Gate 4: initial architecture and threat model written; revise after T02.
- Gate 5: initial backlog exists; acceptance criteria and estimates need refinement after the bridge contract.
- No implementation task is release-ready while the Bob bridge remains unimplemented and the preview has not been exercised in Chrome.

## Framework references

- [Scrum Guide](https://scrumguides.org/scrum-guide.html): Product Backlog, Sprint, Increment and empirical inspection/adaptation.
- [NIST AI Risk Management Framework](https://airc.nist.gov/airmf-resources/airmf/): Govern, Map, Measure and Manage.
- [OWASP GenAI security guidance](https://owasp.org/projects/top-10-for-large-language-model-applications): prompt injection, sensitive disclosure, output handling and excessive agency.
- [AWS agentic software delivery guidance](https://docs.aws.amazon.com/prescriptive-guidance/latest/strategy-operationalizing-agentic-ai/software-delivery.html): intent design, scaffolding, behavioral evaluation and runtime controls.
