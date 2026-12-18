# Bob Shell 2.1.0 adoption review

**Reviewed:** 2026-12-18  
**Installed:** Bob Shell 2.1.0 (`@ibm/bob`, npm)  
**Host:** macOS arm64, Node.js 25

## Upgrade and verification

- Replaced the old global `bobshell` npm package with IBM's documented `@ibm/bob` package from the public npm registry.
- `bob --version` reports 2.1.0. The CLI exposes `run`, `mcp`, `extension`, and `acp`; the `run` command has Ask mode, stream JSON, cost/turn caps, tool-group controls, `--command-security`, workspace/config-directory selection, and MCP/subagent switches.
- The user authorized acceptance of IBM's license on 2026-12-18, and it was accepted with `--accept-license`.
- The replacement API key passed a harmless `bob run` smoke test and a second smoke test through the local native companion. The tests used a one-turn Ask prompt with a 0.1 Bobcoin cap and no page data.
- Bob Shell correctly described a synthetic PNG referenced with `@path` when the `read` group was enabled. A second test confirmed the current default invocation cannot access that file when `read` is disabled.
- Bob Shell 2.1.0 called a temporary local stdio MCP tool and correctly described a 64×64 synthetic PNG returned as MCP `ImageContent`. The extension now has an opt-in Bob Shell browser-tools mode: a dedicated Bob Shell home prevents loading unrelated global MCP servers, and a generated project MCP configuration exposes only the extension's restricted browser read tools. The default Q&A path continues to disable MCP and file tools.

## New capabilities relevant to this product

| Bob Shell capability | Product opportunity | Boundary / status |
|---|---|---|
| Native ACP server (`bob acp`) | Could replace one-shot CLI calls with a persistent Bob session, streaming, cancellation, session restore, and an explicit tool-approval protocol | Strong future adapter candidate; not implemented or tested by this extension |
| Project-scoped MCP configuration and Streamable HTTP / stdio | Bob Shell can call the local browser companion for screenshots, image assets, captions, page reads and DOM summaries | Implemented as an off-by-default browser-tools option with an isolated HOME and restricted MCP profile. Non-interactive `bob run` pre-approves tool calls, so no navigation, export, click, typing or DOM mutation tools are exposed |
| Tool groups and `--command-security` | Bound the headless agent's abilities and check shell commands | Current chat disables all groups; don't enable `execute` for web-page Q&A |
| Browser `web_fetch` (experimental) | Bob can fetch known public URLs without using the extension | Requires explicit Bob setting; does not replace Chrome's logged-in page capture or tab tools |
| Skills, hooks, background processes, message queue, task resume, and `/export` | Reusable research workflows and more resilient long tasks | CLI/IDE affordances; not automatically exposed in the Chrome UI |
| `office_read` / `office_edit` for Office documents | Potential local document context and export | `office_edit` is write-capable; keep out of read-only browser tasks |
| Automatic resizing of large images added to tasks | Suggests Bob's agent pipeline can process image attachments | IBM does not specify a `bob run` image attachment syntax in the non-interactive guide; direct image forwarding remains unverified |

## What the “Bob IDE MCP bridge” is

The bridge is the project's separate Bob IDE integration. Bob IDE launches `companion/browser-mcp.mjs` as a local stdio MCP server. That server forwards approved tool requests through a private Unix socket to the Native Messaging companion, then to the Chrome extension service worker and selected tabs. Results travel back over the same path. It is a local tool bridge, not a remote Bob Shell API and not currently part of the extension's Bob Shell chat request.

The bridge returns `capture_screenshot` and `capture_image` as MCP image content and exposes `read_page`, `inspect_elements`, and `read_video_transcript`. The Bob Shell browser-tools profile exposes only screenshot, image, transcript, page-read, DOM-inspection, and captured-page retrieval tools. A synthetic stdio-MCP image spike passed through Bob Shell 2.1.0. A real Chrome-tab image round trip still needs a manual browser smoke test; the in-app `sidepanel-preview.html` is a simulation and does not connect to the native host.

## Recommended integration path

1. Complete a manual Chrome-tab smoke test of the opt-in Bob Shell browser-tools mode.
2. Keep DOM mutations (change styles/text, remove elements, click/type) out of this mode. Add them only through a separate action workflow that displays the exact target and proposed change and waits for explicit user confirmation; a prompt telling Bob to ask is not a reliable approval gate.
3. Keep screenshot and page-image sharing explicit. Any external OpenAI/OpenRouter provider should be separately selected and disclose that captured page/image data is sent to that provider.

## References

- [IBM Bob Shell overview and version support](https://bob.ibm.com/docs/shell)
- [Bob Shell changelog](https://bob.ibm.com/docs/shell/changelog)
- [Bob Shell non-interactive sessions](https://bob.ibm.com/docs/shell/getting-started/start-bobshell-non-interactive)
- [Bob Shell MCP configuration](https://bob.ibm.com/docs/shell/configuration/mcp/mcp-bobshell)
- [Bob Shell tool groups](https://bob.ibm.com/docs/shell/core-concepts/tools)
- [Bob Shell ACP](https://bob.ibm.com/docs/shell/features/acp)
