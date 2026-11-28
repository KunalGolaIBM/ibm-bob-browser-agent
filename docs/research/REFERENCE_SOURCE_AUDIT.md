# Page Assist and Cebian source audit

**Reviewed:** 2026-11-28. These shallow clones are in workspace `reference-repos/`, outside the new project tree and not extension dependencies.

## Page Assist

- Revision `4bc9f48b43fa05f277edb6d6b9bef2f1b6ea78f4`, observed package version 1.0.9, `LICENCE` says MIT.
- WXT/Vite-based browser builds use a React/TypeScript side panel; browser entrypoints are under `src/entries/`, background logic in `src/entries/background.ts`, and UI at `src/entries/sidepanel/`.
- Provider/model implementations are organized under `src/models/`; website retrieval has parser/chain/service modules; local chat persistence and settings are separated into stores and Dexie DB modules.
- The repository is a feature-rich multi-provider application with numerous dependencies and broad browser support. Its manifest requests broad HTTP/HTTPS/file host access for website and provider features. We should not import that permission footprint into our smaller project.
- We adapted only the concise word-boundary truncation logic from `src/libs/get-tab-contents.ts` into `extension/src/sidepanel.js`, preserving the copyright/license in `THIRD_PARTY_NOTICES.md`. No package code or provider implementation was copied.

## Cebian

- Revision `92c7e5db2ce5f78f5d30b1a22ea4d784923747f2`; repository README and `LICENSE` identify AGPL-3.0-only.
- WXT + React + TypeScript architecture separates side-panel entrypoints, background agent/session/chat modules, browser tools, provider registry, and persistence. Its page context is gathered in a privileged background module via `chrome.scripting.executeScript`, then composed separately into the user message. The repository has explicit untrusted-page boundaries, typed tool schemas, tests, and stored chat sessions.
- Its manifest requests a much wider browser capability surface (including tabs, cookies, history, downloads, debugger, and `<all_urls>`) to support its broad agent and recording features. Those permissions are not appropriate for our MVP.
- No Cebian code has been copied. AGPL-3.0-only is materially different from MIT and has source-disclosure obligations for distributed/modified works and network-served modifications; do not reuse code unless adopting those terms or receiving a separate license.

## Design takeaways

- Separate browser capture, runtime/session coordination, persistence, provider integration, and UI into explicit modules as the app grows.
- Keep capture in a privileged extension context, capture only after user action, and send bounded plain text rather than raw HTML by default.
- Store a typed conversation/session model instead of treating chat as a single mutable transcript.
- Use Native Messaging as a candidate for local Bob Shell access; a web-origin HTTP sidecar introduces additional loopback authentication and Chrome Local Network Access concerns.
- Keep the MVP permission set small. The current project uses `activeTab`, `scripting`, `sidePanel`, `storage`, and `nativeMessaging`; it does not request broad host access or expose a loopback HTTP bridge.

## Source-specific files reviewed

- Page Assist: `wxt.config.ts`, `src/entries/background.ts`, `src/entries/sidepanel/App.tsx`, `src/libs/get-tab-contents.ts`, `src/models/`, `src/db/`, `LICENCE`.
- Cebian: `wxt.config.ts`, `entrypoints/sidepanel/`, `entrypoints/background/agent/page-context.ts`, `entrypoints/background/agent/prompt-composer.ts`, `lib/tools/read-page.ts`, `lib/providers/`, `LICENSE`.
