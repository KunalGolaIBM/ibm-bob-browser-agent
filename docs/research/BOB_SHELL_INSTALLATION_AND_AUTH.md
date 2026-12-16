# Bob Shell installation and authentication notes

**Reviewed:** 2026-12-16. Bob Shell was upgraded to 2.1.0 from IBM's documented `@ibm/bob` npm package. The live v2 inference smoke test is pending explicit acceptance of IBM's license agreement; see [the 2.1 adoption review](BOB_SHELL_2_1_ADOPTION_REVIEW.md).

## Relevant prerequisites

IBM's page currently lists macOS, Linux, Windows, z/OS UNIX System Services, and Linux on IBM Z; Node.js 24+; 4 GB minimum RAM (8 GB recommended); 500 MB free disk; and internet access. Bob Shell's non-interactive API key flow suits a native companion better than placing credentials in a browser extension.

## Authentication behavior

- Interactive Bob Shell uses browser SSO/IBMid.
- Non-interactive `bob run` requires `BOB_API_KEY`; IBM says interactive SSO tokens are not reused for `bob run`.
- IBM's install page recommends an API key with **Inference** scope for this path.
- A **General** key additionally requires a team ID (`--team-id` for CLI usage). Do not put keys in extension storage, web pages, source control, or command-line arguments.
- IBM says to store keys securely and not share them. Keys can be revoked in Bob account settings.
- `bob acp` can authenticate with `BOB_API_KEY` in the launching process environment. ACP also supports the stored SSO token path.

## Local secret setup

`.env.example` is a template only. The user has added a key to the ignored local `.env`; the companion reads it internally and does not print it.

The companion loads the secret into its own process environment using a small dotenv-compatible parser. The extension never reads `.env`; browser code never receives `BOB_API_KEY`. The child process receives only the key and a small allowlist of runtime variables. Avoid printing env values in logs, diagnostics, process arguments, or error messages. Prefer Inference scope; only set `BOB_TEAM_ID` when the key is General-scope and Bob requires it.

## Integration implications

IBM's current docs require Bob Shell 2.0.9 or later and state that 1.x support ends on 6 January 2027. The 2.0.0 upgrade requires a fresh install; there is no automated upgrade path from 1.0.x. The installed executable on this machine is Bob CLI 1.0.4, so the extension currently uses a legacy argument path and should be migrated before that support date.

The installed v1.0.4 CLI supports stream-JSON output, cost bounds, sandboxing, and `--allowed-mcp-server-names`; this companion uses an intentionally unconfigured allowlist name for page Q&A. Its live stream round-trip passed. The current v2 `bob run` docs describe stdin prompts, `--mode ask`, JSON/stream-JSON output, cost/turn caps, and `--disable-tool-groups`. They also say non-interactive tool calls are pre-approved. For page Q&A, the v2 adapter disables all documented tool groups. Keep revalidating each CLI adapter against the exact installed executable.

The non-interactive guide documents `@path` references for project files but does not specify a supported image-input syntax. The changelog mentions automatic resizing of images when images are added to task messages, but it does not establish that the `bob run` interface accepts image attachments. Therefore, image bytes, screenshots, and video frames must not be routed through the companion until a live v2 CLI integration spike verifies the supported input format and read-only flags.

Bob Shell's current documentation also describes interactive slash commands including `/settings`, `/mcp`, `/manage-secrets`, `/skills`, and `/resume`; see the [capability catalog](BOB_SHELL_CAPABILITY_CATALOG.md) for the inventory. The extension's MCP Settings connection is separate from Bob Shell configuration. A disposable Bob Shell project MCP test completed without invoking the configured test tool, so Bob Shell use of this extension's MCP connection remains unverified. The extension's own direct MCP calls still require confirmation each time.

`bob acp` is a persistent stdio JSON-RPC server. It supports the full Bob runtime, including modes, MCP, tools, approvals, and session management. A Chrome native messaging host can bridge the browser extension to that local process without exposing the credential to the browser or opening a loopback HTTP port. This adds native-host installation and protocol-adapter work, but is the leading architecture candidate for a local companion.

Any ACP adapter must pass page context as user data, maintain a workspace trust boundary, mediate permissions, isolate sessions by conversation, and bound messages. Bob's API key authenticates the Bob Shell client; it is not itself a documented browser-callable REST endpoint. Bob's broader tool surface means Ask/read-only mode must be verified for the exact installed runtime; the extension's UI alone is not a security boundary.

## Official references

- [Bob Shell install and setup](https://bob.ibm.com/docs/shell/getting-started/install-and-setup)
- [Bob Shell API keys](https://bob.ibm.com/docs/shell/account/api-keys)
- [Bob Shell non-interactive sessions](https://bob.ibm.com/docs/shell/getting-started/start-bobshell-non-interactive)
- [Bob Shell ACP integration](https://bob.ibm.com/docs/shell/features/acp)
- [Bob Shell overview and version support notice](https://bob.ibm.com/docs/shell)
- [Bob Shell non-interactive sessions](https://bob.ibm.com/docs/shell/getting-started/start-bobshell-non-interactive)
- [Bob Shell tools and tool-group controls](https://bob.ibm.com/docs/shell/core-concepts/tools)
- [IBM Bob Shell v2 release notes](https://bob.ibm.com/blog/august-2026-release/)
- [IBM Bob MCP configuration](https://bob.ibm.com/docs/ide/configuration/mcp/mcp-in-bob)
- [IBM Bob Shell slash commands](https://bob.ibm.com/docs/shell/features/slash-commands)
