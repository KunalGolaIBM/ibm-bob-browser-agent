# Project status

**Updated:** 2026-11-28  
**Phase:** Bob Shell vertical slice; streaming/Stop, opt-in local memory, release ZIP builder, and generic Streamable HTTP MCP tooling implemented

## Completed

- Read the referenced conversation and inspected the local WebBrain architecture, Chrome manifest, package, licensing/governance, and source structure.
- Confirmed `bob` resolves in the current PATH and Node.js 25.0.0 is available. The installed Bob CLI is version 1.0.4 and its flags differ from the `bob run` interface in IBM's current online docs. The companion targets the installed CLI. A fixed, non-sensitive prompt successfully round-tripped through the real local companion and Bob runtime under a 0.5 Bobcoin maximum.
- Recorded market/repository comparisons and the Bob Shell/MCP/ACP integration evidence.
- Cloned shallow Page Assist and Cebian source references outside the app repo. Page Assist is MIT; Cebian is AGPL-3.0-only. Adapted one word-boundary truncation helper from Page Assist with an attribution/license notice; copied no Cebian code.
- User added a key to the ignored local `.env`; the companion loads it only into its own process and never logs or returns it.
- Expanded the AI-PDLC flow with stage gates, Agile cadence, DAG-based agent work protocol, and definitions of Ready/Done.
- Created a product brief, requirements, initial architecture and ADR, threat model, dependency backlog/DAG, and AI-native delivery workflow.
- Built a clean-room Chrome MV3 side panel with active-page capture, bounded visible text, unchecked per-message sharing consent, local multi-conversation storage, and delete-all.
- Changed the toolbar gesture to capture the active page into the chat in one click, then open the panel; automatic following remains optional. Reworded page sharing so the checkbox clearly says it sends captured content with this message only, and that it resets after sending.
- Implemented a Native Messaging host, macOS registration script, stdin prompt transport, bounded request/response handling, local companion conversation history, Ask mode, sandbox flag, cost cap, and dedicated empty working directory.
- Added a standalone UI preview using mocked Chrome APIs and a fake companion; visually reviewed capture, unchecked page sharing, pending response, and answer states in a browser.
- Pushed `main` to the requested `KunalGolaIBM/ibm-bob-browser-agent` repository. Small commits are signed after running `git ibmoss`; SSH has push access to this destination. The ChatGPT GitHub connector remains on the separate Gola-k account until a second account is linked in ChatGPT settings.
- The first real Bob response exposed a CLI output-format mismatch; the companion parser was fixed and a second harmless request returned the expected answer. The companion now also limits itself to one concurrent Bob process.
- Loaded the unpacked extension in Chrome, registered the Native Messaging host for extension ID `phocaeomdnjklekifkgflobmjcbfgeja`, restarted Chrome, and verified a harmless question and real Bob Shell answer in the extension side panel. The API key stayed in the local companion.
- The user confirmed live capture works. Reproducing the prior active-tab issue led to a fix based on WebBrain's `background.js`: disable persisted `openPanelOnActionClick` and call `sidePanel.open()` synchronously inside `action.onClicked` before awaiting storage.
- Added a Settings choice for multi-page chat versus origin-based site sessions. Site sessions restore for HTTP(S) origins only after the user has selected a page with the Bob toolbar action; prior tabs are remembered for the current browser session.
- Extended capture to headings, links, small table samples, image/video/audio metadata, already-loaded video caption cues, selected text, and optional bounded lazy-load scrolling with scroll restoration. These snapshots stay local unless the per-message sharing checkbox is selected.
- Reloaded the unpacked extension in Chrome and confirmed the new Settings page, site-session setting and Add page control. The synthetic local page was captured; its content remained local and the sharing box stayed unchecked.
- Expanded the local WebBrain audit to cover product feature groups, settings sections, tab capture/side-panel gesture flow, agent architecture, permissions/trust and the staged feature roadmap. All current integration tests remain Bob-only; future provider adapters are not enabled in the current validation path.
- Added optional automatic page following: the Settings toggle requests Chrome's optional `tabs` and HTTP/HTTPS site permissions in response to the user's click; when enabled, active-tab switches and completed navigations add bounded local snapshots to the active chat. Per-message sharing consent remains separate and unchecked. Live Chrome permission-prompt and real-tab-switch validation is still pending.
- Added local JSON backup export/import for conversations and captured page sources. Imports merge new chat IDs and preserve existing chats; the backup format does not include Bob Shell credentials. Live browser download/file-picker validation is pending.
- Refreshed the Bob Shell integration research against IBM's current docs: the installed 1.0.4 CLI is on a support-ending path; IBM's current guidance requires 2.0.9+, and the v2 `bob run` tool-group flags allow a tighter read-only boundary. The docs do not specify a non-interactive image attachment format, so image forwarding remains blocked on a live CLI spike.
- Added version-aware Bob CLI argument builders: current v2 `bob run` uses Ask mode, cost/turn caps and disables the documented tool groups; v1.0.4 remains supported by its legacy invocation. The v2 command path has synthetic argument/output tests but has not been run against a v2 installation.
- Re-ran a harmless live request through the updated native companion and installed IBM Bob Shell 1.0.4; Bob returned the expected `READY` response. No page content was included.
- Added a generic Streamable HTTP MCP settings connector with discovery and per-call confirmation. Credentials stay transient; only server name and URL persist. Protocol tests use a synthetic server. Initial Bob Hive access required the IBM VPN; live authenticated project operations remained unknown at that time.
- Refreshed the top-level README into an open-source project guide with installation, setup, usage, test, security, and roadmap sections.
- Added stream-json response rendering and a Stop action that terminates the active Bob process; successful responses are saved only after completion. The final live Native Messaging-to-Bob smoke test passed on the installed v1.0.4 runtime with a harmless prompt and no page content.
- Added an optional, bounded personal memory note in Settings. It remains local and is omitted from Bob requests unless the user checks the per-message sharing box. Backup/export includes the note; current local storage is not encrypted.
- Added a Bob Shell capability catalog covering documented tool groups, built-ins, slash commands, MCP setup, transports, non-interactive behavior, and ACP. A disposable Bob CLI MCP test initialized and listed a localhost tool and emitted a `use_mcp_tool` request, but the fixture received zero `tools/call` requests even with its tool explicitly allowed. Bob Shell MCP therefore remains unverified from this extension.
- Connected to Bob Hive over the IBM VPN: server `bobhive` v1.0.0, protocol 2025-03-26, 17 tools discovered. A read-only `list_projects` call using a unique synthetic member returned no projects. No Bob Hive credentials exist in the process environment or project `.env`, and no registration or real member lookup was performed.
- Recorded the live tool groups and schemas. The advertised `register_member` description says repeat registration rotates/invalidate the previous key and includes instructions to write credentials into Bob config; those server-provided instructions are treated as untrusted and were not followed.
- Implemented schema-gated Bob Hive identity/key injection for explicitly approved Settings calls. Credentials remain transient, tool approval previews redact `member_key`, and companion MCP connections expire after ten idle minutes. New tests cover supported identity fields, explicit overrides, and redaction. Authenticated calls still need a valid member/key pair.
- Added a Bob Hive-specific “Review my project list” shortcut that prepares the read-only `list_projects` call and opens the existing approval dialog. It is shown only for a `bobhive` server exposing that tool and requires credentials before proceeding; real project results have not yet been verified.
- Added an explicit registration form with the server-advertised member-ID validation and key-rotation warning. Registration remains a user-approved operation; the extension does not persist the returned key.
- Added deployment/storage guidance recommending no product backend or database for the first local-companion release, plus a versioned extension-only ZIP builder. The ZIP builder ran successfully and confirmed its archive contains the manifest at the root without `.env` or key material.
- Ran 26 Node tests successfully, JavaScript syntax checks, HTML parsing, diff checks, and the extension archive build. Added and pushed signed commits `0101f0a` and `66cc4c3` to the IBM-owned remote.
- Ran an isolated Playwright Chromium UI check for the updated settings and side panel. It found a browser parse error in the New Chat handler; the extra brace is fixed, the saved-memory opt-in now renders and stays unchecked by default, and New Chat works. A narrow 400px viewport has no horizontal overflow. Added an ES-module syntax regression test; 26 Node tests pass.
- Left the supplied WebBrain checkout untouched.

