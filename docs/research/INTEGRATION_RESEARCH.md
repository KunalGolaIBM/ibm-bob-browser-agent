# Runtime, market and integration research

**Research date:** 2026-11-28. External product capabilities can change; re-check before implementation/release.

## Product landscape and fit

The category already contains browser copilots and autonomous browser agents. See [market and repository landscape](MARKET_LANDSCAPE.md) for verified comparison candidates: WebBrain, Page Assist, Cebian, and the official ChatGPT browser extension. The target differentiation should be IBM Bob workflow compatibility, explicit local-first context control, and an opt-in Bob Hive path, not feature parity with general browser agents.

OpenAI’s official help confirms a ChatGPT browser extension exists. This targeted search did not establish an OpenAI-owned public source repository; treat source availability as unverified rather than proven private.

## Bob Shell findings (official docs)

IBM’s Bob Shell documentation describes an AI command-line agent, interactive and non-interactive modes, and MCP integration. `bob run` supports `--format json` and `--format stream-json`, mode/cost/turn limits, workspace selection, and MCP/tool controls. In non-interactive mode Bob tools are pre-approved; the command also requires `BOB_API_KEY` (interactive SSO/IBMid credentials are not reused). That is a meaningful safety and credential constraint for any bridge.

IBM also documents `bob acp` as a persistent stdio JSON-RPC server. ACP gives the client ownership of the UI and tool permission prompts while Bob owns model access, tools, MCP, and execution. An ACP client must handle authentication, workspace trust, tool approvals, and session lifecycle. The extension cannot speak the local process stdio directly, so the leading design is Chrome Native Messaging -> native Node host -> Bob ACP. This avoids a listening HTTP bridge, but adds per-machine native-host installation and extension-ID registration. T02 must verify the exact ACP client protocol and map approvals safely.

IBM documents Bob Shell MCP client config for stdio and Streamable HTTP. This is how Bob consumes tools; it is separate from this extension's direct MCP settings connector and is not itself evidence that a browser extension can call a public Bob chat REST API. A disposable v1.0.4 test added a project MCP server, but the model made zero calls to its tool; invocation remains unverified. We have not found a documented general-purpose hosted Bob inference API in this pass.

## Integration recommendation

1. Run a time-boxed spike to compare Bob ACP via Chrome Native Messaging against constrained `bob run` behind a local companion.
2. Prefer ACP if a native host can safely relay sessions and tool approvals. Keep browser APIs in the extension and Bob credentials in the host environment. The current prototype's localhost HTTP contract is provisional, not the production recommendation.
3. If using `bob run`, isolate a dedicated workspace, disable execute/MCP tool groups unless a reviewed capability is required, cap cost/turns, and never use the page body as a shell command or trusted workspace instruction. Noninteractive preapproval makes unrestricted mode unacceptable for untrusted web context.
4. Establish that Bob can operate in a safe read-only mode and receive bounded page context as user-provided data. The extension’s v1 bridge schema is project-owned and provisional.
5. Validate local companion connection behavior on supported Chrome versions. Chrome 142 introduced Local Network Access restrictions for web-origin requests to loopback/private services, with later granular loopback permissions; whether and how these checks apply to extension-origin requests must be verified in a real browser. Handle blocked requests clearly and request only the least access needed.

## Bob Hive

The user intends Bob Hive MCP as a future knowledge store, with selective context publishing. No Bob Hive endpoint, auth model, retention policy, MCP tool names, or product documentation was supplied or verified here. Treat Hive as an optional future MCP integration behind explicit user selection and a review-before-publish UX. Do not silently push whole chats or page content.

## Sources

- [IBM Bob Shell overview](https://bob.ibm.com/docs/shell)
- [IBM Bob Shell non-interactive sessions](https://bob.ibm.com/docs/shell/getting-started/start-bobshell-non-interactive)
- [IBM Bob Shell MCP configuration](https://bob.ibm.com/docs/shell/configuration/mcp/mcp-bobshell)
- [IBM Bob Shell ACP feature](https://bob.ibm.com/docs/shell/features/acp)
- [WebBrain public repository](https://github.com/webbrain-one/webbrain)
- [WebBrain architecture guide](https://github.com/webbrain-one/webbrain/blob/main/docs/architecture.md)
- [Chrome Side Panel API](https://developer.chrome.com/docs/extensions/reference/api/sidePanel)
- [Chrome extension API reference](https://developer.chrome.com/docs/extensions/reference/api)
- [Chrome extension host permissions](https://developer.chrome.com/docs/extensions/develop/concepts/declare-permissions)
- [Chrome Local Network Access guidance](https://developer.chrome.com/docs/modern-web-guidance/guides/security/local-network-access)

## Unverified questions

Can a registered Chrome Native Messaging host launch and maintain `bob acp` sessions reliably? How should the adapter map ACP tool-permission prompts to the side panel, and what workspace trust mode is viable for page Q&A? Which Bob API-key scope is available to the user? Does Bob Hive provide a supported MCP transport and selective write tools? Resolve these in the integration spike before promising connected functionality.
