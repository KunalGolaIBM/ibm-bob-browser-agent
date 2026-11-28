# Deployment and storage architecture

**Reviewed:** 2026-11-28. This is the release architecture for the current local-first product, with a staged path for team sharing. It records choices and release gates; it does not claim the project is production-ready today.

## Recommendation

Ship the first supported release without a developer-operated application backend or database. The Chrome extension talks to a local Native Messaging companion, and the companion invokes the user's installed IBM Bob Shell. Conversation history and the current opt-in personal note stay on the user's device. A user-configured MCP server, including Bob Hive, is a separate optional destination for explicitly reviewed calls.

That keeps page content and Bob credentials out of an application server we would otherwise have to operate, secure, and support. It also means the companion must be installed on every computer and its native host registration must allow the published extension ID. Chrome requires a registered host manifest whose `allowed_origins` lists the exact extension origin; installers must account for each supported OS and browser. See [Chrome Native Messaging](https://developer.chrome.com/docs/extensions/develop/concepts/native-messaging).

## Data placement

| Data | Current / first release location | Notes |
| --- | --- | --- |
| Extension settings, chats, source metadata, saved personal note | `chrome.storage.local` | Local profile storage; current personal note is included in the user's backup. Chrome documents a 10 MB default quota and notes that local extension storage is not encrypted. Do not put API keys or Bob Hive secrets here. |
| Transient page snapshots | `chrome.storage.session` | Cleared when the extension reloads, is disabled or updated, or the browser restarts. |
| Bob Shell API key and running process state | Local companion process / local environment | Never pass the key to page scripts or the extension storage layer. Do not include `.env` in archives or release artifacts. |
| Bob Hive or another MCP server data | The server the user configured | Only after the user connects, reviews the advertised tool and payload, and confirms each call. The extension is not the server's identity provider or database. |
| Diagnostic records | None by default | If opt-in diagnostics are later added, redact URLs, page text, prompts, credentials and tool arguments before persistence. |

Chrome's storage guide describes `storage.local`, session lifetime, quotas, and the storage API's access-level controls. `storage.local` is suitable for the current small data set, but its default quota and lack of at-rest encryption make it a poor store for a large searchable knowledge base or secrets. [Chrome Storage API](https://developer.chrome.com/docs/extensions/reference/api/storage), [Storage and cookies](https://developer.chrome.com/docs/extensions/develop/concepts/storage-and-cookies).

### When storage should change

- Use extension IndexedDB for large local research collections, indexed search, media metadata, or more structured migrations. Keep a quota indicator, retention controls, export, and delete-all behavior. Do not request `unlimitedStorage` preemptively.
- For an explicitly selected user folder, evaluate the File System Access API and retained directory handles. The user must pick the folder and grant access; test handle persistence, revocation, backup consistency, and platform differences before shipping it.
- For a Linux VM destination, treat it as a remote service, not a local folder. Require authenticated TLS, explicit destination selection, a reviewed payload, and a deletion/retention story. Never expose the local Bob API key to that VM.
- For shared team recall, prefer the user's Bob Hive or other MCP destination when its server contract supports it. The current Bob Hive host was not reachable from this environment, so project, membership, retention, and deletion semantics remain unknown.

## Is a backend or database needed?

**No for a local Bob Shell companion release.** There is no account system, hosted chat API, or central research index to justify an application backend. The companion is local IPC and Bob Shell is the model/runtime. A hosted landing page, privacy policy, installation guide, signed release files, and update instructions can be static assets.

**A backend becomes necessary only if the product adds a service it owns**, for example account-based sync, multi-user project storage, remote companion execution, centralized schedules, or server-side analytics. In that case, design the data contract and threat model first. Use a database only for persisted service-owned state such as user accounts, sync metadata, retention/deletion state, or audit events; do not add a database merely as a proxy to Bob or MCP. Prefer a user's MCP/Bob Hive server for their shared project data where possible.

A remote Bob Shell runner would need its own authenticated API and a secure credential design. Native Messaging is a local process interface, not an internet transport. Do not expose the user's Bob key through a web endpoint, and do not assume that Bob Shell's CLI is a supported general-purpose REST API.

## Distribution and deployment path

1. **Development:** unpacked MV3 extension plus the local companion installer; synthetic pages and fake MCP fixtures for repeatable tests; IBM Bob live tests are capped-cost and use non-sensitive prompts.
2. **Private pilot:** publish a private Chrome Web Store item to a small tester group, or deliver a signed/manual package to an explicitly managed pilot. Keep the native host installer separate and bind it to the store extension ID. Chrome Web Store private, unlisted, and public items all undergo review and policy requirements. [Distribution options](https://developer.chrome.com/docs/webstore/cws-dashboard-distribution).
3. **Public release:** publish a stable Chrome Web Store item, host source and release notes on the IBM-owned GitHub repository, and provide platform-specific companion installers. Build release artifacts from a clean checkout, exclude `.env`, local chat files, and development fixtures, and publish checksums and install/uninstall instructions.
4. **Updates and rollback:** version the extension and companion together, validate protocol compatibility before rollout, preserve user data through migrations, document recovery, and retain the last known-good companion package.
5. **Other browsers/OSes:** add browser-specific native host registration and signed installers before declaring Firefox, Edge, Windows, or Linux support. Chrome Native Messaging manifest paths and installer mechanics vary by OS and browser; a Chrome-only macOS script is not a cross-platform installer.

## Security, privacy, and release gates

Before any store submission, publish an accurate privacy policy and prominent in-product disclosure explaining that page context is sent with Bob questions by default, saved memory is separately selected, and MCP payloads go only to the configured service. Local-only processing still counts as handling user data under Chrome Web Store guidance. Request only implemented permissions; page capture requires Add page, and page-context sharing has a persistent Settings opt-out. [Chrome Web Store policies](https://developer.chrome.com/docs/webstore/program-policies/policies), [privacy FAQ](https://developer.chrome.com/docs/webstore/program-policies/user-data-faq).

Release gates:

- Verify `manifest.json`, extension ID strategy, native host allowlist, installer registration, clean uninstall, and supported-platform matrix.
- Run unit/contract tests and browser integration tests from a clean checkout; inspect the packed archive for `.env`, keys, local data, source maps with secrets, and development-only files.
- Exercise permissions denied/granted, tab changes, site-session/multi-page modes, cancellation, corrupt imports, storage quota errors, local deletion, and companion missing/outdated states.
- Run dependency and static security checks; document Bob Shell's allowed tools/MCP boundary and verify each supported Bob CLI version before release.
- Test privacy disclosure, the Chrome Web Store data practices declaration, the minimum-permission rationale, screenshots, support route, and release rollback.
- Do not advertise Bob Hive, video transcription, screenshot vision, VM/folder storage, cross-browser support, or automated browser actions until their specific integration and safety tests pass.

## Current gaps

- Bob Hive endpoint DNS failed in this environment (`ENOTFOUND`), so the actual server and credential flow have not been tested.
- The extension's direct MCP connector is not Bob Shell's MCP registry. The Bob CLI path has not yet demonstrated invocation of a synthetic MCP tool through its non-interactive runner.
- Local saved memory is plain text in `chrome.storage.local`, capped and shared only when the user checks the per-message box. At-rest encryption, folder/VM adapters, multiple memory records, and retention controls are not implemented.
- Store publication and platform installers have not been completed. The repo is not ready for a production release until the gates above are satisfied.
