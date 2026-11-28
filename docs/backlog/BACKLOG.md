# Feature parity backlog and dependency DAG

This backlog targets broad WebBrain feature coverage in staged epics. Priority orders product value and prerequisites; it does not authorize broad permissions by default. Every capability must have acceptance criteria, data-flow notes, permission rationale, tests and documentation. IBM Bob Shell is the only provider exercised in the current implementation and validation path. A future provider interface may support user-configured Ollama/custom models, but those are not part of current Bob tests.

| ID | Work item | Priority | Depends on | Status | Exit evidence |
|---|---|---:|---|---|---|
| T01 | Product, threat model and data-flow baseline | P0 | — | Complete | Read-only MVP and initial local Bob flow documented |
| T02 | Bob Shell runtime spike and Native Messaging choice | P0 | T01 | Complete | Harmless request round-trip passed through the local companion; key stays companion-side |
| T03 | MV3 panel shell and side-panel action handling | P0 | T01 | Complete | User confirmed toolbar action opens the panel with the correct active tab bound |
| T04 | Active-tab capture and local preview | P0 | T03 | Complete | User confirmed Chrome captures the active synthetic page after clicking the Bob toolbar icon |
| T05 | Per-message page-sharing consent and Bob contextual Q&A | P0 | T02,T04 | In progress | Multi-page list is per chat; sharing defaults off; captured source set is sent only when checked |
| T06 | Chrome regression harness for permissions and gesture timing | P0 | T03,T04 | In progress | Node contract tests cover synchronous action/tab binding, source accumulation/cap, consent payload and least-privilege manifest; live Chrome navigation and denial cases remain to verify |
| T07 | Bob runtime security boundary review | P0 | T02,T05 | In progress | Document what the installed Bob CLI can execute/access, what is sent upstream, and the allowed data class for page context |
| T08 | Conversational shell hardening | P0 | T02,T03 | Partial | Connection state, timeout, cancellation/error recovery, draft retention and request bounds verified |
| T09 | Local persistence and deletion controls | P0 | T03 | Partial | Local conversations, data inventory, clear/export/delete UX, retention/migration behavior tested |
| T10 | Settings foundation and Bob connection controls | P0 | T02,T03,T07 | Not started | Searchable settings shell, connection diagnostics and privacy disclosures; no extra provider tested |
| T11 | Release packaging and install/update/uninstall guide | P0 | T06-T10 | Partial | Clean install/reload/uninstall and local data deletion verified |
| T12 | Structured Ask/read tools | P1 | T04,T05,T06,T07 | Not started | Bounded accessible page, links, headings, tables, selection and PDF text; each read is explicit/model-visible |
| T13 | Streaming Ask, Stop and long-context handling | P1 | T08,T12 | Not started | Streaming Bob output, cancel, context bounds/compaction and reconnect tested |
| T14 | Per-tab chat sessions and conversation export/import | P1 | T09,T10 | Not started | Tabs keep distinct chats; export/import retains integrity and local privacy boundary |
| T15 | Local user memory and memory location adapter | P1 | T09,T10 | Not started | User chooses local folder/native companion; inspect, export, delete, retention, encryption and migration behavior specified |
| T16 | Bob Hive MCP integration | P1 | T05,T07,T15 | Not started | Explicit opt-in read/publish, minimum scopes, preview/consent, audit and deletion semantics |
| T17 | Provider abstraction for future user-configured models | P1 | T08,T10,T13 | Not started | Adapter contract separated from agent; Bob adapter remains default and current test provider; Ollama is only a future test lane |
| T18 | Ask/Act/Dev modes and model/tool capability tiers | P2 | T07,T10,T12,T13 | Not started | Read-only Ask; Act and Dev expose only gated tools with capability fit and clear per-tab mode state |
| T19 | Planner, user review, progress ledger and completion checks | P2 | T18 | Not started | Action plan review and verified completion; no tools run before required approval |
| T20 | Safe browser action tools and permission gates | P2 | T18,T19 | Not started | Click/type/navigate/forms/download/upload covered by origin/tool grants, high-impact confirmation and fresh evidence |
| T21 | Workflows, teach/replay, skills and site adapters | P2 | T18-T20 | Not started | Value-free reusable workflows, user-managed trusted skills, bounded per-site rules, opt-in and injection tests |
| T22 | Schedules, watches and background run recovery | P2 | T13,T18,T19 | Not started | User-owned alarm lifecycle, stop/pause, alert policy, tab binding and resumable run state |
| T23 | Settings: budgets, permissions, memory, skills, integrations, advanced | P2 | T10,T15,T18-T22 | Not started | Each shipped feature has appropriate visible configuration, permissions explanation, reset and persistence tests |
| T24 | Vision, screenshots, PDF/media and transcription | P2 | T12,T17,T18,T20 | Not started | Explicit capture, image-capable Bob path, redaction, limits, consent, format tests; no hidden recording |
| T25 | Diagnostics, trace viewer, logs and feedback | P2 | T08,T13,T19 | Not started | Opt-in traces, local retention/deletion, secret/page-data redaction and support export preview |
| T26 | Optional MCP/WebMCP and companion integrations | P3 | T07,T16,T18,T20,T23 | Not started | Tool discovery, source trust, scope-by-scope enablement, execution confirmation and audit trail |
| T27 | Optional integrations: media, CAPTCHA, cloud bridge, tab recording, new-tab page | P3 | T20,T23,T24,T25 | Not started | Independent security-reviewed epics; default off and permissions justified per feature |
| T28 | Firefox/Edge and platform packaging | P3 | T03,T06,T11,T18 | Not started | Browser-specific API adapter, native host per OS and automated browser compatibility matrix |
| T29 | Git/GitHub source control | P0 | — | Complete | Small signed commits created with `git ibmoss`; remote push verified |
| T30 | Multi-page chat context and animated source UX | P0 | T03,T05 | In progress | Tab change is surfaced; toolbar gesture gates capture; up to four pages persist in session storage per chat and can be removed individually; reduced-motion-aware transitions |

