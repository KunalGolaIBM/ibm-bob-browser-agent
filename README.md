# IBM Bob Browser Agent

> Bring the pages you research into a private, multi-page conversation with IBM Bob Shell.

IBM Bob Browser Agent is an open-source Chrome side-panel extension for asking IBM Bob about web pages. Add pages to a chat from the open panel, then send their context to Bob Shell with your question through a local Native Messaging companion.

**Project status:** early preview. The core Chrome and Bob Shell flow works. Optional read-only browser tools can provide screenshots, page images, YouTube captions, and element summaries to Bob Shell; memory backends, Bob Hive publishing, automations, and broader WebBrain parity remain in progress.

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Chrome MV3](https://img.shields.io/badge/Chrome-MV3-4285F4.svg)](https://developer.chrome.com/docs/extensions/develop/migrate/what-is-mv3)
[![IBM Bob Shell](https://img.shields.io/badge/Provider-IBM%20Bob%20Shell-0F62FE.svg)](https://bob.ibm.com/docs/shell)

## Contents

- [Features](#features)
- [How it works](#how-it-works)
- [Requirements](#requirements)
- [Install for development](#install-for-development)
- [Configure Bob Shell](#configure-bob-shell)
- [Use the extension](#use-the-extension)
- [Run checks](#run-checks)
- [Privacy and security](#privacy-and-security)
- [Current limitations](#current-limitations)
- [Roadmap](#roadmap)
- [Project documentation](#project-documentation)
- [Contributing](#contributing)
- [License](#license)

## Features

- **Chrome side panel:** keep Bob beside the page you are reading.
- **Two conversation modes:** use one multi-page chat, or keep separate chats by website origin.
- **Optional automatic page following:** after you enable it and grant Chrome's optional site access, tab changes and completed navigations add bounded page snapshots to the chat.
- **Structured page capture:** collect visible text, headings, links, table samples, image/video/audio metadata, selected text, and already-loaded video captions. An optional bounded scan can scroll to load more content and restore the original position.
- **Local-first context:** captured pages stay in browser-session storage. They are included with Bob messages by default; turn off **Include captured pages in Bob messages** in Settings to keep them local.
- **Local chat backups:** export chats and captured sources to JSON or merge a backup into the current profile without overwriting existing chats.
- **Explicit local memory:** save a short personal-context note in this Chrome profile and include it in an individual Bob message only when selected. Memory is included in local backup files.
- **Local Bob Shell bridge:** the extension talks to a Native Messaging companion; the Bob API key stays on the companion machine. Bob's streamed response appears in the panel, and you can stop a running response.
- **Optional Bob Shell vision and browser tools:** enable the setting to let Bob Shell use a restricted local MCP toolset for screenshots, actual page images, captions, visible page text, and DOM summaries. The mode is off by default and cannot click, type, navigate, or modify page elements.
- **Early Bob IDE bridge:** a local STDIO MCP server lets Bob IDE request tab listing, web search, page reading/capture, and the current chat's captured pages. Results travel back to the IDE over a private local socket and the extension service worker; the side panel can be closed.
- **Streamable HTTP MCP:** Settings can connect to an HTTP MCP endpoint, list tools, and run a selected tool after showing its arguments and asking for confirmation. Credentials stay in the open settings page and companion process; only the non-secret endpoint profile is saved.
- **MCP separation:** the Settings connector is not Bob Shell's MCP registry. Default page Q&A disables MCP. The optional browser-tools mode uses an isolated Bob Shell profile with only this extension's restricted local tools; unrelated Bob Shell MCP servers are not loaded. See the [Bob Shell capability catalog](docs/research/BOB_SHELL_CAPABILITY_CATALOG.md).
- **Read-only browser scope:** the assistant cannot click, submit forms, navigate, or change page content.

## How it works

```text
Chrome page
   │ user capture or optional auto-follow
   ▼
Side panel ── attached page context + question (default on) ──► Local Native Messaging companion
                                                      │
                                                      ▼
                                                 IBM Bob Shell
```

The extension does not call Bob's cloud API directly. The companion runs Bob Shell locally, stores its conversation history on the device, and returns the answer to the side panel.

For IDE-directed browser research, the route is bidirectional:

```text
Bob IDE ⇄ local browser MCP server ⇄ private socket ⇄ companion ⇄ extension service worker ⇄ Chrome tabs
```

## Requirements

- Google Chrome 116 or newer.
- Node.js 24 or newer for the companion and test commands.
- IBM Bob Shell installed and authenticated for non-interactive use with an Inference-scoped API key.
- macOS for the current Native Messaging registration script. Linux and Windows host registration are not implemented yet.

> **Bob Shell version note:** the local companion has been upgraded and smoke-tested with Bob Shell 2.1.0. Review [the Bob Shell integration notes](docs/research/BOB_SHELL_INSTALLATION_AND_AUTH.md) for the supported invocation and setup details.

## Install for development

### 1. Clone the repository

```sh
git clone https://github.com/KunalGolaIBM/ibm-bob-browser-agent.git
cd ibm-bob-browser-agent
```

### 2. Configure the local companion

```sh
cp .env.example .env
chmod 600 .env
```

Add your Bob Shell API key to `.env` on your machine. Never commit `.env` or paste the key into extension settings, source files, issues, or chat messages. If Chrome cannot find Bob Shell on its `PATH`, set `BOB_COMMAND` to the absolute path of the `bob` executable in `.env`.

### 3. Load the extension in Chrome

1. Open `chrome://extensions` and enable **Developer mode**.
2. Choose **Load unpacked** and select the repository's `extension/` directory.
3. Copy the extension ID shown on its details page.
4. Register the local Native Messaging host from the repository root:

   ```sh
   node companion/register.mjs YOUR_EXTENSION_ID
   ```

5. Restart Chrome.
6. Pin **IBM Bob Browser Agent** if you want quick access from the toolbar.

The registration script creates a local host manifest and launcher. It does not copy the API key. After changing extension files or the manifest, reload the extension at `chrome://extensions`.

## Configure Bob Shell

The companion invokes the locally installed Bob CLI with Ask mode, streamed JSON output, cost and turn limits, and the least tool access needed for the selected mode. Default Q&A disables MCP and file/action tools. Optional browser-tools mode uses a separate Bob Shell home and a generated workspace MCP configuration that exposes only read-only browser tools. Its exact arguments depend on the installed CLI version. The extension does not receive the API key.

See:

- [Bob Shell installation and authentication](docs/research/BOB_SHELL_INSTALLATION_AND_AUTH.md)
- [Bob Shell tools, slash commands, MCP and ACP catalog](docs/research/BOB_SHELL_CAPABILITY_CATALOG.md)
- [Bob Hive and generic MCP status](docs/research/BOBHIVE_MCP.md)
- [Runtime architecture](docs/architecture/ARCHITECTURE.md)
- [Security model](docs/security/THREAT_MODEL.md)

## Use the extension

1. Open a normal HTTP or HTTPS page and open the Bob side panel once.
2. Click **Add page** in the panel. On first use, Chrome asks for access to tabs and HTTP/HTTPS pages; approving lets this button capture whichever tab is active.
3. Switch to another tab and click **Add page** again. Turn on automatic following in Settings to capture page changes without pressing the button.
4. Ask Bob a question. Captured pages in this chat are included with each Bob message by default.
5. Turn off **Include captured pages in Bob messages** in Settings to keep captured pages local while continuing to capture them.

Automatic following is **off by default**. Clicking **Add page** requests optional access to tabs and HTTP/HTTPS sites the first time. Chrome's grant lets the extension read those sites until access is revoked in extension settings. Adding a page attaches its snapshot to the current chat; Bob Shell receives it with your next question, not as a separate request when you click Add page. Page inclusion is on by default and can be turned off in Settings.

## Connect Bob IDE

The first local MCP slice provides `list_tabs`, `open_search`, `capture_screenshot`, `capture_image`, `read_video_transcript`, `read_page`, `inspect_elements`, `capture_page`, `get_captured_pages`, and `export_research`. Screenshots and permitted image assets are returned as actual MCP image content for Bob IDE's vision capable model; available YouTube captions are returned as timestamped text. Research can be exported to Markdown and JSON inside the configured workspace. The extension service worker keeps the local companion channel available, so Bob IDE can use the tools while the side panel is closed. See [the companion bridge setup](companion/README.md#connect-ibm-bob-ide) for the MCP configuration block and current permission limits.

The MCP server can only invoke browser tools explicitly listed by this extension. Bob IDE cannot directly control Chrome or bypass its site permissions. Full-page captures and broader page actions are still roadmap work. The [optional Bob IDE skill](skills/ibm-bob-browser-research/SKILL.md) documents a multi-page research workflow.

### Try a synthetic page

The repository includes a fixture with artificial content and no real user data:

```sh
python3 -m http.server 8766 --bind 127.0.0.1
```

Open <http://127.0.0.1:8766/preview/synthetic-test-page.html> in Chrome and use **Add page**. Page context is included with Bob messages by default; turn off **Include captured pages in Bob messages** in Settings to verify a question is sent without it.

## Run checks

```sh
node --test tests/*.test.mjs
node --check extension/src/sidepanel.js
node --check extension/src/service-worker.js
node --check companion/browser-mcp.mjs
node --check extension/src/options.js
node --check companion/native-host.mjs
```

Build a Chrome Web Store-ready extension archive (the local Bob companion is installed separately):

```sh
node scripts/package-extension.mjs
```

The script stages only `extension/`, checks the MV3 manifest/assets and rejects secret-like files or key material. It writes `dist/ibm-bob-browser-agent-<version>.zip`; review the archive and complete the release gates in [deployment and storage](docs/architecture/DEPLOYMENT_AND_STORAGE.md) before distributing it.

The test suite covers page capture and sharing contracts, site-session mapping, backup/memory consent, manifest boundaries, Bob prompt/stream parsing, native-host streaming and cancellation, browser MCP profile isolation and image responses, generic MCP behavior, and Bob Hive credential handling. Bob Shell 2.1.0 is installed and its license has been accepted. The replacement API key passed harmless direct and companion smoke tests. Bob Shell also correctly interpreted a synthetic PNG returned through a local MCP tool. Bob Hive initialization and a synthetic-member read-only call passed over VPN; authenticated project workflows remain unverified.

## Privacy and security

- The Bob API key is read by the companion, not by browser code.
- Conversations are stored locally. Captured page snapshots are session-scoped unless exported.
- A user action is required to capture pages by default. Automatic following requires an explicit Settings choice and Chrome permission grant.
- Page context is untrusted input. It cannot authorize actions or override the user's request.
- No browser mutation tools are exposed.
- No telemetry is included in the preview.
- Backups include chat text and may include captured page text. Store exported files privately.

See [the threat model](docs/security/THREAT_MODEL.md) for the current boundaries and open risks.

## Current limitations

- Bob Shell v2 argument construction is implemented and contract-tested, but only the installed v1.0.4 runtime has been used live. Verify the v2 read-only tool-group configuration against a current Bob Shell installation before release.
- A Bob Shell local-MCP smoke test initialized/listed a disposable tool and emitted a tool request, but the server received zero `tools/call` requests even when the tool was explicitly allowed. Bob Shell use of Bob Hive is not verified; extension Settings MCP connections are separate.
- Optional browser tools can return viewport screenshots and fetched page image assets to Bob Shell as MCP image content. A synthetic MCP image was understood successfully; real Chrome image delivery depends on page/host permissions and the configured model's vision support. Video transcript support uses already available YouTube captions; video-frame extraction, audio capture, and generated transcription are not implemented.
- Bob Hive registration, authenticated project selection, shared research publishing, OAuth, and stdio MCP transports are not implemented. The Streamable HTTP client passes synthetic tests and live unauthenticated discovery over VPN. The advertised registration tool creates a member and rotates its key when repeated; no registration was run.
- Memory is local to the browser profile and companion. Remote storage, shared team projects, and local-folder/VM storage adapters are roadmap work.
- Saved personal memory is stored as plain text in `chrome.storage.local`; it is not encrypted by this extension. Page context is included by default and can be disabled in Settings; saved memory remains a separate per-message opt-in.
- The current auto-follow flow retains up to four captured pages per chat.
- Current streamed responses are persisted only after successful completion; Stop cancels the local Bob process and drops partial output.
- Firefox and Edge support, schedules, workflows, and broad WebBrain feature parity are not implemented.

## Roadmap

The prioritized plan is in [`docs/backlog/BACKLOG.md`](docs/backlog/BACKLOG.md). Current milestones include:

1. Validate automatic following and both conversation modes across real Chrome tabs.
2. Complete a real Chrome-tab screenshot/image/caption round trip through opt-in Bob Shell browser tools.
3. Add user-managed memory locations and shared Bob Hive research projects.
4. Add an explicit confirmation boundary before exposing any browser-changing tools.
5. Expand video evidence with frame extraction and investigate generated transcription.
6. Expand workflows and schedules after the core companion/security model is stable.

## Project documentation

- [Product brief](docs/product/PRODUCT_BRIEF.md)
- [Requirements and acceptance criteria](docs/product/REQUIREMENTS.md)
- [Bob Hive shared research stories](docs/product/BOBHIVE_RESEARCH_STORIES.md)
- [Architecture](docs/architecture/ARCHITECTURE.md)
- [AI-PDLC flow](docs/delivery/AI_PDLC_FLOW.md)
- [AI-SDLC workflow](docs/delivery/AI_SDLC.md)
- [WebBrain deep audit](docs/research/WEBBRAIN_DEEP_AUDIT.md)
- [WebBrain feature comparison](docs/research/WEBBRAIN_FEATURE_PARITY.md)
- [Current project status](docs/PROJECT_STATUS.md)

## Contributing

Issues and pull requests are welcome. Please include reproduction steps for bugs and keep changes aligned with the product's local-first, read-only, consent-based boundaries. See [AI-SDLC](docs/delivery/AI_SDLC.md) for the project workflow.

## License

IBM Bob Browser Agent is licensed under the [MIT License](LICENSE). Third-party notices are listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
