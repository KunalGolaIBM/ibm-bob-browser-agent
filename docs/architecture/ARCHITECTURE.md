# Current architecture

## Context

```text
Chrome active tab --Add page click + optional site permission--> MV3 extension
  Side panel --chrome.scripting--> bounded text, structure, media metadata, available captions
       |       (captured pages included by default; Settings opt-out)
       +-- chrome.storage.local: conversations, mode, origin-to-chat map, auto-follow preference, saved personal context
       +-- chrome.storage.session: selected tab origins, captured page snapshots
       +-- Native Messaging --> Node companion --> local Bob CLI
                                  |                 (Ask, sandbox, cost cap)
                                  +-- .env key stays in companion process
                                  +-- local conversation history
                                  +-- empty dedicated working directory
                                  +-- optional Streamable HTTP MCP client
                                      (transient headers; explicit per-call user confirmation)
```

## Component responsibilities

- **Side panel:** chat UI, Add page capture and permission request, optional automatic tab/navigation following, Settings-controlled page inclusion, Native Messaging client.
- **Service worker:** opens the side panel from the extension action and records the HTTP(S) origin for the selected tab. `tabs` and HTTP/HTTPS host access are optional and requested by Add page on first use; Settings separately controls automatic following.
- **Capture function:** executes in the target page's isolated extension context; extracts bounded text, headings, links, table samples, media metadata, and already-loaded video captions. Optional bounded scrolling can trigger lazy loading and restores the initial scroll position. It takes no browser actions.
- **Extension storage:** `chrome.storage.local` stores conversations, the multi-page conversation pointer, mode setting, and origin-to-chat map. `chrome.storage.session` stores captured page snapshots and explicit tab-origin associations; no sync by default.
- **Saved memory:** a bounded user-authored context note is stored in `chrome.storage.local`; it is added to the Bob request only when the user checks the per-message memory option. Local memory is included in backup files and is plain text, not encrypted by the extension.
- **Bridge client:** sends `{type, requestId, conversationId, text, pages?}` and receives status, streamed text deltas, answer, cancellation, and error envelopes over Chrome Native Messaging. Chrome framing is a 4-byte little-endian message length followed by JSON. Stop terminates the active Bob process; partial output is not saved as a completed answer.
- **Native companion:** loads Bob Shell credentials, validates/bounds messages, invokes the installed Bob CLI, stores conversation history locally, and returns bounded output. It does not expose browser-control tools.
- **Future Bob Hive integration:** separate, consented context publishing/retrieval design after local Q&A is stable.
- **MCP settings:** hold endpoint name and URL in browser storage; credentials remain in the settings page/native message process memory for the connection. Tool discovery is read-only. Calls require a separate confirmation showing the tool, description, and argument JSON.

## Current Bob runtime contract

The local machine's Bob CLI 1.0.4 uses `--chat-mode ask`, `--output-format stream-json`, `--max-coins`, `--sandbox`, and a synthetic `--allowed-mcp-server-names` value that excludes normal configured MCP servers. IBM's current v2 `bob run` documentation describes `--mode`, `--format`, `--max-cost`, `--max-turns`, and tool-group controls; the adapter disables all those groups for page Q&A. The current extension MCP Settings connection is separate from Bob Shell MCP and is not passed into page Q&A. Recheck the CLI interface and security behavior on upgrade.

## Key decisions

- Chrome-first Manifest V3 because Side Panel API is mature in Chrome 114+; portability deferred.
- Clean-room implementation rather than copying WebBrain code; WebBrain is GPL-3.0-or-later in the local checkout.
- Keep Bob Shell outside extension runtime. Use an explicitly installed native companion. Native Messaging avoids an open loopback listener.
- Page Q&A is read-only from the browser's perspective. Deep scan may scroll and restore page position; it never clicks, submits, or changes page data.
- Multi-page mode shares one chat across tabs and adds pages through the side-panel Add page button. Site-session mode restores a separate chat by HTTP(S) origin when the user adds a page or has automatic following enabled.
- Add page requests optional `tabs` and HTTP/HTTPS host access on first use so it can capture the active tab while the panel remains open. Optional automatic page following uses the same permission after a separate Settings opt-in. Captured context is included in Bob messages by default unless disabled in Settings.
- Binary image/video attachments and generated audio transcripts remain out of scope until a Bob Shell file/media transport is verified.
- Local storage is MVP default. A memory backend abstraction, encryption, retention/export, Bob Hive, and remote VM deployment need separate decisions.
- Ask mode, sandbox, and an empty working directory are defense-in-depth. They are not a verified tool allowlist for this CLI; review the installed Bob capabilities before sensitive use.

## Open architecture decisions

- ACP or CLI lifecycle and session handling after the first vertical slice works.
- Local memory schema, encryption, retention, export and delete behavior.
- Remote VM deployment, authentication, updates and recovery.
- Bob Hive MCP publish/selective retrieval and user consent.
