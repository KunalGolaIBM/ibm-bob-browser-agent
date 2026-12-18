# Bob Shell 2.1.0 adoption review

**Reviewed:** 2026-12-18  
**Installed:** Bob Shell 2.1.0 (`@ibm/bob`, npm)  
**Host:** macOS arm64, Node.js 25

## Upgrade and verification

- Replaced the old global `bobshell` npm package with IBM's documented `@ibm/bob` package from the public npm registry.
- `bob --version` reports 2.1.0. The CLI exposes `run`, `mcp`, `extension`, and `acp`; the `run` command has Ask mode, stream JSON, cost/turn caps, tool-group controls, `--command-security`, workspace/config-directory selection, and MCP/subagent switches.
- The user authorized acceptance of IBM's license on 2026-12-18, and it was accepted with `--accept-license`.
- Harmless `bob run` smoke attempts did not reach inference: `BOB_API_KEY` returned "Invalid or expired API key"; the alternate `BOBSHELL_API_KEY` value, passed as `BOB_API_KEY` with the configured team ID, returned a generic runtime error. The values were not printed. Replace or validate the local credential in the ignored `.env` before claiming a live Bob response works.
- The extension's v2 argument builder matches the installed `bob run` flags, disables all tool groups for chat, and now passes optional `BOB_TEAM_ID` for General-scope API keys. This mode therefore cannot call browser MCP tools or read a referenced image; that remains intentional for the current text-only chat path.

## New capabilities relevant to this product

| Bob Shell capability | Product opportunity | Boundary / status |
|---|---|---|
| Native ACP server (`bob acp`) | Could replace one-shot CLI calls with a persistent Bob session, streaming, cancellation, session restore, and an explicit tool-approval protocol | Strong future adapter candidate; not implemented or tested by this extension |
| Project-scoped MCP configuration and Streamable HTTP / stdio | Bob Shell can be configured to call the local browser companion | A dedicated server allowlist is needed. Non-interactive `bob run` pre-approves tool calls, so only strictly read-only tools may be exposed there without a separate approval broker |
| Tool groups and `--command-security` | Bound the headless agent's abilities and check shell commands | Current chat disables all groups; don't enable `execute` for web-page Q&A |
| Browser `web_fetch` (experimental) | Bob can fetch known public URLs without using the extension | Requires explicit Bob setting; does not replace Chrome's logged-in page capture or tab tools |
| Skills, hooks, background processes, message queue, task resume, and `/export` | Reusable research workflows and more resilient long tasks | CLI/IDE affordances; not automatically exposed in the Chrome UI |
| `office_read` / `office_edit` for Office documents | Potential local document context and export | `office_edit` is write-capable; keep out of read-only browser tasks |
| Automatic resizing of large images added to tasks | Suggests Bob's agent pipeline can process image attachments | IBM does not specify a `bob run` image attachment syntax in the non-interactive guide; direct image forwarding remains unverified |

## What the “Bob IDE MCP bridge” is

The bridge is the project's separate Bob IDE integration. Bob IDE launches `companion/browser-mcp.mjs` as a local stdio MCP server. That server forwards approved tool requests through a private Unix socket to the Native Messaging companion, then to the Chrome extension service worker and selected tabs. Results travel back over the same path. It is a local tool bridge, not a remote Bob Shell API and not currently part of the extension's Bob Shell chat request.

The bridge already returns `capture_screenshot` and `capture_image` as MCP image content to the MCP client, and exposes read tools such as `list_tabs`, `read_page`, `capture_page`, and `inspect_elements`. Public YouTube caption retrieval is available through `read_video_transcript`. Synthetic MCP protocol tests verify image blocks and tool routing; a Bob Shell end-to-end image/tool invocation has not passed. The currently configured Chrome install has the native-messaging registration, but the local socket is only created while the extension's real side panel is open; the in-app `sidepanel-preview.html` is a simulation and does not connect to it.

## Recommended integration path

1. Keep the current Bob Shell Q&A path text-only and with all tool groups disabled until a valid Bob API key passes a harmless smoke test.
2. Add a separate, opt-in **Bob Shell browser tools** mode using the existing MCP bridge. Give the headless session only a dedicated read-only MCP server with tab list, text capture, DOM inspection, screenshots, image fetch, and caption retrieval. Do not include navigation or page mutation in this mode.
3. Verify that Bob Shell v2 correctly consumes MCP `ImageContent` and that the image bytes survive MCP serialization, Bob's context handling, provider vision support, output parsing, cancellation, and the configured budget. Image resizing in the changelog alone is not evidence of CLI or MCP image support.
4. Add DOM mutations (change styles/text, remove elements, click/type) only in a separate action mode. The extension must show the exact target and proposed change and wait for a user confirmation before applying it; a prompt telling Bob to ask is not a reliable approval gate.
5. Keep screenshot and page-image sharing explicit. Any external OpenAI/OpenRouter provider should be separately selected and disclose that captured page/image data is sent to that provider.

## References

- [IBM Bob Shell overview and version support](https://bob.ibm.com/docs/shell)
- [Bob Shell changelog](https://bob.ibm.com/docs/shell/changelog)
- [Bob Shell non-interactive sessions](https://bob.ibm.com/docs/shell/getting-started/start-bobshell-non-interactive)
- [Bob Shell MCP configuration](https://bob.ibm.com/docs/shell/configuration/mcp/mcp-bobshell)
- [Bob Shell tool groups](https://bob.ibm.com/docs/shell/core-concepts/tools)
- [Bob Shell ACP](https://bob.ibm.com/docs/shell/features/acp)
