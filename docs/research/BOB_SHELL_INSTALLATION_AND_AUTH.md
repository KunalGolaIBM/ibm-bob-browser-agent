# Bob Shell installation and authentication notes

**Reviewed:** 2026-11-28. Source: user-provided copy of IBM's install page and the current official Bob Shell docs linked below.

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

`bob run` is documented as a scripting interface with machine-readable output, cost and turn caps, workspace selection, and `--disable-tool-groups`. The local executable on this machine is Bob CLI 1.0.4 and its help exposes a different surface (`--chat-mode`, `--output-format`, `--max-coins`, `--sandbox`, and stdin prompt). The current companion targets this installed interface, with an empty workspace and no browser-control tools, and makes no claim that the documented tool-group/MCP flags apply. Recheck capabilities and command semantics on every Bob upgrade.

`bob acp` is a persistent stdio JSON-RPC server. It supports the full Bob runtime, including modes, MCP, tools, approvals, and session management. A Chrome native messaging host can bridge the browser extension to that local process without exposing the credential to the browser or opening a loopback HTTP port. This adds native-host installation and protocol-adapter work, but is the leading architecture candidate for a local companion.

Any ACP adapter must pass page context as user data, maintain a workspace trust boundary, mediate permissions, isolate sessions by conversation, and bound messages. Bob's API key authenticates the Bob Shell client; it is not itself a documented browser-callable REST endpoint. Bob's broader tool surface means Ask/read-only mode must be verified for the exact installed runtime; the extension's UI alone is not a security boundary.

## Official references

- [Bob Shell install and setup](https://bob.ibm.com/docs/shell/getting-started/install-and-setup)
- [Bob Shell API keys](https://bob.ibm.com/docs/shell/account/api-keys)
- [Bob Shell non-interactive sessions](https://bob.ibm.com/docs/shell/getting-started/start-bobshell-non-interactive)
- [Bob Shell ACP integration](https://bob.ibm.com/docs/shell/features/acp)
