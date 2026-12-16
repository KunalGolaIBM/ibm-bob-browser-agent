# IBM Bob Shell capability catalog

**Reviewed:** 2026-12-16. The locally installed CLI is Bob Shell 2.1.0. See the [2.1 adoption review](BOB_SHELL_2_1_ADOPTION_REVIEW.md) for verified commands, new product-relevant capabilities, and the pending license-gated smoke test.

## Runtime facts verified locally

- `bob --version` reports **2.1.0**. Its help exposes `run`, `mcp`, `extension`, and `acp`; `bob run` supports Ask mode, JSON/stream-JSON, cost/turn limits, and tool-group controls. The first non-interactive call is currently blocked by IBM's license gate; no license acceptance was performed.
- The companion's page-Q&A path is separate from Bob Shell's MCP registry. Settings' **Test connection and list tools** uses this product's direct MCP client; that does not register the MCP server with Bob Shell or make those tools available to the model.
- Disposable project-scoped HTTP MCP tests against a localhost fixture exercised `bob mcp add`, tool discovery, and one-shot invocation with a 0.1 Bobcoin ceiling. Bob initialized and listed the fixture's sole harmless `ping` tool and generated a `use_mcp_tool` request, but the server received **zero `tools/call` requests**, including when the generic wrapper or namespaced tool name was placed in `--allowed-tools`. This does not establish working Bob-to-MCP invocation; do not enable broader auto-approval to work around it. The Bob Hive endpoint could not resolve from this environment, so Bob Hive has not been tested through Bob Shell.
- The extension's current Ask call does not forward MCP credentials or the Settings connector session to Bob. A future bridge must have a specific server/tool allowlist and per-call approval; passing a mutating Bob Hive server into a non-interactive Bob task would be unsafe because IBM documents non-interactive tool calls as pre-approved.

## Tool categories

IBM documents these tool groups for the current v2 runtime:

| Group | Capability | Browser Agent stance |
|---|---|---|
| `read` | Read files, search and list files | Not needed for page Q&A's empty workspace |
| `edit` | Create and change files | Disabled for page Q&A |
| `execute` | Run shell commands | Disabled for page Q&A |
| `browser` | Experimental web fetch | Disabled for page Q&A; page content comes only from the user's capture flow |
| `mcp` | Tools exposed by configured MCP servers | Disabled in the default page-Q&A invocation |
| `skill` | Load/run reusable skills | Disabled by the current read-only adapter |
| `todo` | Manage task lists | Disabled by the current read-only adapter |
| `subagent` | Delegate work into another context | Disabled by the current read-only adapter |
| `mode` | Switch Bob's mode | Disabled by the current read-only adapter |
| Question tool | Ask the user for missing input | Useful in interactive agent clients; not wired into the current one-shot browser UI |

The official tool guide names built-in read tools `read_file`, `grep`, `glob`, and `list_files`; write tools `write_file`, `apply_diff`, `insert_content`, and `search_and_replace`; command tool `execute_command`; and MCP tools with names like `mcp__<server>__<tool>`. Each group has different approval and workspace implications.

## Built-in slash commands

Current docs list `/help`, `/clear` (`/new`, `/task`), `/compact` (`/condense`, `/compress`, `/summarize`), `/copy`, `/export`, `/editor`, `/hooks`, `/mode`, `/permissions` (`/trust`), `/resume` (`/history`), `/settings`, `/mcp`, `/manage-secrets`, `/processes`, `/skills`, `/init`, `/status` (`/info`), `/team`, `/vim`, `/terminal-setup`, `/logs`, `/docs`, `/bug`, and `/exit` (`/quit`, `/close`). Custom Markdown commands in `.bob/commands/` or `~/.bob/commands/` and prompts exposed by MCP servers also appear in the interactive slash menu.

These are **interactive CLI features**, not functions automatically exposed by the Chrome extension. Extension parity candidates include conversation export/compaction, reusable prompt templates, task status, and manage-MCP/settings screens; terminal/editor operations such as `/editor`, `/terminal-setup`, and `/logs` do not translate directly to a browser UI.

## MCP behavior and security boundary

- Bob Shell current docs support **stdio** and **Streamable HTTP**. SSE was removed from the current documented transport set.
- Current documentation describes global configuration at `~/.bob/settings/mcp.json` and project configuration at `.bob/mcp.json`. The installed 1.0.4 `bob mcp add --scope project` wrote `.bob/settings.json`; treat this as a real version/config-format difference. Bob Shell can list tools, invoke tools, and read MCP resources. MCP servers may also expose prompts that appear as slash commands.
- Current Bob Shell docs describe `bob mcp add`, `add-json`, `remove`, and `list`, plus `--include-tools` / `--exclude-tools`. Configuration can carry headers and environment variables. Bob's encrypted secret manager supports `${KEY}` substitution in server configuration.
- The current non-interactive `bob run` interface supports `--disable-mcp`, `--disable-subagents`, `--disable-tool-groups`, cost/turn bounds, and JSON or NDJSON streaming. **IBM states all non-interactive tool calls are pre-approved.** Never enable remote write tools for the browser chat without a separate, reliable confirmation boundary before each call.
- Project MCP configuration is ignored in an untrusted workspace. Trust state therefore affects whether a test can see a configured server.
- ACP is the stronger future integration seam if the extension needs Bob-owned tool execution with the client's permission UX. It is a persistent JSON-RPC process and adds session, trust, cancellation, streaming, and tool-approval protocol work.

## Product work implied by this catalog

1. Keep plain page Q&A tool-restricted and preserve an explicit statement that direct extension MCP and Bob Shell MCP are separate.
2. Build a deliberate Bob Shell MCP bridge only after a local Bob Shell server invocation test passes and the approval contract is implemented. Allowlist exact tools; do not enable every tool on a server.
3. Keep Bob Hive project listing, creation, registration, and publication blocked until the live tool schema and membership contract can be discovered.
4. Consider ACP for streaming, cancel, session recovery, interactive permissions, and native MCP support; avoid duplicating Bob's tool harness where a supported protocol can provide it.

## IBM references

- [Bob Shell version support and overview](https://bob.ibm.com/docs/shell)
- [Bob Shell tools and tool groups](https://bob.ibm.com/docs/shell/core-concepts/tools)
- [Non-interactive sessions, JSON/stream-JSON events and limits](https://bob.ibm.com/docs/shell/getting-started/start-bobshell-non-interactive)
- [MCP configuration in Bob Shell](https://bob.ibm.com/docs/shell/configuration/mcp/mcp-bobshell)
- [MCP transports](https://bob.ibm.com/docs/shell/configuration/mcp/server-transports)
- [Slash commands](https://bob.ibm.com/docs/shell/features/slash-commands)
- [ACP integration](https://bob.ibm.com/docs/shell/features/acp)
- [Trusted folders](https://bob.ibm.com/docs/shell/security/trusted-folders)
