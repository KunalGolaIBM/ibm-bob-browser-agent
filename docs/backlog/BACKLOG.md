# Feature parity backlog and dependency DAG

This backlog targets broad WebBrain feature coverage in staged epics. Priority orders product value and prerequisites; it does not authorize broad permissions by default. Every capability must have acceptance criteria, data-flow notes, permission rationale, tests and documentation. IBM Bob Shell is the only provider exercised in the current implementation and validation path. A future provider interface may support user-configured Ollama/custom models, but those are not part of current Bob tests.

| ID | Work item | Priority | Depends on | Status | Exit evidence |
|---|---|---:|---|---|---|
| T01 | Product, threat model and data-flow baseline | P0 | — | Complete | Read-only MVP and initial local Bob flow documented |
| T02 | Bob Shell runtime spike and Native Messaging choice | P0 | T01 | Complete | Harmless request round-trip passed through the local companion; key stays companion-side |
| T03 | MV3 panel shell and side-panel action handling | P0 | T01 | Complete | User confirmed toolbar action opens the panel with the correct active tab bound |
| T04 | Active-tab capture and local preview | P0 | T03 | Complete | User confirmed Chrome captures the active synthetic page using Add page in the side panel |
| T05 | Multi-page Bob contextual Q&A and privacy setting | P0 | T02,T04 | In progress | Multi-page list is per chat; captured page context is sent by default with a Settings opt-out |
| T06 | Chrome regression harness for permissions and gesture timing | P0 | T03,T04 | In progress | Node contract tests cover synchronous action/tab binding, source accumulation/cap, consent payload and least-privilege manifest; live Chrome navigation and denial cases remain to verify |
| T07 | Bob runtime security boundary review | P0 | T02,T05 | In progress | Document what the installed Bob CLI can execute/access, what is sent upstream, and the allowed data class for page context |
| T08 | Conversational shell hardening | P0 | T02,T03 | Partial | Connection state, timeout, cancellation/error recovery, draft retention and request bounds verified |
| T09 | Local persistence and deletion controls | P0 | T03 | Partial | Local conversations, data inventory, clear/export/delete UX, retention/migration behavior tested |
| T10 | Settings foundation and Bob connection controls | P0 | T02,T03,T07 | Partial | Settings page now switches conversation mode and displays local page-access guidance; connection and privacy control groups remain |
| T11 | Release packaging and install/update/uninstall guide | P0 | T06-T10 | Partial | Versioned extension-only ZIP builder and archive secret checks implemented; clean-store install, companion installers, update/uninstall, and cross-platform packaging remain |
| T12 | Structured Ask/read tools | P1 | T04,T05,T06,T07 | Partial | Explicit bounded text, headings, links, table samples, media metadata and selected text; PDF and accessibility-tree reads remain |
| T13 | Streaming Ask, Stop and long-context handling | P1 | T08,T12 | In progress | Bob stream-JSON deltas render live and Stop cancels the active process; real v1 stream round-trip passed; reconnect, long-context compaction, and UI cancellation edge cases remain |
| T14 | Site-session and multi-page conversation modes; export/import | P1 | T09,T10 | Partial | User can choose both modes; local JSON export/import includes chats and captured page sources, imports merge without overwriting, and companion credentials are excluded; live browser file-flow validation remains |
| T15 | Local user memory and memory location adapter | P1 | T09,T10 | In progress | Bounded user-authored note is stored locally, included only per message when checked, and included in merge-safe backups; folder/VM destinations, encryption, multiple entries, retention, and migration remain |
| T16 | Bob Hive MCP integration | P1 | T05,T07,T15 | Partial | VPN connection, all 17 schemas, and synthetic-member read-only call are verified; credentials stay transient and are schema-gated into approved calls with key redaction; valid member authentication remains unverified |
| T17 | Provider abstraction for future user-configured models | P1 | T08,T10,T13 | Not started | Adapter contract separated from agent; Bob adapter remains default and current test provider; Ollama is only a future test lane |
| T18 | Ask/Act/Dev modes and model/tool capability tiers | P2 | T07,T10,T12,T13 | Not started | Read-only Ask; Act and Dev expose only gated tools with capability fit and clear per-tab mode state |
| T19 | Planner, user review, progress ledger and completion checks | P2 | T18 | Not started | Action plan review and verified completion; no tools run before required approval |
| T20 | Safe browser action tools and permission gates | P2 | T18,T19 | Not started | Click/type/navigate/forms/download/upload covered by origin/tool grants, high-impact confirmation and fresh evidence |
| T21 | Workflows, teach/replay, skills and site adapters | P2 | T18-T20 | Not started | Value-free reusable workflows, user-managed trusted skills, bounded per-site rules, opt-in and injection tests |
| T22 | Schedules, watches and background run recovery | P2 | T13,T18,T19 | Not started | User-owned alarm lifecycle, stop/pause, alert policy, tab binding and resumable run state |
| T23 | Settings: budgets, permissions, memory, skills, integrations, advanced | P2 | T10,T15,T18-T22 | Not started | Each shipped feature has appropriate visible configuration, permissions explanation, reset and persistence tests |
| T24 | Vision, screenshots, PDF/media and transcription | P2 | T12,T17,T18,T20 | Partial | Metadata and already-loaded captions are captured; verify Bob Shell local file/image path before implementing binary capture, video frames or generated transcripts |
| T25 | Diagnostics, trace viewer, logs and feedback | P2 | T08,T13,T19 | Not started | Opt-in traces, local retention/deletion, secret/page-data redaction and support export preview |
| T26 | Optional MCP/WebMCP and companion integrations | P3 | T07,T16,T18,T20,T23 | Partial | Streamable HTTP MCP discovery and explicit one-call approval exist in Settings; stdio, OAuth, WebMCP, persistent per-tool policies, and audited history remain |
| T27 | Optional integrations: media, CAPTCHA, cloud bridge, tab recording, new-tab page | P3 | T20,T23,T24,T25 | Not started | Independent security-reviewed epics; default off and permissions justified per feature |
| T28 | Firefox/Edge and platform packaging | P3 | T03,T06,T11,T18 | Not started | Browser-specific API adapter, native host per OS and automated browser compatibility matrix |
| T29 | Git/GitHub source control | P0 | — | Complete | Small signed commits created with `git ibmoss`; remote push verified |
| T30 | Multi-page chat context and animated source UX | P0 | T03,T05 | In progress | Add page requests access and captures the active tab from the open panel; up to four pages persist in session storage per chat and can be removed individually; attached page context is sent by default with a Settings opt-out; reduced-motion-aware transitions |
| T31 | Origin-based site chat sessions | P1 | T09,T10,T30 | Implemented | Settings mode maps HTTP(S) origins to local conversations; automatic following can capture new origins after optional page access is granted |
| T32 | Structured page and media metadata capture | P1 | T12,T24 | Partial | Bounded lazy-load scroll can restore position; send headings, links, table samples, image/video/audio metadata and available video captions with page context; no binaries/transcription |
| T33 | Optional automatic page following | P1 | T10,T30,T32 | Implemented; live permission flow pending | Settings can separately enable automatic following; Add page also requests optional `tabs` and HTTP/HTTPS host access; active-tab changes and completed navigations add bounded snapshots; page inclusion follows the default-on Settings preference |
| T34 | Bob Shell 2.x companion adapter and read-only tool restrictions | P0 | T02,T07,T08 | Partial | Runtime version detection, stream-json output, v1 MCP server allowlist, and v2 tool-group restrictions are implemented; live v1 passed, live v2 and exact tool restrictions still need verification |
| T35 | Verified Bob Shell image input | P1 | T24,T34 | Blocked on runtime evidence | Verify image-file input on Bob Shell 2.x before passing page screenshots or downloaded image bytes to the companion; never infer binary support from generic `@file` syntax |
| T36 | Bob Hive project selection and shared research publishing | P1 | T15,T16,T24 | Partial; live auth blocked on credentials | Bob Hive Settings now offers an explicitly approved project-list action and schema-gated member/key arguments; verify with a real member, then add project selection, source-pack preview, confirmed publishing, and receipts |
| T37 | Bob Hive registration and membership onboarding | P2 | T16,T36 | Partial; user action required | Settings validates the chosen member ID, warns that registration may rotate an existing key, and requires approval; registration and key handling remain unverified with a real user ID |
| T38 | Settings parity: appearance, motion, sound, privacy and budgets | P1 | T10,T23 | In progress | Device-saved system/light/dark theme, animation toggle that honors OS reduced motion, and opt-in completion tone are implemented; searchable sections, privacy controls, and budget settings remain |
| T39 | Two-way Bob IDE browser MCP bridge | P0 | T07,T08,T34 | In progress | Local STDIO MCP server and private Unix socket forward correlated requests through the service-worker-owned Native Messaging port; protocol round-trip passes. Verify Bob IDE end to end and permission-denial cases |
| T40 | Browser research tools: tabs, search, DOM, accessibility, screenshots and PDF | P1 | T12,T39 | In progress | Bob IDE can list permitted tabs, open a search tab, read bounded page content, inspect visible DOM summaries without form values, and capture the visible screenshot; accessibility summaries, PDF reading, and long-page continuation remain |
| T41 | Images and vision results for Bob IDE | P1 | T39,T40 | In progress | Visible viewport JPEG and permitted captured-page image assets are returned as MCP ImageContent; output caps are enforced. Bob Shell CLI binary input and full-resolution image handling remain unverified |
| T42 | Video transcript tools and reusable Bob skill | P1 | T39,T40 | In progress | YouTube caption track reader returns source, language, timestamped segments, and no-audio-download behavior; provider coverage, live transcript tests, and reusable Bob skill remain |
| T43 | Governed browser actions for IDE-directed research | P1 | T39,T40 | Proposed | Read-only Ask remains default; navigation/scroll/click/type and other mutations require explicit action mode, origin-scoped permissions, current-page evidence, and approval for consequential actions |
| T44 | Durable cross-app research memory and export | P1 | T09,T14,T39 | In progress | Bob IDE can request a saved chat plus captured sources and write non-overwriting Markdown/JSON files beneath its configured workspace; durable image assets, import, retention, and coordinated deletion remain |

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
 T10 --> T33 --> T32
 T07 --> T34 --> T35
 T07 --> T39 --> T40 --> T41
 T39 --> T42
 T39 --> T43
 T09 --> T44
 T14 --> T44
 T39 --> T44
 T16 --> T36 --> T37
 T10 --> T38
 T06 --> T28
 T11 --> T28
 T03 --> T30
 T05 --> T30
 T09 --> T31
 T10 --> T31
 T30 --> T31
 T12 --> T32
 T24 --> T32
