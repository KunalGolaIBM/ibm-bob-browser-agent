# ADR-002: Bidirectional IBM Bob IDE and browser bridge

**Status:** Accepted; first bridge slice in progress  
**Date:** 2026-12-01

## Context

The current extension is a page-context provider for its own Bob Shell chat. It captures a bounded snapshot on Add page and sends that snapshot with the next question. Bob Shell receives no browser tools and cannot ask the extension to list tabs, search, read a different page, take a screenshot, or export research. The extension's existing Streamable HTTP MCP connector is an outbound MCP client and does not expose tools to Bob IDE.

The product needs a two-way bridge: Bob IDE should request browser research and receive the resulting page text, structured data, images, transcripts, and export files. The extension should remain the authority for Chrome permissions and tab operations.

## Decision

Add a local MCP server configured as a Bob IDE **STDIO** server. Bob IDE starts the MCP process. That process connects to the already-running Native Messaging companion through a private, user-owned Unix domain socket. The companion forwards correlated commands over its existing Chrome Native Messaging connection to the extension service worker. Results return over the same path.

```text
Bob IDE MCP client
  │ JSON-RPC over STDIO
  ▼
Local Bob Browser MCP server
  │ private Unix domain socket, request IDs and bounded messages
  ▼
Native Messaging companion
  │ Chrome Native Messaging, length-prefixed JSON
  ▼
Extension service worker ── Chrome tabs/scripting APIs
  │
  └── response (text, JSON, image content, or export receipt) returns to Bob IDE
```

The extension service worker owns the long-lived Native Messaging connection and routes both side-panel chat requests and MCP browser requests through it. It reconnects after a companion disconnect. Bob IDE's STDIO process has no direct Chrome privileges; it can invoke only the MCP tools the server exposes.

Implemented first slice: the STDIO MCP server, owner-only socket under `companion/data`, correlated request/response routing through the native host and extension service worker, plus `list_tabs`, `open_search`, `capture_screenshot`, `capture_image`, `read_video_transcript`, `read_page`, `inspect_elements`, `capture_page`, `get_captured_pages`, and `export_research`. Visible viewport screenshots and permission-checked page image assets are returned as MCP image content; available YouTube captions are returned as timestamped text; research exports write Markdown and JSON within the configured Bob workspace. MCP protocol and socket round-trip tests pass. This is not yet a verified live Bob IDE test.

## MCP capability groups

### Initial read and research tools

- `browser_list_tabs`: list permitted tabs with IDs, titles, and URLs.
- `browser_open_search`: open a search URL in a new tab and return its tab ID.
- `browser_read_page`: bounded text and structure, with continuation for long pages.
- `browser_get_accessibility`: bounded accessible roles, names, and interactive state; redact form values and secrets.
- `browser_capture_screenshot`: capture the visible viewport and return MCP image content plus tab/viewport metadata.
- `browser_read_video_transcript`: return available captions/transcript segments with timestamps and language; report unavailable evidence explicitly.
- `browser_export_research`: write the selected chat and sources to a user-selected or workspace-contained Markdown/JSON bundle and return its path.

The extension stays the permission authority. If a required Chrome permission is missing, a tool returns an actionable instruction to grant it from the extension UI; an MCP invocation cannot manufacture a Chrome user gesture.

### Later action tools

Navigation, scrolling, clicks, typing, downloads, uploads, and form submissions are a separate Act capability. Read-only Ask tools are the default. Actions require an explicit mode/tool grant, origin binding, current-page evidence, and a confirmation for consequential changes. A Bob skill may teach Bob when to call these tools, but the MCP server and extension enforce the actual permissions.

## Media path

Bob IDE supports image inputs when its configured inference model supports vision, and MCP tool results can carry `ImageContent`. The bridge will first send screenshots/images to Bob IDE through MCP image content. It will not assume the installed `bob run` CLI accepts binary image input: that path stays disabled until a direct Bob Shell integration test verifies the exact syntax, limits, and runtime version.

Image capture begins with the visible viewport and explicit screenshot/element requests. Page `<img>` metadata alone is not image analysis. Element crops use browser screenshots and bounded cropping; full image fetches require site access and must respect same-origin/permission limitations. Full-page screenshots are a later bounded scroll-and-stitch feature; debugger/CDP access is not part of the initial permission set.

Video support first uses captions already available to the page, then a dedicated public-caption transcript tool for supported video providers. It must return timestamps and source identity. No silent video download, microphone capture, or paid transcription is allowed. ASR is a separately configured feature.

## Local storage and export

The Chrome extension stores chat records in `chrome.storage.local` and currently stores captured page snapshots in `chrome.storage.session`. Durable research storage is a separate epic: move selected snapshots and complete chat history into a versioned local research store, support user-selected export destinations, and keep import/export portable. Because the native companion also stores a bounded transcript, delete-all must be synchronized across extension and companion before we advertise complete deletion.

The MCP export tool writes only beneath an explicitly selected workspace/folder root, resolves and validates the destination path, rejects path traversal, shows the resulting file list, and returns Markdown plus JSON metadata. It must not write into Bob IDE's private task database or undocumented internal chat files. A research pack can be added to Bob's task as file/context input; a direct injection API is not assumed.

## Security and permission gates

- Only the registered Chrome extension ID can launch the Native Messaging host.
- The local IPC socket is placed in the owner-only companion data directory with owner-only socket permissions; it accepts only bounded JSON envelopes and correlates every command with a unique request ID and timeout.
- No TCP/HTTP listener is exposed for the local bridge.
- Tab enumeration, page reading, screenshots, and image return require the relevant optional Chrome permissions and visible disclosure.
- Captured page data is untrusted input. Tool results preserve source URL/title/time and are labeled as untrusted evidence.
- Each tool declares read-only or mutating behavior. Destructive or external-impact actions require a confirmation even if Bob IDE auto-approves the MCP call.
- Secrets, full page contents, and image payloads are excluded from logs and traces by default.
- Tool output size, image count/bytes, tab counts, and per-run costs are bounded.

## Consequences

- A user can ask Bob IDE to search in a new tab, inspect pages, capture images, read supported transcripts, and receive a research pack without manually copying text between apps.
- The IDE and extension become two MCP/browser clients of the same local companion, while Chrome remains the source of permission truth.
- A local MCP server and IPC protocol must be installed and versioned with the companion. The worker-owned native port reconnects after disconnect; Bob IDE still needs a live integration test and explicit permission-denial coverage.
- Bob IDE can receive MCP image content independently of the Bob Shell CLI. Bob Shell image transport remains a separate verified capability.
- Production memory is not complete until durable page snapshots, companion deletion, export, and retention are reconciled.

## Acceptance criteria

1. From Bob IDE, list tabs, open a search tab, read a chosen page, and receive bounded results through the extension.
2. Capture a visible screenshot and verify the MCP image result is visible and usable by a vision-capable Bob IDE model.
3. Read a supported YouTube transcript with timestamped segments; return a clear unavailable result when captions are absent.
4. Export a multi-page research chat to a workspace-contained Markdown/JSON pack and read that file from the same Bob task.
5. Verify a disconnect, extension reload, Chrome restart, duplicate request, timeout, denied permission, malicious page instructions, and oversized page/image all fail safely.
6. Verify extension Delete all removes extension and companion transcript/page data and clearly reports if a selected export file remains outside the extension.