## Dependency graph

```mermaid
graph TD
 T01 --> T02
 T01 --> T03 --> T04 --> T05
 T03 --> T06
 T02 --> T05
 T02 --> T07 --> T05
 T02 --> T08 --> T13
 T03 --> T08 --> T09 --> T14
 T03 --> T10
 T07 --> T10
 T04 --> T12 --> T18
 T05 --> T12
 T06 --> T12
 T07 --> T12
 T09 --> T15 --> T16
 T05 --> T16
 T08 --> T17
 T10 --> T17
 T13 --> T17
 T10 --> T18 --> T19 --> T20 --> T21
 T13 --> T18
 T13 --> T22
 T19 --> T22
 T10 --> T23
 T15 --> T23
 T20 --> T23
 T12 --> T24
 T17 --> T24
 T20 --> T24
 T13 --> T25
 T19 --> T25
 T16 --> T26
 T20 --> T26
 T23 --> T26
 T23 --> T27
 T24 --> T27
 T25 --> T27
 T06 --> T28
 T11 --> T28
 T03 --> T30
 T05 --> T30
```

## Iteration plan

- **Iteration 0 — unblock capture:** T03-T07. Fix the Chrome action gesture/tab-ID path first; do not add wider host permissions as a workaround. Test local capture and consent with synthetic text; then make one explicitly consented Bob contextual query.
- **Iteration 1 — trusted Ask product:** T08-T14. Improve Bob-only chat, read tools, response lifecycle, local history and settings. Keep browser read-only.
- **Iteration 2 — memory and adapter seams:** T15-T17. Specify local memory stores and Bob Hive before implementation; keep provider abstraction thin, with IBM Bob as sole active/default/tested route.
- **Iteration 3 — governed agent actions:** T18-T23. Design mode/tool contracts, plan review and per-origin capability grants before enabling any page mutation.
- **Iteration 4 — advanced parity:** T24-T28. Deliver vision, integrations and cross-browser support as independent opt-in epics with evidence, permission and privacy gates.

Each iteration uses a short planning/review cycle: refine acceptance stories, identify independent DAG nodes, assign only bounded tasks with file ownership, integrate, run targeted checks, inspect the UI, review the threat/data-flow delta, then update status and commit in small units.