```

## Iteration plan

- **Iteration 0 — unblock capture:** T03-T07. Fix the Chrome action gesture/tab-ID path first; do not add wider host permissions as a workaround. Test local capture and consent with synthetic text; then make one explicitly consented Bob contextual query.
- **Iteration 1 — trusted Ask product:** T08-T14. Improve Bob-only chat, read tools, response lifecycle, local history and settings. Streaming/Stop and an initial memory note now exist; finish their regression edges and keep browser read-only.
- **Iteration 2 — memory and adapter seams:** T15-T17. Expand local memory destinations and storage controls; continue Bob Hive work when a reachable server and its tool/credential contract are available. Keep IBM Bob as the sole active/tested provider.
- **Iteration 3 — governed agent actions:** T18-T23. Design mode/tool contracts, plan review and per-origin capability grants before enabling any page mutation.
- **Iteration 4 — advanced parity:** T24-T28. Deliver vision, integrations and cross-browser support as independent opt-in epics with evidence, permission and privacy gates.
- **Iteration 5 — Bob IDE browser bridge:** T39 first, then parallel read/search tools (T40) and durable research export (T44). Add screenshot/image results (T41), transcripts (T42), and governed actions (T43) only after the bridge protocol and permission tests pass.

Each iteration uses a short planning/review cycle: refine acceptance stories, identify independent DAG nodes, assign only bounded tasks with file ownership, integrate, run targeted checks, inspect the UI, review the threat/data-flow delta, then update status and commit in small units.
