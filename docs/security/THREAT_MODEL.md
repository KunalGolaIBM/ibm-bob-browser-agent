# Initial threat model

## Assets

Page contents, conversation history, bridge credentials, local Bob session, Bob Hive knowledge, browser profile and user trust.

## Trust boundaries

Untrusted web page -> extension capture; extension -> local companion via Native Messaging; companion -> Bob Shell service and optional user-configured MCP endpoint.

## Main threats and controls

- **Indirect prompt injection in page text:** label page content as untrusted data, isolate it from system/developer policy, never grant actions based on it; MVP has no action tools.
- **Unauthorized companion use:** Native Messaging host manifest allowlists the installed extension ID; validate the extension ID and host registration during setup.
- **Sensitive page leakage:** explicit capture by default; optional automatic capture requires an in-settings Chrome permission grant for HTTP/HTTPS pages, displays a permission explanation, stores snapshots locally, and still requires per-message consent before sending to Bob. Saved personal memory also requires per-message selection. Origin preview, bounded extraction, local endpoint default, no telemetry.
- **Unintended remote MCP action or data publication:** do not connect from page content; display tool metadata and exact arguments, require a separate confirmation for every invocation, and never attach page snapshots automatically. Treat tool results as untrusted.
- **MCP credential exposure:** custom HTTP headers exist only in the Settings page and companion process memory; do not write them to `chrome.storage`, logs, process arguments, or exported chat backups.
- **Credential theft:** no API keys in extension JS/storage; companion owns secrets; redact logs.
- **Sensitive memory at rest:** saved personal memory is plain text in `chrome.storage.local` and backup exports. Warn users not to store secrets; encrypted local-folder storage remains a future adapter.
- **Stored XSS in chat rendering:** render messages as text; sanitize any Markdown with a vetted renderer before later enabling it.
- **Oversized/malicious content:** capture/request quotas, timeout, truncation notice, response validation.
- **Bob tools executing unintended actions:** the companion exposes no browser-control API and invokes Ask mode in sandbox with an empty workspace. The local CLI's `--allowed-mcp-server-names` is set to a synthetic non-configured name, excluding normal user MCP servers from page Q&A. Built-in v1 tool behavior is not exhaustively constrained; do not treat Ask mode or sandbox as a formal security boundary.
- **Dependency/supply chain risk:** pin dependencies, review permissions and release artifacts, maintain SBOM and vulnerability process before distribution.

## Data handling

MVP stores local chat text and page context only if needed to reconstruct chat; prefer not to persist full page payload after request. Provide delete-all. Do not send to Bob Hive by default. Remote storage needs encryption, account isolation, retention, export/delete, and incident response design before implementation.

## Permission baseline

Default permissions are `sidePanel`, `activeTab`, `scripting`, `storage`, and `nativeMessaging`. `tabs` plus all HTTP/HTTPS origins are declared optional and requested only when the user enables automatic page following in Settings. Never request cookies or webRequest for this product. Automatic snapshots remain local and do not imply consent to share them with Bob.
