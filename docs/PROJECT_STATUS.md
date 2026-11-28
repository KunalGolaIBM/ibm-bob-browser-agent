# Project status

**Updated:** 2026-11-28  
**Phase:** First vertical slice loaded in Chrome; live Bob chat passed; tab-selection fix implemented and awaiting Chrome reload verification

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
- The synthetic page is open for capture verification. The user approved temporary activeTab access. Browser testing showed the side panel could lose the selected page context after opening, leaving Capture without a tab ID. The action now records the tab ID from the toolbar click and opens the panel for that tab; capture uses this saved target. The code change is awaiting reload and live verification in Chrome. No page text has been sent to Bob.
- Left the supplied WebBrain checkout untouched.

## Current limitations

- The installed CLI does not expose the execute/MCP-disable flags shown in the separate `bob run` interface, so its tool isolation must be reviewed before sharing sensitive page text.
- Synthetic page capture is not yet verified; reload the unpacked extension and retry from the synthetic page.
- Bob Hive, remote VM memory, browser actions, and Firefox are not implemented.
- Project is licensed MIT; the adapted Page Assist helper retains its separate MIT notice in `THIRD_PARTY_NOTICES.md`. Cebian code is not included.
- Chrome Native Messaging setup requires the unpacked extension ID, running the registration script, and restarting Chrome.
- GitHub CLI authentication is unavailable; the private repo was created in the existing browser session and pushed over the already authenticated SSH account. GitHub verifies the latest signed commit; local verification reports no allowed-signers principal.

## Next work, in order

1. Reload the unpacked extension, click its toolbar action from the synthetic local test page, and verify capture while keeping page sharing unchecked.
2. Validate page-sharing consent, local data deletion, timeouts, and companion failure states.
3. Configure a local SSH allowed-signers file if local signature verification is required.
4. Decide whether to adopt ACP or Bob Hive MCP after capture/privacy checks are stable; preserve explicit per-send consent and data-retention controls.
