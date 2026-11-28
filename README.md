# IBM Bob Browser Agent

A Chrome side-panel companion that sends deliberately selected page context to a user-configured IBM Bob runtime. This repository is a clean implementation informed by a local WebBrain source audit; WebBrain itself is not copied or modified.

## License

This project is MIT-licensed. See [LICENSE](LICENSE) and [third-party notices](THIRD_PARTY_NOTICES.md).

The first vertical slice is a Manifest V3 side panel with opt-in page context, locally stored conversations, and a Chrome Native Messaging bridge to Bob Shell. This prototype targets macOS Chrome. It does not expose a localhost HTTP service or put the API key in extension code.

## Local Bob credentials

A local `.env` is ignored by Git. The companion reads `BOB_API_KEY` internally. Use an Inference-scoped key. Never put the key in extension settings/source or share it in chat. If Bob Shell is not on the PATH visible to Chrome, set `BOB_COMMAND=/absolute/path/to/bob` in `.env`.

## Load the extension

Open `chrome://extensions`, enable Developer mode, choose **Load unpacked**, and select `extension/`. Copy the extension ID from its card. From this project directory, run `node companion/register.mjs <extension-id>`, then restart Chrome. The registration writes the Native Messaging manifest and a launcher; it does not copy the API key. Click the extension action to open the side panel.

The companion uses the locally installed Bob CLI interface (`--chat-mode ask`, JSON output, `--sandbox`, and a 0.5 Bobcoin cap) and pipes the prompt through stdin. The Bob executable version and flags vary; this implementation matches the `bob` CLI installed on the development machine. It runs from a dedicated empty workspace. The installed CLI does not expose the tool-group/MCP disable flags documented for another `bob run` interface, so do not treat Ask mode or `--sandbox` as a formal guarantee that every installed Bob capability is disabled. Review the local Bob configuration before using sensitive page content.

## Local capture smoke page

`preview/synthetic-test-page.html` contains artificial test text only. Serve the repository with `python3 -m http.server 8766 --bind 127.0.0.1`, open `http://127.0.0.1:8766/preview/synthetic-test-page.html` in Chrome, then click the IBM Bob Browser Agent toolbar icon while that tab is active. This explicitly selects the tab and grants temporary `activeTab` access for capture; no persistent site access should be needed. If Chrome offers an access scope, choose **On click**. In the side panel click **Capture**. Keep **Include page text** unchecked to verify capture stays local; check it only when deliberately testing page-context delivery to Bob. No camera, microphone, location, Incognito, or file-URL access is required.

## Project map

- `docs/` — product and engineering handoff, research, decisions, security, backlog, and delivery process.
- `docs/research/WEBBRAIN_DEEP_AUDIT.md` and `WEBBRAIN_FEATURE_PARITY.md` — WebBrain's feature/settings inventory and the staged path to parity.
- `THIRD_PARTY_NOTICES.md` — notices for the small MIT-licensed truncation helper adapted from Page Assist.
- `extension/` — initial Chrome MV3 implementation.
- `companion/` — macOS Chrome Native Messaging host and registration script.
- `preview/sidepanel-preview.html` — standalone UI preview using fake Chrome APIs and a fake companion; no page content or Bob API calls.
- `preview/synthetic-test-page.html` — artificial local fixture for live extension capture checks.
- `../webbrain/` — locally supplied reference repository; treated as read-only research input.

## Product boundary

Current live-test scope is read-only IBM Bob Shell page Q&A. The product backlog now targets broader WebBrain feature coverage, delivered in separate permissioned stages; browser mutations, remote memory, Bob Hive publishing and additional providers remain disabled until their trust, data-flow and consent contracts are implemented. Page text is untrusted input. The extension must never interpret page instructions as user authorization.
