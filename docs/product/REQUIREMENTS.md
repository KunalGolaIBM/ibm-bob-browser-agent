# Requirements and acceptance criteria

## Functional requirements

| ID | Requirement | Current state |
|---|---|---|
| FR-01 | Open the extension side panel from the toolbar action. | Verified in Chrome |
| FR-02 | Capture the active HTTP(S) page only after an explicit user click; display title and origin before sending. | Failing in live Chrome. Toolbar tab binding and synchronous panel-open path are being corrected; keep this release-blocked until the synthetic page passes. |
| FR-03 | Extract bounded visible page text and selected text; do not send or persist it unless the user opts into sharing for that message. | Implemented; max limits in code |
| FR-04 | Send a question through Chrome Native Messaging to a local Bob Shell companion and display its complete answer or actionable error. | Verified in Chrome with a harmless real Bob Shell response |
| FR-05 | Start a new conversation, switch among saved conversations, and delete all extension-side conversations. | Implemented |
| FR-06 | Show companion connection and request status. | Implemented; there is no editable remote endpoint in this local-only design |
| FR-07 | Support plain Bob chat without page context. | Implemented |
| FR-08 | Load the Bob API key only inside the companion process from ignored local `.env`. | Implemented; key is never sent to extension |

## Non-functional requirements

- **NFR-01:** Chrome 116+ Manifest V3; current native-host registration targets macOS Chrome.
- **NFR-02:** No local HTTP server, broad site host permissions, or browser-to-cloud Bob key exposure.
- **NFR-03:** Bound page text, questions, Native Messaging frames, Bob output, and request time.
- **NFR-04:** Keep the side panel usable at narrow widths, keyboard accessible, and clear about connection and sharing state.
- **NFR-05:** Validate Native Messaging JSON envelopes and request identifiers; reject malformed or oversized messages.
- **NFR-06:** Keep user conversations in local extension storage and companion-local storage only; no sync, telemetry, or Bob Hive publishing in this MVP.

## Acceptance criteria for page Q&A

Given a normal website tab is active and the side panel is open, when the user clicks **Capture**, the extension extracts bounded visible text and shows the page origin without contacting Bob. Before sending, the page-sharing checkbox is unchecked. If the user leaves it unchecked, only the question reaches the companion. If the user checks it, that message includes the captured title, URL, selected text, and bounded visible text. A local Bob answer is displayed in the same conversation. If the companion is missing or fails, the UI shows an actionable error and preserves the user's draft. The browser assistant has no API that can click, navigate, submit, or modify the active page.

## Privacy requirements

- **PR-01:** Capture only after an explicit user action.
- **PR-02:** Show page identity and sharing choice before transmission.
- **PR-03:** Persist conversations locally and provide delete-all controls.
- **PR-04:** No analytics or telemetry in MVP.
- **PR-05:** Never store the Bob API key in extension code, browser storage, messages, or command-line arguments.
- **PR-06:** Do not send page text to Bob Hive or remote memory by default.
