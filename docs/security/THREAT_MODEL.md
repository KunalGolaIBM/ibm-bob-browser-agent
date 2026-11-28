# Initial threat model

## Assets

Page contents, conversation history, bridge credentials, local Bob session, Bob Hive knowledge, browser profile and user trust.

## Trust boundaries

Untrusted web page -> extension capture; extension -> local companion via Native Messaging; companion -> Bob Shell service; future companion -> Bob Hive MCP.

## Main threats and controls

- **Indirect prompt injection in page text:** label page content as untrusted data, isolate it from system/developer policy, never grant actions based on it; MVP has no action tools.
- **Unauthorized companion use:** Native Messaging host manifest allowlists the installed extension ID; validate the extension ID and host registration during setup.
- **Sensitive page leakage:** explicit capture and send, origin preview, bounded extraction, local endpoint default, no telemetry.
- **Credential theft:** no API keys in extension JS/storage; companion owns secrets; redact logs.
- **Stored XSS in chat rendering:** render messages as text; sanitize any Markdown with a vetted renderer before later enabling it.
- **Oversized/malicious content:** capture/request quotas, timeout, truncation notice, response validation.
- **Bob tools executing unintended actions:** the companion exposes no browser-control API and invokes Ask mode in sandbox with an empty workspace. Local CLI 1.0.4 lacks the tool-group/MCP disable flags shown in IBM's separate `bob run` interface, so the installed tool surface is not formally constrained by this adapter; review it before sensitive use.
- **Dependency/supply chain risk:** pin dependencies, review permissions and release artifacts, maintain SBOM and vulnerability process before distribution.

## Data handling

MVP stores local chat text and page context only if needed to reconstruct chat; prefer not to persist full page payload after request. Provide delete-all. Do not send to Bob Hive by default. Remote storage needs encryption, account isolation, retention, export/delete, and incident response design before implementation.

## Permission baseline

Use `sidePanel`, `activeTab`, `scripting`, and `storage`; avoid broad host permissions, `tabs`, cookies, webRequest and background capture. Add permissions only with a story, data-flow update and review.
