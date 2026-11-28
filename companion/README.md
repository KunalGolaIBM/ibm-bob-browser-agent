# Bob Shell native companion

This macOS prototype implements Chrome Native Messaging (`com.ibm.bob_browser_agent`) and invokes Bob Shell locally. It does not expose an HTTP port. It uses only Node built-ins and accepts one active Bob request at a time.

## Requirements

- macOS and Chrome.
- Node.js 24+.
- IBM Bob Shell on PATH, or an absolute executable path in `BOB_COMMAND` within the ignored project `.env`.
- An Inference-scoped Bob Shell API key in the ignored project `.env` as `BOB_API_KEY`. Do not paste it into chat or put it in extension settings/source.

## Register the host

1. Load `ibm-bob-browser-agent/extension/` as an unpacked extension in Chrome.
2. Copy its ID from `chrome://extensions`.
3. From the parent project directory, run `node companion/register.mjs <extension-id>`.
4. Restart Chrome. The registration script writes a native host manifest under Chrome's macOS NativeMessagingHosts directory and a local launcher. It never copies the API key into those files.

The registration script resolves `bob` in the terminal's PATH and places that absolute executable path in the local launcher, so Chrome does not depend on inheriting your shell's Node/NVM PATH. If `bob` is not available in that terminal, rerun registration from a shell where Bob Shell is installed and on PATH, or set `BOB_COMMAND` in that shell before running the script. The launcher contains only executable paths; it does not contain the API key.

Unregister by removing `~/Library/Application Support/Google/Chrome/NativeMessagingHosts/com.ibm.bob_browser_agent.json` and `companion/.native-host-launcher.sh`.

## Extension protocol

Native Messaging uses a 4-byte little-endian message length followed by UTF-8 JSON, per Chrome's host protocol.

Request:

```json
{"type":"chat","requestId":"request-uuid","conversationId":"conversation-uuid","text":"Question","page":{"title":"...","url":"https://...","capturedAt":"...","selectedText":"...","text":"..."}}
```

Responses:

```json
{"type":"status","requestId":"request-uuid","state":"started"}
{"type":"answer","requestId":"request-uuid","conversationId":"conversation-uuid","answer":"..."}
```

Errors return `{ "type":"error", "requestId":"...", "error":"..." }`. A `ping` request returns a `status` with `state: "ready"`.

The companion runs one local Bob CLI process per user request with `--chat-mode ask`, JSON output, a 0.5 Bobcoin cap, `--sandbox`, and a dedicated empty working directory. It supplies the question and optional bounded page context on stdin, never in command arguments. The API key is loaded from `.env` into the child process environment. It is never returned to the extension or logged. The installed CLI does not expose the `bob run`, `--max-turns`, `--disable-tool-groups`, or `--disable-mcp` options documented for another interface; do not assume Ask mode and `--sandbox` disable all tools. Review the installed Bob configuration before sharing sensitive page content.

Conversation user/assistant text is stored locally at `companion/data/conversations.json` with restrictive file permissions. Page text is not persisted by the companion. Delete that file to remove companion-side chat context.

## Safety and current limitations

- The host has no browser-control tools. Bob's `Ask` mode, `--sandbox`, and empty workspace are defense-in-depth measures, not a formal guarantee that all tools are disabled. Review Bob's installed tool configuration before using this for sensitive page content.
- IBM's current `bob run` documentation describes an interface with tool-group and MCP disable flags, but the local `bob` 1.0.4 CLI exposes a different command surface. This companion targets the locally installed interface and must be revalidated when the CLI changes.
- This prototype supports macOS Chrome only. It requires extension-ID registration and a Chrome restart.
- Requests are bounded, but page prompt injection cannot be made impossible. Page text is labeled untrusted and the companion exposes no browser actions.
- No prompt was sent and no paid inference call was made while implementing this host.
