# Current architecture

## Context

```text
Chrome active tab --user-triggered capture--> MV3 extension
  Side panel --chrome.scripting--> bounded visible page text
       |       (page sharing starts unchecked)
       +-- chrome.storage.local: conversations
       +-- Native Messaging --> Node companion --> local Bob CLI
                                  |                 (Ask, sandbox, cost cap)
                                  +-- .env key stays in companion process
                                  +-- local conversation history
                                  +-- empty dedicated working directory
```

## Component responsibilities

- **Side panel:** chat UI, active capture request, per-message page sharing choice, Native Messaging client.
- **Service worker:** opens the side panel from the extension action.
- **Capture function:** execute in the target page's isolated extension context; extract bounded visible text and selected text; no actions.
- **Extension storage:** `chrome.storage.local` stores conversations; no sync by default.
- **Bridge client:** sends `{type, requestId, conversationId, text, page?}` and receives status, answer, and error envelopes over Chrome Native Messaging. Chrome framing is a 4-byte little-endian message length followed by JSON.
- **Native companion:** loads Bob Shell credentials, validates/bounds messages, invokes the installed Bob CLI, stores conversation history locally, and returns bounded output. It does not expose browser-control tools.
- **Future Bob Hive integration:** separate, consented context publishing/retrieval design after local Q&A is stable.

## Current Bob runtime contract

The local machine's Bob CLI 1.0.4 uses `--chat-mode ask`, `--output-format json`, `--max-coins`, and `--sandbox`; the question is piped via stdin and is never included in argv. IBM's current `bob run` documentation describes another interface with `--mode`, `--format`, `--max-cost`, `--max-turns`, and tool-group/MCP controls. This implementation follows the installed CLI and does not claim those tool-disable controls. Recheck the CLI interface and security behavior on upgrade.

## Key decisions

- Chrome-first Manifest V3 because Side Panel API is mature in Chrome 114+; portability deferred.
- Clean-room implementation rather than copying WebBrain code; WebBrain is GPL-3.0-or-later in the local checkout.
- Keep Bob Shell outside extension runtime. Use an explicitly installed native companion. Native Messaging avoids an open loopback listener.
- Page Q&A is read-only from the browser's perspective. The extension only captures text; it never clicks or changes a page.
- Local storage is MVP default. A memory backend abstraction, encryption, retention/export, Bob Hive, and remote VM deployment need separate decisions.
- Ask mode, sandbox, and an empty working directory are defense-in-depth. They are not a verified tool allowlist for this CLI; review the installed Bob capabilities before sensitive use.

## Open architecture decisions

- ACP or CLI lifecycle and session handling after the first vertical slice works.
- Local memory schema, encryption, retention, export and delete behavior.
- Remote VM deployment, authentication, updates and recovery.
- Bob Hive MCP publish/selective retrieval and user consent.
