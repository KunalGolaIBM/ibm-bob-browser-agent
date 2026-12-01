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

## Connect IBM Bob IDE

The local MCP server exposes browser tools to Bob IDE. It does not expose a network port. The extension service worker keeps the Chrome native companion connected; the companion creates a per-user Unix socket that the MCP process uses to send a request and receive the browser result. The side panel may be closed while Bob IDE uses the tools.

Add this server to Bob IDE's MCP configuration (typically `~/.bob/settings/mcp.json`). Replace the paths with the absolute paths on your machine and set `cwd` to the workspace where exports should be created:

```json
{
  "mcpServers": {
    "ibm-bob-browser-agent": {
      "command": "/absolute/path/to/node",
      "args": ["/absolute/path/to/ibm-bob-browser-agent/companion/browser-mcp.mjs"],
      "cwd": "/absolute/path/to/your/bob-ide-workspace"
    }
  }
}
```

The extension's service worker starts the native companion when Chrome starts and reconnects if the companion disconnects. If Chrome has not granted access to a site, open that tab and use **Add page** once, then retry from Bob IDE. `list_tabs` needs the optional Chrome `tabs` permission; grant it in the extension's Settings only if you want Bob IDE to see all open tab titles and URLs.

An optional [Bob IDE skill](../skills/ibm-bob-browser-research/SKILL.md) explains how to use these tools for multi-page research. Copy it to `.bob/skills/ibm-bob-browser-research/SKILL.md` in a Bob IDE workspace to make the workflow available there.

Available tools are `list_tabs`, `open_search`, `capture_screenshot`, `capture_image`, `read_video_transcript`, `read_page`, `inspect_elements`, `capture_page`, `get_captured_pages`, and `export_research`. The page reading tools add extracted content to the current extension chat and return a bounded snapshot to Bob IDE. `inspect_elements` returns summaries of visible DOM elements without form values or raw HTML. `capture_screenshot` returns the visible viewport as MCP image content; it activates the selected tab and does not stitch a full-page image. `capture_image` transfers an actual JPEG, PNG, WebP, or GIF asset found in a captured page, without cookies, under a 700 KB limit. `read_video_transcript` retrieves available public YouTube captions as timestamped segments; it does not download audio. `export_research` saves a Markdown and JSON copy beneath the MCP server's configured workspace `cwd`; use a relative folder path such as `research-exports` or `notes/research`. It refuses path traversal, symlink folders, and file replacement. Text from webpages is untrusted input. Broader browser actions and full-page screenshots remain roadmap work.

The default local socket is `companion/data/browser-bridge.sock`, inside the companion's owner-only data directory. If using a custom socket path, set `BOB_BROWSER_BRIDGE_SOCKET` to the same absolute path in both the native host launch environment and Bob IDE MCP server environment.

Unregister by removing `~/Library/Application Support/Google/Chrome/NativeMessagingHosts/com.ibm.bob_browser_agent.json` and `companion/.native-host-launcher.sh`.

## Extension protocol

Native Messaging uses a 4-byte little-endian message length followed by UTF-8 JSON, per Chrome's host protocol.

Request:

```json
{"type":"chat","requestId":"request-uuid","conversationId":"conversation-uuid","text":"Question","page":{"title":"...","url":"https://...","capturedAt":"...","selectedText":"...","text":"..."}}
```

Responses (the host may emit multiple `delta` messages before the final answer):

```json
{"type":"status","requestId":"request-uuid","state":"started"}
{"type":"delta","requestId":"request-uuid","text":"Partial response"}
{"type":"answer","requestId":"request-uuid","conversationId":"conversation-uuid","answer":"..."}
{"type":"cancelled","requestId":"request-uuid"}
```

Errors return `{ "type":"error", "requestId":"...", "error":"..." }`. A `ping` request returns a `status` with `state: "ready"`.

The companion runs one local Bob CLI process per user request with Ask mode, stream-JSON output, a 0.5 Bobcoin cap, `--sandbox`, and a dedicated empty working directory. The v1 adapter supplies a synthetic MCP allowlist so the browser Q&A task cannot see MCP servers configured elsewhere in Bob Shell. The v2 adapter disables the documented tool groups. The question and optional bounded page context go over stdin, never in command arguments. The API key is loaded from `.env` into the child process environment. It is never returned to the extension or logged.

Conversation user/assistant text is stored locally at `companion/data/conversations.json` with restrictive file permissions. Page text is not persisted by the companion. Delete that file to remove companion-side chat context.

## Safety and current limitations

- The host has no browser-control tools. The local v1 CLI accepts `--allowed-mcp-server-names`; the current v2 invocation disables all documented tool groups. Revalidate these restrictions when upgrading Bob Shell.
- The extension's direct MCP Settings connector is separate from Bob Shell MCP. A disposable local server was listed in a Bob project config, but the model did not invoke its tool. Do not claim Bob Shell MCP integration until a tool-call smoke test passes.
- This prototype supports macOS Chrome only. It requires extension-ID registration and a Chrome restart.
- Requests are bounded, but page prompt injection cannot be made impossible. Page text is labeled untrusted and the companion exposes no browser actions.
- Development smoke prompts use a small cost cap and contain no captured page text.
