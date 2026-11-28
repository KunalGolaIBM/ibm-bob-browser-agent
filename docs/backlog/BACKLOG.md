# Prioritized backlog and dependency DAG

Priority: P0 MVP, P1 next, P2 later. Sequence IDs establish dependency order; independent branches may run in parallel after contracts are frozen.

| ID | Work item | Priority | Depends on | Status | Acceptance outcome |
|---|---|---:|---|---|---|
| T01 | Product/security scope and data-flow review | P0 | — | Complete | Read-only MVP and data-flow decisions documented; Bob CLI tool isolation remains a release risk |
| T02 | Bob Shell integration spike (ACP vs CLI + Native Messaging) | P0 | T01 | Complete with runtime caveat | Native Messaging selected; local CLI 1.0.4 and live Chrome round-trip verified with harmless prompts; CLI tool isolation still needs review |
| T03 | MV3 extension shell and side panel | P0 | T01 | Implemented | Side panel and action entry point are present |
| T04 | On-demand bounded page capture | P0 | T03 | Implemented | Active page text/title/URL captured on click and sharing starts unchecked |
| T05 | Local conversation persistence and deletion | P0 | T03 | Implemented | Multiple local chats persist and can be deleted |
| T06 | Native companion design and bridge contract | P0 | T02 | Implemented | Framed Native Messaging, host registration, auth handling, size/time limits and failures documented |
| T07 | Companion client + connection UX | P0 | T04,T06 | Implemented | Draft-safe errors and explicit context sharing through Native Messaging |
| T08 | Read-only Bob answer path | P0 | T02,T06,T07 | Chrome chat passed; page context pending | Plain question reached the real Bob Shell through Chrome Native Messaging; site access for synthetic capture remains blocked |
| T09 | Security and privacy review | P0 | T04,T06,T08 | In progress | Review tool surface and prompt-injection controls; release stays blocked until runtime restrictions are understood |
| T10 | UX accessibility and browser smoke review | P0 | T03,T07 | Chrome smoke partial | Unpacked extension and side panel verified; live Bob response passed; synthetic capture blocked by Chrome site-access state |
| T11 | MVP packaging/release checklist | P0 | T09,T10 | Pending | Install/uninstall and release artifacts documented |
| T12 | Local encrypted/migratable memory | P1 | T05,T09 | Deferred | Storage adapter, export/delete and migration |
| T13 | Remote Linux VM memory option | P1 | T12 | Deferred | Authenticated, encrypted and isolated deployment |
| T14 | Bob Hive MCP retrieval/publish | P1 | T02,T09,T12 | Deferred | Selective retrieval and review-before-publish |
| T15 | Cross-browser support | P2 | T03,T10 | Deferred | Browser-specific adapter/build plan |
| T16 | Browser actions / automation | P2 | T09,T14 | Deferred | Per-tool grants, action previews and confirmations |
| T17 | Git/GitHub source control | P0 | — | Complete | `.env` excluded, private GitHub remote pushed, small `git ibmoss`-signed commits; push uses authenticated owner SSH transport |

```mermaid
graph TD
 T01 --> T02
 T01 --> T03
 T03 --> T04
 T03 --> T05
 T02 --> T06
 T04 --> T07
 T06 --> T07
 T02 --> T08
 T07 --> T08
 T08 --> T09
 T10 --> T11
 T09 --> T11
 T05 --> T12 --> T13
 T02 --> T14
 T09 --> T14
 T12 --> T14
 T03 --> T15
 T09 --> T16
 T14 --> T16
```

## Sprint execution

- **Sprint 0 (spike):** T01-T02 — complete; exact installed CLI differs from current online `bob run` docs.
- **Sprint 1 (browser shell):** T03-T05 — implemented; mocked UI reviewed.
- **Sprint 2 (connected Q&A):** T06-T08 — live Chrome-to-companion-to-Bob plain chat verified; page context still pending.
- **Sprint 3 (hardening):** T09-T11 — active; next critical path is resolving Chrome test-site access, page capture, and privacy verification.
- **DevEx:** T17 — private GitHub remote is live with small signed commits; run `git ibmoss` before each commit. Push with the default authenticated SSH transport because the alias's transport key maps to another GitHub account.

Estimate stories only after T02 clarifies native host/ACP complexity. Do not promise Bob Hive or remote VM dates before interface/security research.
