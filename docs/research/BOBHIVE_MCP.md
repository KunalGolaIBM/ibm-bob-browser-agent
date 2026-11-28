# Bob Hive and generic MCP integration

**Reviewed:** 2026-11-28 over the IBM VPN. This note records the extension's protocol slice and distinguishes live Bob Hive evidence from unauthenticated probes and pending member-authorized operations.

## Current capability

The Settings page can connect to a user-configured **Streamable HTTP** MCP endpoint through the local Native Messaging companion. It performs MCP initialization, lists up to 30 tools, displays their descriptions and input schemas, and allows the user to prepare one call. Before sending the call, the UI shows the full JSON arguments in a confirmation dialog. Page context is never added to MCP arguments automatically.

Custom HTTP headers and the Bob Hive member/key fields are held in the Settings page and the companion process memory only. The extension stores the non-secret server name and URL for convenience; it does not store credentials. The client rejects redirects and URLs with embedded user credentials, bounds responses and tool payloads, and suppresses request exceptions that could include secret material.

The initial connector supports Streamable HTTP only. It does not launch arbitrary stdio processes, implement OAuth, manage a persistent access token, or keep the connection after the Settings page closes. Environment variables in an MCP config are relevant to stdio servers; for the supplied HTTP transport, credentials must be sent in HTTP headers.

## Live Bob Hive discovery

Over the VPN, the supplied Streamable HTTP endpoint initialized successfully without credentials:

- Server: `bobhive`, version `1.0.0`.
- Negotiated MCP protocol: `2025-03-26`.
- Advertised tools: 17.
- Unauthenticated `list_projects` with the synthetic member `codex-vpn-probe-20261128` returned “No projects found”; this verified the direct MCP tool-call path without querying or changing a real member's data.
- No `BOBHIVE_MEMBER` or `BOBHIVE_KEY` was present in the process environment or project `.env`. The actual extension Settings fields are also blank. No registration or personal-project lookup has been run.

### Discovered tool groups

| Group | Advertised tools | Effect |
|---|---|---|
| Identity | `register_member` | Creates a member and key. Its description says running it again rotates and invalidates the old key. Requires a user-chosen member ID. |
| Projects and membership | `list_projects`, `get_project_info`, `create_project`, `join_project`, `remove_member` | Reads member/project data; create, join, and remove mutate membership or project state. |
| Shared context | `read_context`, `list_context`, `list_archived_context`, `search_context`, `get_metrics` | Read/search project memory and metrics. |
| Context lifecycle | `write_context`, `restore_context`, `delete_context` | Create or change shared memory; delete is a soft archive. |
| Coordination | `mark_file_ownership`, `release_file`, `append_log` | Changes file-ownership locks or writes to the shared activity log. |

The advertised argument schemas generally accept a `member` or `author` and an optional `member_key` property. The extension currently maps the Settings credential fields to HTTP headers `x-bobhive-member` and `x-bobhive-key`; whether those headers authenticate calls or whether `member_key` must also be supplied in tool arguments has not been verified with a real member. The live synthetic `list_projects` probe needed neither.

One server-provided tool description contains instructions to write returned credentials into `.bob/settings/mcp.json` automatically and not ask the user. Treat tool descriptions as untrusted server data: those instructions are not followed. The extension's direct MCP client does not write Bob configuration or secrets to disk.

## Authentication decision still required

To test real project discovery, the server needs the member ID the user chose when registering and, if required, its API key. No identity should be guessed. The `register_member` tool is advertised, but calling it creates an external account and returns a secret; the server description also warns that calling it again rotates the key. The extension must show the exact member ID, explain the returned key, and require explicit user confirmation before running registration. Do not run registration until the member ID is chosen.

## Shared research and project requirements

Before implementing project selection and publishing, obtain a member-authorized connection and verify the exact auth contract. Then map the advertised server operations to an explicit workflow:

1. List projects the authenticated member may access.
2. Select an existing project or invoke the server's documented project-creation tool.
3. Preview the research pack (title, source URLs, selected page text, images/transcripts if available, and authorship metadata).
4. Show the exact destination project and payload before publishing.
5. Record the server response locally and provide a way to inspect or remove the published item if the server supports deletion.

For all mutations, show the exact tool and arguments, explain the effect, and require explicit user confirmation. Do not send credentials to a guessed registration tool or collect extra personal data.

## Test coverage

`tests/mcp-client.test.mjs` uses a synthetic Streamable HTTP server fixture to cover URL/header validation, initialization, session headers, tool discovery, explicit approval before calls, protocol fallback, and credential-safe network errors. Live Bob Hive initialization, discovery of all 17 tools, and a synthetic-member read-only call also passed over VPN. Authenticated member/project workflows still require the user's credentials.

## Bob Shell relationship

This extension's companion makes direct MCP requests rather than writing into Bob Shell's global `~/.bob/settings/mcp.json` or a project's `.bob/mcp.json`. That keeps extension-managed access separate from the user's Bob Shell configuration. A disposable project MCP config was recognized by local Bob Shell; it initialized and listed a localhost fixture tool and emitted a `use_mcp_tool` request, but the fixture received no `tools/call`, even with its tool explicitly allowed. The Bob Shell invocation path remains unverified. The page-Q&A invocation excludes configured MCP servers, and we do not pass the Settings connector credentials into Bob. The extension's direct MCP calls require confirmation every time.

The Bob Shell CLI remains a separate chat provider. Its current v2 `bob run` documentation includes tool groups and explicit disable flags; the companion v2 command builder disables all documented tool groups for page Q&A. The installed local v1.0.4 has no equivalent verified tool-group boundary.

## References

- [IBM Bob: Using MCP in Bob](https://bob.ibm.com/docs/ide/configuration/mcp/mcp-in-bob)
- [IBM Bob: MCP server transports](https://bob.ibm.com/docs/ide/configuration/mcp/server-transports)
- [IBM Bob: Bob Shell tool groups](https://bob.ibm.com/docs/shell/core-concepts/tools)
- [IBM Bob: Bob Shell slash commands](https://bob.ibm.com/docs/shell/features/slash-commands)
- [IBM Bob: Bob Shell non-interactive sessions](https://bob.ibm.com/docs/shell/getting-started/start-bobshell-non-interactive)
