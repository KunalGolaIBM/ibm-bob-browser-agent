# Bob Hive and generic MCP integration

**Reviewed:** 2026-11-28. This note records the extension's protocol slice and the boundary between known facts and work that requires Bob Hive server access.

## Current capability

The Settings page can connect to a user-configured **Streamable HTTP** MCP endpoint through the local Native Messaging companion. It performs MCP initialization, lists up to 30 tools, displays their descriptions and input schemas, and allows the user to prepare one call. Before sending the call, the UI shows the full JSON arguments in a confirmation dialog. Page context is never added to MCP arguments automatically.

Custom HTTP headers and the Bob Hive member/key fields are held in the Settings page and the companion process memory only. The extension stores the non-secret server name and URL for convenience; it does not store credentials. The client rejects redirects and URLs with embedded user credentials, bounds responses and tool payloads, and suppresses request exceptions that could include secret material.

The initial connector supports Streamable HTTP only. It does not launch arbitrary stdio processes, implement OAuth, manage a persistent access token, or keep the connection after the Settings page closes. Environment variables in an MCP config are relevant to stdio servers; for the supplied HTTP transport, credentials must be sent in HTTP headers.

## Bob Hive connection attempt

The supplied server address did not resolve in the current environment (`getaddrinfo` returned `ENOTFOUND`). The MCP `initialize` request therefore did not reach the server. No server version, authentication behavior, tool catalog, project API, or registration flow could be discovered.

Both Bob Hive credential fields were blank, so no credentials were used. The UI allows both fields to remain empty for a server that permits unauthenticated discovery. It does not guess a registration route or assume the server exposes one. MCP defines tool/resource/prompt protocol operations, but not a universal user registration or project-membership workflow; those depend on the actual server's tools and authorization contract.

## Shared research and project requirements

Before implementing project selection and publishing, connect from a network that can reach the Bob Hive endpoint and inspect its tool schemas. Then map the real server operations to an explicit workflow:

1. List projects the authenticated member may access.
2. Select an existing project or invoke the server's documented project-creation tool.
3. Preview the research pack (title, source URLs, selected page text, images/transcripts if available, and authorship metadata).
4. Show the exact destination project and payload before publishing.
5. Record the server response locally and provide a way to inspect or remove the published item if the server supports deletion.

If the server has registration tools, show them only when they are actually advertised, explain what the tool sends, and require explicit user confirmation. Do not send credentials to a guessed registration tool or collect extra personal data.

## Test coverage

`tests/mcp-client.test.mjs` uses a synthetic Streamable HTTP server fixture to cover URL/header validation, initialization, session headers, tool discovery, explicit approval before calls, protocol fallback, and credential-safe network errors. It does not establish Bob Hive compatibility; that requires a live connection and valid member/key pair.

## Bob Shell relationship

This extension's companion makes direct MCP requests rather than writing into Bob Shell's global `~/.bob/settings/mcp.json` or a project's `.bob/mcp.json`. That keeps extension-managed access separate from the user's Bob Shell configuration. A disposable project MCP config was recognized by local Bob Shell; it initialized and listed a localhost fixture tool and emitted a `use_mcp_tool` request, but the fixture received no `tools/call`, even with its tool explicitly allowed. The Bob Shell invocation path remains unverified. The page-Q&A invocation excludes configured MCP servers, and we do not pass the Settings connector credentials into Bob. The extension's direct MCP calls require confirmation every time.

The Bob Shell CLI remains a separate chat provider. Its current v2 `bob run` documentation includes tool groups and explicit disable flags; the companion v2 command builder disables all documented tool groups for page Q&A. The installed local v1.0.4 has no equivalent verified tool-group boundary.

## References

- [IBM Bob: Using MCP in Bob](https://bob.ibm.com/docs/ide/configuration/mcp/mcp-in-bob)
- [IBM Bob: MCP server transports](https://bob.ibm.com/docs/ide/configuration/mcp/server-transports)
- [IBM Bob: Bob Shell tool groups](https://bob.ibm.com/docs/shell/core-concepts/tools)
- [IBM Bob: Bob Shell slash commands](https://bob.ibm.com/docs/shell/features/slash-commands)
- [IBM Bob: Bob Shell non-interactive sessions](https://bob.ibm.com/docs/shell/getting-started/start-bobshell-non-interactive)