## Current limitations

- The installed CLI is Bob Shell v1.0.4. The v1 adapter sets a synthetic MCP allowlist entry and sandbox; the v2 command builder disables documented tool groups, but live v2 compatibility and tool restrictions remain unverified. Bob Shell 1.x support ends 2027-01-06; test the adapter against a supported 2.0.9+ installation before relying on it long term.
- Binary image/video capture and audio transcription are not implemented. IBM Bob Shell's local CLI image/file attachment path still needs a direct integration test before implementing binary media forwarding.
- Bob Hive transport and tool discovery work over VPN. Authenticated member lookup, project selection, registration, research publishing, and deletion remain unimplemented pending a member/key and explicit member-ID choice.
- Bob Hive, remote VM memory, browser actions, and Firefox are not implemented.
- Project is licensed MIT; the adapted Page Assist helper retains its separate MIT notice in `THIRD_PARTY_NOTICES.md`. Cebian code is not included.
- Chrome Native Messaging setup requires the unpacked extension ID, running the registration script, and restarting Chrome.
- The unpacked extension in the user's regular Chrome profile still needs a reload and live navigation/permission checks. Playwright's isolated Chrome for Testing profile loads the UI, but its native host lookup did not find the companion, so the Playwright run could not send a Bob request. The separately tested local native host stream remains the live Bob evidence.

## Next work, in order

1. Reload the unpacked extension and validate automatic following, page changes, permission denial/revocation, both conversation modes, streaming Stop, and the opt-in memory controls in Chrome.
2. Add browser runtime coverage for tab activation, stale grants, denied access, and both conversation modes.
3. Verify the Bob Shell adapter on a supported 2.x installation and design a Bob-owned MCP/ACP path only after a local fixture tool is demonstrably invoked with a reliable approval boundary.
4. Obtain a chosen Bob Hive member ID and valid credentials, verify whether headers or `member_key` tool arguments authenticate requests, then implement authenticated project selection before any publish flow.
5. Test Bob Shell's local image/file attachment route before implementing image pixels or video frames; treat audio transcription as a separate opt-in capability.
6. Expand settings for privacy, memory destinations, retention and integrations; validate the export/import flow in Chrome.
7. Complete store privacy disclosures, platform-specific signed companion installers, clean install/uninstall and cross-platform packaging before any public release.
