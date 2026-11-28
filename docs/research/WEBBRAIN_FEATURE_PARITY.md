# WebBrain feature parity and scope

**Reviewed:** 2026-11-28. This is a product-level feature-group comparison against the local WebBrain checkout (`../webbrain/`), its current Chrome manifest, README, Settings UI, architecture, provider/tool/privacy docs, and the current Bob Browser Agent source. See [the deeper audit](WEBBRAIN_DEEP_AUDIT.md) for the feature inventory and implementation findings. It is not a line-by-line security review.

## Answer

**No, this project does not implement all WebBrain features yet.** Current scope is a first vertical slice: Chrome side panel, explicit bounded text capture, local conversations, and a local Bob Shell companion. Live plain Bob chat works; page capture is still failing in the user's Chrome. The user has now directed us to target broad WebBrain feature coverage, with Bob Shell as the only provider in the current implementation/test path. Ollama and other user-supplied model providers are future adapter work and will not be used for current tests.

| WebBrain capability group | Bob Browser Agent status | Notes / next decision |
|---|---|---|
| Chrome MV3 side panel and action-tab binding | Partial | Panel and action exist; the live screenshot shows the action's tab ID still fails to reach Capture. Fixing the old persisted auto-open behavior and preserving the gesture through `sidePanel.open()` are P0. |
| Ask/page reading | Partial, currently blocked | Bob plain chat round-trip passed; synthetic page capture failed. Structured links/forms/tables/PDF/AX tools are absent. |
| Browser modes and action tools | Not implemented | No Ask/Act/Dev mode separation or execution tools. User wants parity direction; mutation requires its own permission gate and threat model. |
| Provider and model settings | Not implemented | Bob Shell is the only active runtime through the companion. Add a provider interface and settings foundation; exercise Bob only. Later model adapters, including Ollama, stay disabled/out of present test scope. |
| Streaming, Stop and long-run lifecycle | Not implemented | Companion returns a complete answer; no streaming, cancellation, run recovery or context compaction. |
| Plan review, agent loop, progress and completion checks | Not implemented | No structured planner, tool loop, review card, progress ledger or completion verifier. |
| Vision, screenshots and media | Not implemented | No screenshots, PDF/image reader, recording or transcription. |
| Conversations and export | Partial | Multiple local conversations and delete-all exist. No per-tab scoping, export/import, migration, or durable run recovery. Companion also retains bounded text history locally. |
| Settings taxonomy | Partial | No settings page. Missing model/connection, display, privacy, permissions, budgets, memory, skills, integrations, offline and advanced settings. |
| User memory and sync | Not implemented | Chat history is not explicit preference memory. No local memory controls, remote recall, or sync. |
| Saved workflows and teaching | Not implemented | No saved/recorded reusable workflow format. |
| Schedules and watches | Not implemented | No alarms, scheduled runs or page polling. |
| Skills and site adapters | Not implemented | No trusted skills management or site-specific guidance. Bob's local CLI has not been given browser/MCP access. |
| WebMCP / MCP / Bob Hive | Not implemented | Future opt-in integration after the local Bob boundary and data-sharing contract are validated. |
| Dev tools and diagnostics | Not implemented | No source/style/debug inspection, trace viewer, browser network/debugger integration or telemetry. |
| Tabs/groups and browser recording | Not implemented | No per-tab state binding beyond the broken active capture path, tab groups, or recorder. |
| Integrations | Not implemented | No CAPTCHA providers, cloud bridge, social-media tools or new-tab replacement. Keep as optional later epics. |
| Cross-browser support | Not implemented | Current packaging targets macOS Chrome Native Messaging. Firefox/Edge portability is later work. |

## Permission and licensing boundary

The WebBrain Chrome manifest requests broad capabilities including `debugger`, cookies, web requests, downloads, recording, broad host access, and other permissions. Our current manifest stays least-privilege; broader features must bring their own explicit permission and privacy review. WebBrain is GPL-3.0-or-later; this implementation remains clean-room, and no WebBrain source is copied.

## Future sequencing

1. Fix and live-verify toolbar tab binding and page capture with Bob page context (P0).
2. Add regression coverage for action timing, stale/closed tabs, permission denial and capture-to-chat consent (P0).
3. Add structured Ask tools, streaming/cancel, tab-scoped conversation state, export/delete and first settings page (P1).
4. Add explicit memory/storage options and Bob Hive/MCP contract work (P1, opt-in).
5. Add mode/tier design, tool permissions, plan review and browser-action agent only after threat-model review (P2).
6. Add workflows, skills, schedules/watches, vision/media and remaining settings in independent epics (P2-P3).
7. Add optional Ollama/provider adapters later, but keep all present Bob integration acceptance tests pinned to IBM Bob Shell (P3).
