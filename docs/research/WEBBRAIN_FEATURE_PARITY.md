# WebBrain feature parity and scope

**Reviewed:** 2026-11-28. This is a feature-group comparison against the local WebBrain checkout (`../webbrain/`), its README and architecture, and the current Bob Browser Agent source. It is not a line-by-line module audit.

## Answer

**No, this project does not implement all WebBrain features.** It implements a deliberately small, read-only first slice: a Chrome side panel, explicit bounded text capture, local conversations, and a local Bob Shell companion. WebBrain is a much larger multi-provider browser agent with read, write, workflow, vision, automation, and diagnostics systems. Copying its whole feature set would expand permissions and security risks well beyond the approved product scope.

| WebBrain capability group | Bob Browser Agent status | Notes / next decision |
|---|---|---|
| Chrome MV3 side panel | Implemented | Side panel opens from the action icon. Chrome runtime install validation remains. |
| Read page and selected text | Partial | Explicit capture reads bounded `document.body.innerText` and selection. No link/form/table schema, accessibility-tree extraction, or page-structure tools. |
| Page Q&A / Ask | Implemented through local companion | A benign real Bob Shell response passed through Chrome and Native Messaging. Page-context capture still awaits temporary test-site access. |
| Provider catalog and model selection | Not implemented | Bob Shell is the only runtime; the key remains companion-side. |
| Streaming answers and stop control | Not implemented | Companion returns a complete response; cancellation is not yet wired. |
| Click, type, navigate, form fill, upload/download | Intentionally excluded | Browser is read-only. Separate threat model and per-action permissions required. |
| Screenshot and vision mode | Not implemented | Current context is text only. |
| Plan before Act and multi-step agent loop | Not implemented | No browser action tools or autonomous planner. |
| Conversation history | Partial | Multiple local conversations and delete-all are present. No per-tab isolation, export, or migration. Companion also retains bounded text history locally. |
| User memory / cross-device recall | Not implemented | Local chat history is not a durable preference-memory system. |
| Saved workflows, scheduled tasks and watches | Not implemented | Out of MVP scope. |
| Skills, site adapters, WebMCP, MCP tools | Not implemented | Bob's installed CLI has not been given browser/MCP access. Bob Hive MCP is a later, explicit opt-in story. |
| Dev tools, console/network inspection, DOM patches | Not implemented | Would materially broaden access; requires separate product/security review. |
| Multi-tab, tab groups, browser recording | Not implemented | Single active-tab, explicit capture only. |
| PDF, audio/video transcription, image extraction | Not implemented | No specialized document or media pipeline. |
| Settings and observability | Partial | Local connection status and context-sharing choice exist. No settings page, telemetry, diagnostics panel, or provider controls. |
| Cross-browser support | Not implemented | Current packaging targets macOS Chrome Native Messaging. |

## Permission and licensing boundary

The WebBrain Chrome manifest requests a broad permission set including `debugger`, cookies, web requests, downloads, recording, broad host access, and other capabilities. This extension requests only the Chrome capabilities needed for side panel, explicit active-tab capture, local storage, scripting, and Native Messaging. WebBrain is GPL-3.0-or-later; this implementation remains clean-room, and no WebBrain source is copied.

## Future sequencing

1. Finish Chrome install/Native Messaging smoke checks and security review for the current text-only Q&A slice.
2. Add packaging and uninstall instructions; confirm user-data deletion behavior.
3. Consider structured read tools (links, headings, tables) without adding browser actions.
4. Evaluate streaming/cancel and settings only after the local runtime contract is stable.
5. Keep browser actions, screenshots/vision, workflows, remote memory, Bob Hive, and cross-browser support behind separate epics and explicit security decisions.
