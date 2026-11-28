# ADR-001: Bob runtime integration seam

**Status:** Accepted for the first vertical slice; revisit on Bob CLI upgrade. **Date:** 2026-11-28.

## Context

IBM documents `bob run` as a non-interactive automation interface and `bob acp` as a persistent stdio JSON-RPC server. The installed local Bob CLI is version 1.0.4 and exposes a different interface (`--chat-mode`, `--output-format`, `--max-coins`, and `--sandbox`). IBM does not document a general browser-facing Bob chat REST API. A Chrome extension cannot safely spawn Bob Shell itself.

## Decision

Use Chrome Native Messaging -> local Node host -> the installed Bob CLI for the first read-only Q&A slice. The host loads credentials from the ignored local `.env`, invokes Ask mode from a dedicated empty working directory, passes the prompt over stdin, caps spend at 0.5 Bobcoin by default, and exposes no browser-control API. ACP is deferred until the Chrome round trip is stable.

The current CLI does not expose the tool-group/MCP disable flags documented for `bob run`. Ask mode, sandbox, and an empty workspace are defense-in-depth, not a verified tool allowlist. Review Bob's installed capabilities before sharing sensitive page content. Do not add browser actions, MCP access, or page mutation to this adapter without a new threat model and explicit per-action authorization design.

## Consequences

- The API key stays in the companion process, never in extension storage or Native Messaging messages.
- Native Messaging avoids an open localhost HTTP listener, but requires a per-machine host installation, stable extension ID allowlist, and Chrome restart.
- The CLI's flags and JSON response format vary between Bob versions; the adapter and smoke procedure must be revalidated on upgrade.
- Attached page snapshots are included with Bob messages by default. A persistent Settings control disables page-context inclusion; the per-message composer has no page-sharing checkbox. Saved memory remains a separate per-message opt-in.
- The companion stores bounded conversation text locally; page text is used for the request and is not persisted by the companion.
- Bob Shell `BOB_API_KEY` is for Bob Shell authentication, not a browser-callable REST endpoint. Prefer an Inference-scoped key; General-scope keys may require a team ID.
