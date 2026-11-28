# WebBrain feature parity and scope

**Reviewed:** 2026-11-28. This is a product-level feature-group comparison against the local WebBrain checkout (`../webbrain/`), its current Chrome manifest, README, Settings UI, architecture, provider/tool/privacy docs, and the current Bob Browser Agent source. See [the deeper audit](WEBBRAIN_DEEP_AUDIT.md) for the feature inventory and implementation findings. It is not a line-by-line security review.

## Answer

**No, this project does not implement all WebBrain features yet.** The working vertical slice includes a Chrome side panel, explicit structured page capture, local conversations, and a local Bob Shell companion. It now supports both multi-page chats and origin-based site sessions. Bob Shell remains the only provider in the implementation/test path; Ollama and other user-supplied providers are future adapter work.

| WebBrain capability group | Bob Browser Agent status | Notes / next decision |
|---|---|---|
| Chrome MV3 side panel and action-tab binding | Complete for current flow | The user confirmed the toolbar action now opens against the page they chose, and Capture reads it. Chrome's activeTab grant is still deliberately gesture-bound. |
| Ask/page reading | Partial | Explicit capture includes bounded body text, headings, links, table samples, image/video/audio metadata and already-loaded video caption cues. Optional lazy-load scrolling restores the starting position. No PDF parsing, arbitrary accessibility tree, image pixels, video frames or generated transcripts yet. |
| Browser modes and action tools | Not implemented | No Ask/Act/Dev mode separation or execution tools. User wants parity direction; mutation requires its own permission gate and threat model. |
| Provider and model settings | Not implemented | Bob Shell is the only active runtime through the companion. Add a provider interface and settings foundation; exercise Bob only. Later model adapters, including Ollama, stay disabled/out of present test scope. |
| Streaming, Stop and long-run lifecycle | Partial | Bob stream-JSON output is rendered live; Stop terminates the local process and drops partial output. Run recovery and context compaction remain absent. |
| Plan review, agent loop, progress and completion checks | Not implemented | No structured planner, tool loop, review card, progress ledger or completion verifier. |
| Vision, screenshots and media | Partial | Media element metadata and already-loaded video caption cues are available. Binary screenshots/images, video frames, full transcript retrieval, recording, audio capture and speech-to-text remain unimplemented pending a verified Bob Shell 2.x image-input path and explicit capture design. |
| Conversations and export | Partial | Users can choose one cross-tab chat with up to four selected page sources or separate chats keyed by HTTP(S) origin. Settings can export chats with page snapshots and merge a backup without overwriting existing chats; local browser file-flow validation remains. Migration and durable run recovery remain absent. Companion also retains bounded text history locally. |
| Settings taxonomy | Partial | Settings currently controls conversation mode, optional automatic page following, and local backup import/export. WebBrain's reviewed taxonomy includes General/Display, Models, Permissions & Privacy, Budgets, Memory, Skills, Integrations, Offline and Advanced; these remain staged work. |
| User memory and sync | Partial | Settings now stores one bounded personal-context note locally and can include it per message; backups carry it. No folder/VM destination, encryption, multiple entries, remote recall, or sync. |
| Saved workflows and teaching | Not implemented | No saved/recorded reusable workflow format. |
| Schedules and watches | Not implemented | No alarms, scheduled runs or page polling. |
| Skills and site adapters | Not implemented | No trusted skills management or site-specific guidance. Bob's local CLI has not been given browser/MCP access. |
| WebMCP / MCP / Bob Hive | Partial | Settings can connect to generic Streamable HTTP MCP servers, list tools, and run a selected tool after explicit per-call confirmation. Bob Hive is now reachable over the IBM VPN; all 17 schemas and an unauthenticated synthetic-member read-only call were verified. Real member project flows remain unauthenticated. WebMCP, stdio and OAuth remain unsupported. |
| Dev tools and diagnostics | Not implemented | No source/style/debug inspection, trace viewer, browser network/debugger integration or telemetry. |
| Tabs/groups and browser recording | Partial | Active-tab changes and completed navigations can now automatically add a bounded local snapshot when the user opts into optional broad page access. WebBrain keeps its normal chat state per tab; our optional auto-follow instead adds selected browsing pages to the current chat. Tab groups and recording remain unimplemented. |
| Integrations | Not implemented | No CAPTCHA providers, cloud bridge, social-media tools or new-tab replacement. Keep as optional later epics. |
| Cross-browser support | Not implemented | Current packaging targets macOS Chrome Native Messaging. Firefox/Edge portability is later work. |

## Permission and licensing boundary

The WebBrain Chrome manifest requests broad capabilities including `debugger`, cookies, web requests, downloads, recording, broad host access, and other permissions. Our current manifest stays least-privilege; broader features must bring their own explicit permission and privacy review. WebBrain is GPL-3.0-or-later; this implementation remains clean-room, and no WebBrain source is copied.

## Future sequencing

1. Keep verified toolbar binding and explicit capture as the default; optional automatic page following is now implemented behind a Chrome permission request and requires live permission-flow validation (P0).
2. Add regression coverage for action timing, tab switching/navigation, stale tabs, permission denial and capture-to-chat consent (P0).
3. Add structured Ask tools, streaming/cancel, export/delete and first settings page (P1). WebBrain's per-tab isolation remains a reference pattern; this product intentionally allows user-selected cross-tab sources in one chat.
4. Add explicit memory/storage options and Bob Hive/MCP contract work (P1, opt-in).
5. Add mode/tier design, tool permissions, plan review and browser-action agent only after threat-model review (P2).
6. Add workflows, skills, schedules/watches, vision/media and remaining settings in independent epics (P2-P3).
7. Add optional Ollama/provider adapters later, but keep all present Bob integration acceptance tests pinned to IBM Bob Shell (P3).
