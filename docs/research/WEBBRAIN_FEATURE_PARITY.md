# WebBrain feature parity and scope

**Reviewed:** 2026-11-28. This is a product-level feature-group comparison against the local WebBrain checkout (`../webbrain/`), its current Chrome manifest, README, Settings UI, architecture, provider/tool/privacy docs, and the current Bob Browser Agent source. See [the deeper audit](WEBBRAIN_DEEP_AUDIT.md) for the feature inventory and implementation findings. It is not a line-by-line security review.

## Answer

**No, this project does not implement all WebBrain features yet.** Current scope is a first vertical slice: Chrome side panel, explicit bounded text capture, local conversations, and a local Bob Shell companion. The user confirmed live page capture now works after the action-to-tab binding fix. Multi-page context for one chat is being added. Bob Shell remains the only provider in the implementation/test path; Ollama and other user-supplied providers are future adapter work.

| WebBrain capability group | Bob Browser Agent status | Notes / next decision |
|---|---|---|
| Chrome MV3 side panel and action-tab binding | Complete for current flow | The user confirmed the toolbar action now opens against the page they chose, and Capture reads it. Chrome's activeTab grant is still deliberately gesture-bound. |
| Ask/page reading | Partial | Explicit bounded visible-text capture and Bob contextual Q&A work for one captured page. Multi-page sources per chat are being implemented; structured links/forms/tables/PDF/AX tools are absent. |
| Browser modes and action tools | Not implemented | No Ask/Act/Dev mode separation or execution tools. User wants parity direction; mutation requires its own permission gate and threat model. |
| Provider and model settings | Not implemented | Bob Shell is the only active runtime through the companion. Add a provider interface and settings foundation; exercise Bob only. Later model adapters, including Ollama, stay disabled/out of present test scope. |
| Streaming, Stop and long-run lifecycle | Not implemented | Companion returns a complete answer; no streaming, cancellation, run recovery or context compaction. |
| Plan review, agent loop, progress and completion checks | Not implemented | No structured planner, tool loop, review card, progress ledger or completion verifier. |
| Vision, screenshots and media | Not implemented | No screenshots, PDF/image reader, recording or transcription. |
| Conversations and export | Partial | Multiple local conversations and delete-all exist. The new design keeps a chat continuous across tabs and holds up to four captured sources per chat in browser-session storage. WebBrain instead maps chat/history to the current tab (`sidepanel.js` tab activation and `tabChat:<tabId>` session mirror around line 2610). It restores tab-specific sessions when switching tabs; it does not make every visited page a source in one chat by default. Export/import, migration, and durable run recovery remain absent. Companion also retains bounded text history locally. |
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

1. Keep the verified toolbar binding and capture flow; add active-tab changes and a source list so multiple pages can join one chat only through explicit capture (P0).
2. Add regression coverage for action timing, tab switching/navigation, stale tabs, permission denial and capture-to-chat consent (P0).
3. Add structured Ask tools, streaming/cancel, export/delete and first settings page (P1). WebBrain's per-tab isolation remains a reference pattern; this product intentionally allows user-selected cross-tab sources in one chat.
4. Add explicit memory/storage options and Bob Hive/MCP contract work (P1, opt-in).
5. Add mode/tier design, tool permissions, plan review and browser-action agent only after threat-model review (P2).
6. Add workflows, skills, schedules/watches, vision/media and remaining settings in independent epics (P2-P3).
7. Add optional Ollama/provider adapters later, but keep all present Bob integration acceptance tests pinned to IBM Bob Shell (P3).
