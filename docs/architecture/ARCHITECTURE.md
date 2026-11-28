# Current architecture

## Context

```text
Chrome active tab --toolbar gesture--> MV3 extension
  Side panel --chrome.scripting--> bounded text, structure, media metadata, available captions
       |       (page sharing starts unchecked)
       +-- chrome.storage.local: conversations, mode, origin-to-chat map, auto-follow preference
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

- **Side panel:** chat UI, active capture request, optional automatic tab/navigation following, per-message page sharing choice, Native Messaging client.
- **Service worker:** opens the side panel from the extension action and records the HTTP(S) origin for tabs the user explicitly selects. `tabs` and HTTP/HTTPS host access are optional and requested only when the user turns on automatic page following in Settings.
- **Capture function:** executes in the target page's isolated extension context; extracts bounded text, headings, links, table samples, media metadata, and already-loaded video captions. Optional bounded scrolling can trigger lazy loading and restores the initial scroll position. It takes no browser actions.
- **Extension storage:** `chrome.storage.local` stores conversations, the multi-page conversation pointer, mode setting, and origin-to-chat map. `chrome.storage.session` stores captured page snapshots and explicit tab-origin associations; no sync by default.
- **Bridge client:** sends `{type, requestId, conversationId, text, page?}` and receives status, answer, and error envelopes over Chrome Native Messaging. Chrome framing is a 4-byte little-endian message length followed by JSON.
- **Native companion:** loads Bob Shell credentials, validates/bounds messages, invokes the installed Bob CLI, stores conversation history locally, and returns bounded output. It does not expose browser-control tools.
- **Future Bob Hive integration:** separate, consented context publishing/retrieval design after local Q&A is stable.
- **MCP settings:** hold endpoint name and URL in browser storage; credentials remain in the settings page/native message process memory for the connection. Tool discovery is read-only. Calls require a separate confirmation showing the tool, description, and argument JSON.

## Current Bob runtime contract

The local machine's Bob CLI 1.0.4 uses `--chat-mode ask`, `--output-format json`, `--max-coins`, and `--sandbox`; the question is piped via stdin and is never included in argv. IBM's current `bob run` documentation describes another interface with `--mode`, `--format`, `--max-cost`, `--max-turns`, and tool-group/MCP controls. This implementation follows the installed CLI and does not claim those tool-disable controls. Recheck the CLI interface and security behavior on upgrade.

## Key decisions

- Chrome-first Manifest V3 because Side Panel API is mature in Chrome 114+; portability deferred.
- Clean-room implementation rather than copying WebBrain code; WebBrain is GPL-3.0-or-later in the local checkout.
- Keep Bob Shell outside extension runtime. Use an explicitly installed native companion. Native Messaging avoids an open loopback listener.
- Page Q&A is read-only from the browser's perspective. Deep scan may scroll and restore page position; it never clicks, submits, or changes page data.
- Multi-page mode shares one chat across tabs and adds only user-captured pages. Site-session mode restores a separate chat by HTTP(S) origin after explicit toolbar selection.
- Optional automatic page following adds a bounded snapshot after tab activation or completed navigation only after Chrome grants `tabs` and HTTP/HTTPS host access. The explicit page-sharing control remains off until the user checks it.
- Binary image/video attachments and generated audio transcripts remain out of scope until a Bob Shell file/media transport is verified.
- Local storage is MVP default. A memory backend abstraction, encryption, retention/export, Bob Hive, and remote VM deployment need separate decisions.
- Ask mode, sandbox, and an empty working directory are defense-in-depth. They are not a verified tool allowlist for this CLI; review the installed Bob capabilities before sensitive use.

## Open architecture decisions

- ACP or CLI lifecycle and session handling after the first vertical slice works.
- Local memory schema, encryption, retention, export and delete behavior.
- Remote VM deployment, authentication, updates and recovery.
- Bob Hive MCP publish/selective retrieval and user consent.
