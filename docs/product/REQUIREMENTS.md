# Requirements and acceptance criteria

## Functional requirements

| ID | Requirement | Current state |
|---|---|---|
| FR-01 | Open the extension side panel from the toolbar action. | Verified in Chrome |
| FR-02 | Capture the active HTTP(S) page when the user clicks Add page; the action requests optional page access when needed and displays title and origin before sending. | Implemented; live permission flow should be rechecked after reload. |
| FR-03 | Extract bounded visible page text and selected text; include attached pages with Bob messages by default, with a Settings opt-out. | Implemented; max limits in code |
| FR-04 | Send a question through Chrome Native Messaging to a local Bob Shell companion and display its complete answer or actionable error. | Verified in Chrome with a harmless real Bob Shell response |
| FR-05 | Start a new conversation, switch among saved conversations, and delete all extension-side conversations. | Implemented |
| FR-06 | Show companion connection and request status. | Implemented; there is no editable remote endpoint in this local-only design |
| FR-07 | Support plain Bob chat without page context. | Implemented |
| FR-08 | Load the Bob API key only inside the companion process from ignored local `.env`. | Implemented; key is never sent to extension |
| FR-09 | Let the user choose multi-page chats or separate origin-based site sessions in Settings. | Implemented; local preference, Add page selection |
| FR-10 | In multi-page mode, retain up to four explicitly captured page sources in one chat; in site-session mode, restore the chat for a previously selected HTTP(S) origin. | Implemented; page contexts remain browser-session scoped |
| FR-11 | Capture bounded page structure, media metadata, available loaded caption cues, and optionally scroll to load more content while restoring the user's scroll position. | Implemented; no binary image/video or generated audio transcript capture yet |
| FR-12 | Optionally follow active-tab changes and completed navigations, adding bounded snapshots to the current chat after the user grants Chrome's optional HTTP/HTTPS page access. | Implemented in code; requires user enablement and live Chrome permission-flow validation |
| FR-13 | Export conversations and captured page sources to a local backup, and merge a supported backup into the current profile without overwriting existing chats. | Implemented in code; file picker/download flow needs live browser validation |
| FR-14 | Configure a Streamable HTTP MCP endpoint, discover tools, and run a user-selected tool only after showing its declared purpose and arguments for explicit confirmation. | Implemented in Settings and companion; tested against a synthetic protocol server; Bob Hive live discovery unavailable |
| FR-15 | Let users choose an authorized Bob Hive project or create one when supported, preview the research pack, and publish only after explicit confirmation. | Planned; dependent on Bob Hive tool discovery and project API contract |
| FR-16 | If Bob Hive access is missing, offer registration only when the server advertises a documented registration flow; otherwise explain how the user can request access. | Planned; registration flow unknown until the server is reachable |

## Non-functional requirements

- **NFR-01:** Chrome 116+ Manifest V3; current native-host registration targets macOS Chrome.
- **NFR-02:** No local HTTP server or browser-to-cloud Bob key exposure. Broad HTTP/HTTPS site access is optional and requested only for the user-enabled automatic-follow feature.
- **NFR-03:** Bound page text, questions, Native Messaging frames, Bob output, and request time.
- **NFR-04:** Keep the side panel usable at narrow widths, keyboard accessible, and clear about connection and page-context settings.
- **NFR-05:** Validate Native Messaging JSON envelopes and request identifiers; reject malformed or oversized messages.
- **NFR-06:** Keep user conversations in local extension storage and companion-local storage only; no sync, telemetry, or Bob Hive publishing in this MVP.

## Acceptance criteria for page Q&A

Given a normal website tab is active and the side panel is open, when the user clicks **Add page**, Chrome requests optional `tabs` and HTTP/HTTPS page access if needed, then the extension extracts bounded text, structure, and media metadata without contacting Bob. Optional deep scan scrolls in bounded passes and restores the original scroll position. Attached page context is included with Bob messages by default; a Settings opt-out keeps it local. The next user question sends the captured snapshot to Bob, including available already-loaded caption cues; media files are not sent. A local Bob answer is displayed in the same conversation. If the companion is missing or fails, the UI shows an actionable error and preserves the user's draft. The browser assistant has no API that can click, navigate, submit, or modify the active page.

## Conversation modes

- **Multi-page chat:** one selected conversation follows the user across tabs; up to four captured pages can be attached to a message.
- **Automatic page following:** off by default. When enabled in Settings, the extension captures HTTP/HTTPS pages after tab switches and completed navigation. Their context follows the same default-on inclusion setting as manually attached pages.
- **Backup:** Settings can export conversations and captured page sources, or merge an exported JSON backup. Import never overwrites existing chats; no Bob Shell credentials are included.
- **MCP tools:** A user may connect an HTTP MCP server with custom headers, view the server's tools and input schemas, and review arguments before an individual call. Credentials are not stored in browser storage. MCP tool results are remote, untrusted data.
- **Site session:** one conversation is mapped to each HTTP(S) origin. Opening Bob on a previously selected tab restores that origin's chat; with automatic following enabled, a newly visited origin also opens its own site chat and captures the page. Otherwise, click **Add page** in the already-open side panel to capture the active tab; no toolbar click is needed per page.
- Changing modes does not delete the other mode's conversations. Site origin mappings and conversation history are local; captured page snapshots are browser-session scoped and included in Bob messages by default unless disabled in Settings.

## Privacy requirements

- **PR-01:** Capture after an explicit user action by default. Automatic capture requires a separate Settings opt-in and Chrome permission grant.
- **PR-02:** Show page identity before transmission and provide a persistent Settings control to disable page-context sharing.
- **PR-03:** Persist conversations locally and provide delete-all controls.
- **PR-04:** No analytics or telemetry in MVP.
- **PR-05:** Never store the Bob API key in extension code, browser storage, messages, or command-line arguments.
- **PR-06:** Do not send page text to Bob Hive or remote memory by default.
- **PR-07:** Do not call an MCP tool until the user chooses it and confirms the exact argument payload; never pass page context to a tool implicitly.
