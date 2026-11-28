# Project status

**Updated:** 2026-11-28  
**Phase:** Bob Shell vertical slice; optional automatic page following, local backups, and initial Streamable HTTP MCP tooling implemented

## Completed

- Read the referenced conversation and inspected the local WebBrain architecture, Chrome manifest, package, licensing/governance, and source structure.
- Confirmed `bob` resolves in the current PATH and Node.js 25.0.0 is available. The installed Bob CLI is version 1.0.4 and its flags differ from the `bob run` interface in IBM's current online docs. The companion targets the installed CLI. A fixed, non-sensitive prompt successfully round-tripped through the real local companion and Bob runtime under a 0.5 Bobcoin maximum.
- Recorded market/repository comparisons and the Bob Shell/MCP/ACP integration evidence.
- Cloned shallow Page Assist and Cebian source references outside the app repo. Page Assist is MIT; Cebian is AGPL-3.0-only. Adapted one word-boundary truncation helper from Page Assist with an attribution/license notice; copied no Cebian code.
- User added a key to the ignored local `.env`; the companion loads it only into its own process and never logs or returns it.
- Expanded the AI-PDLC flow with stage gates, Agile cadence, DAG-based agent work protocol, and definitions of Ready/Done.
- Created a product brief, requirements, initial architecture and ADR, threat model, dependency backlog/DAG, and AI-native delivery workflow.
- Built a clean-room Chrome MV3 side panel with active-page capture, bounded visible text, unchecked per-message sharing consent, local multi-conversation storage, and delete-all.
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
- Added a generic Streamable HTTP MCP settings connector with discovery and per-call confirmation. Credentials stay transient; only server name and URL persist. Protocol tests use a synthetic server. The provided Bob Hive hostname returned DNS `ENOTFOUND`, so its actual tool list, authentication, member registration, and project operations remain unknown.
- Refreshed the top-level README into an open-source project guide with installation, setup, usage, test, security, and roadmap sections.
- Left the supplied WebBrain checkout untouched.

## Current limitations

- The installed CLI does not expose the execute/MCP-disable flags shown in the separate `bob run` interface, so its tool isolation must be reviewed before sharing sensitive page text.
- Bob Shell 1.x support ends 2027-01-06; migrate the companion to a verified 2.0.9+ adapter before relying on this integration long term.
- Binary image/video capture and audio transcription are not implemented. IBM Bob Shell's local CLI image/file attachment path still needs a direct integration test before implementing binary media forwarding.
- Bob Hive live integration is not verified; the current environment cannot resolve the server address and no member/key values were supplied. Project selection, create/register, research publishing, and deletion remain unimplemented.
- Bob Hive, remote VM memory, browser actions, and Firefox are not implemented.
- Project is licensed MIT; the adapted Page Assist helper retains its separate MIT notice in `THIRD_PARTY_NOTICES.md`. Cebian code is not included.
- Chrome Native Messaging setup requires the unpacked extension ID, running the registration script, and restarting Chrome.
- GitHub CLI authentication is unavailable. The current destination repository is public; the ChatGPT GitHub connector is still connected to Gola-k and cannot push code.

## Next work, in order

1. Enable automatic page following in Chrome Settings and grant its optional site access; validate tab switches, completed navigations, and denial/revocation behavior live.
2. Verify that automatically captured page content reaches Bob only after checking the per-message sharing box.
3. Add browser runtime tests for tab activation, stale grants, denied access, and both conversation modes.
4. Test Bob Shell's local image/file attachment route, then implement images and video frames with explicit size and sharing controls; treat audio transcription as a separate opt-in capability.
5. Expand settings for display, privacy, memory, storage, and integrations, then validate the export/import flow in Chrome.
6. Proceed through the WebBrain feature parity/DAG plan with IBM Bob Shell as the only provider in current integration tests.
