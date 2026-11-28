# Project status

**Updated:** 2026-11-28  
**Phase:** Bob Shell vertical slice verified in Chrome; multi-page/site-session choice and structured page capture implemented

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
- Created a private GitHub remote and pushed the project. Small commits were signed after running `git ibmoss`; GitHub marks the latest signature Verified. The push used the default authenticated SSH transport because the alias's transport key maps to a different GitHub account.
- The first real Bob response exposed a CLI output-format mismatch; the companion parser was fixed and a second harmless request returned the expected answer. The companion now also limits itself to one concurrent Bob process.
- Loaded the unpacked extension in Chrome, registered the Native Messaging host for extension ID `phocaeomdnjklekifkgflobmjcbfgeja`, restarted Chrome, and verified a harmless question and real Bob Shell answer in the extension side panel. The API key stayed in the local companion.
- The user confirmed live capture works. Reproducing the prior active-tab issue led to a fix based on WebBrain's `background.js`: disable persisted `openPanelOnActionClick` and call `sidePanel.open()` synchronously inside `action.onClicked` before awaiting storage.
- Added a Settings choice for multi-page chat versus origin-based site sessions. Site sessions restore for HTTP(S) origins only after the user has selected a page with the Bob toolbar action; prior tabs are remembered for the current browser session.
- Extended capture to headings, links, small table samples, image/video/audio metadata, already-loaded video caption cues, selected text, and optional bounded lazy-load scrolling with scroll restoration. These snapshots stay local unless the per-message sharing checkbox is selected.
- Reloaded the unpacked extension in Chrome and confirmed the new Settings page, site-session setting and Add page control. The synthetic local page was captured; its content remained local and the sharing box stayed unchecked.
- Expanded the local WebBrain audit to cover product feature groups, settings sections, tab capture/side-panel gesture flow, agent architecture, permissions/trust and the staged feature roadmap. All current integration tests remain Bob-only; future provider adapters are not enabled in the current validation path.
- Left the supplied WebBrain checkout untouched.

## Current limitations

- The installed CLI does not expose the execute/MCP-disable flags shown in the separate `bob run` interface, so its tool isolation must be reviewed before sharing sensitive page text.
- Binary image/video capture and audio transcription are not implemented. IBM Bob Shell's local CLI image/file attachment path still needs a direct integration test before implementing binary media forwarding.
- Bob Hive, remote VM memory, browser actions, and Firefox are not implemented.
- Project is licensed MIT; the adapted Page Assist helper retains its separate MIT notice in `THIRD_PARTY_NOTICES.md`. Cebian code is not included.
- Chrome Native Messaging setup requires the unpacked extension ID, running the registration script, and restarting Chrome.
- GitHub CLI authentication is unavailable; the private repo was created in the existing browser session and pushed over the already authenticated SSH account. GitHub verifies the latest signed commit; local verification reports no allowed-signers principal.

## Next work, in order

1. Validate site-session restoration across tabs and navigation, and validate the multi-page mode switch against saved conversations.
2. Verify that captured page content reaches Bob only after checking the per-message sharing box.
3. Add browser runtime tests for tab activation, stale grants, denied access, and both mode transitions.
4. Test Bob Shell's local image/file attachment route, then design image and video-frame capture with explicit size and sharing controls; treat audio transcription as a separate opt-in capability.
5. Validate local data deletion, timeouts, and companion failure states.
6. Proceed through the WebBrain feature parity/DAG plan with IBM Bob Shell as the only provider in current integration tests.
