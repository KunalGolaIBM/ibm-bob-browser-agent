# Bob Hive shared research epic

## Outcome

An IBM Bob IDE user can collect useful information from several browser pages, save a reviewed research pack into a Bob Hive project they can access, then retrieve that context from the IDE or share it with other project members according to Bob Hive's own access rules.

## Stories

### BH-01 — Connect a Bob Hive account

As a researcher, I can enter the Bob Hive endpoint and member credentials so the extension can discover only the capabilities my account can access.

**Acceptance criteria**

- Endpoint and transport are validated before connecting.
- Member/key fields are optional at connect time and sent as the server's expected HTTP headers only.
- Credentials are not written to `chrome.storage`, chat backups, page context, logs, command arguments, or Git.
- Connection failure distinguishes unreachable server, authentication rejected, unsupported protocol, and server response errors without echoing credentials.
- Settings show the server identity and discovered tools; the user can disconnect by closing the settings session.

### BH-02 — Choose an existing project

As a project member, I can inspect projects returned by Bob Hive, select the destination, and verify the project name before publishing.

**Acceptance criteria**

- The extension uses an advertised list/search tool and only displays projects the server returns for that member.
- If the server does not expose project listing, the feature explains that limitation and does not guess project identifiers.
- The destination is shown again in the final review.

### BH-03 — Create a project when allowed

As a researcher, I can create a shared project when Bob Hive advertises an authorized project-creation tool.

**Acceptance criteria**

- The UI uses the server's declared schema and required fields.
- The user reviews project name, description, visibility/membership options, and tool arguments before execution.
- The extension never invites other people or changes membership without a separate confirmation.
- The result shows the created project identifier and a link when the server provides one.

### BH-04 — Preview and publish a research pack

As a researcher, I can select captured page sources, review the exact content and citations, and explicitly publish the pack into a chosen project.

**Acceptance criteria**

- A pack includes a title, captured source URLs, capture timestamps, page headings, selected user text, and bounded page content chosen by the user.
- Media metadata, images, video frames, and transcripts are separate selectable content types; unavailable media is never represented as analyzed.
- The exact destination and payload are displayed before an individual server tool call.
- No captured page text is sent automatically on connection or tool discovery.
- The receipt records when, where, and which sources were published locally; it includes server IDs only if returned.
- A retry cannot silently create duplicate records; use an idempotency key if Bob Hive supports one.

### BH-05 — Handle missing account access

As a new user, I can learn how to request or register Bob Hive access.

**Acceptance criteria**

- The extension offers account creation only if a documented registration page or tool is present.
- Registration payload and personal information are shown before submission.
- When there is no advertised registration flow, the extension directs the user to their IBM/Bob Hive administrator or the server documentation.
- It never sends a user's API key to an unverified registration endpoint.

## Open server contract questions

- What Streamable HTTP protocol versions and authentication headers does the deployed server require?
- Does it expose tools for project search/list, project creation, note/document publication, deduplication, and deletion?
- Are projects private by default, organization-wide, or explicitly member-shared?
- What is the registration flow when `x-bobhive-member` and `x-bobhive-key` are not available?
- Does the server accept large text, binary resources, citations, and idempotency keys?
- What retention, export, delete, and audit behavior is supported?

These questions need the real server's `initialize` result, `tools/list`, tool schemas, and owner documentation before feature-specific calls are implemented.
