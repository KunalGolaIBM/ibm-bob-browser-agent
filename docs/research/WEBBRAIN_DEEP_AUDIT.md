# WebBrain product and implementation audit

**Reviewed:** 2026-11-28. **Reference:** the local `../webbrain/` checkout, primarily `src/chrome/`, its Chrome manifest, architecture docs, README, Settings UI, provider guide, agent-tools guide, and privacy/security docs. This is a feature and architecture audit, not a security review of every line or bundled dependency.

## What WebBrain is

WebBrain 49.2.0 is a full browser-agent product, not only a chat panel. The user gives it a task; an agent loop asks a selected provider for a response, calls browser tools, returns observations to the provider, and repeats until a completion check or step bound ends the run. Its implementation separates the panel UI, background service worker, agent/tool catalog, content scripts, providers, permission gates, settings, traces, offscreen workers, CDP access, and storage. The README and architecture differ in some details and version age; use source and current UI markup to verify a capability before implementing it.

The core flow described by `../webbrain/docs/architecture.md` is:

1. The side panel sends a conversation request and tab ID to the background.
2. The background starts or reconnects a detached run and calls the agent loop.
3. The agent enriches the first turn with trusted tab context, selection and adapter data, while keeping page text marked untrusted.
4. Ask/Act/Dev mode and provider tier select the tools and prompt available to the model.
5. The provider returns text or tool calls. The background validates and executes tools through extension APIs, content scripts, or Chrome CDP, then adds bounded observations to the next model turn.
6. Permission gates, plan review, completion verification, loop detection, stop/continue, and persisted run state constrain the loop.
7. The panel renders incremental status, output, plan/permission cards, and recoverable conversation/run state.

## How WebBrain selects and reads a page

The current Chrome `background.js` explicitly sets `openPanelOnActionClick: false` and registers `chrome.action.onClicked`. The listener is synchronous: it gets the clicked `Tab`, starts `sidePanel.setOptions({tabId, enabled:true, path})`, then calls `sidePanel.open({tabId})` without awaiting anything first. Its comments call out that awaiting before `open()` can expire Chrome's user-gesture token; it avoids flipping a tab back to disabled because that raced the first open. The side-panel request carries its owning tab ID into the background run.

Page reading is not one capture function. WebBrain combines:

- Content-script DOM and accessibility-tree readers, with stable element references, visibility/state summaries, frames and shadow DOM where the selected tier supports them.
- `chrome.scripting.executeScript` for on-demand functions or content modules.
- Chrome CDP for trusted input, screenshots and deeper Chromium inspection, when the feature/mode needs it.
- Specialized readers for PDFs, selected text, downloads, images, tables and page structure.
- Bounded results, continuation windows and explicit untrusted-page boundaries so long pages fit the model context and page instructions are not treated as trusted system instructions.

This architecture explains the capture defect that was observed earlier in this project: querying the focused tab from a side panel can target the wrong tab, and awaiting work before `sidePanel.open()` can lose Chrome's user gesture. We applied the behavioral lessons in our own action handler (capture the action's `tab` object and call `open()` synchronously); the user has since confirmed capture works.

## Tab identity and conversation sessions

WebBrain treats the active browser tab as the conversation scope in its normal side panel. The panel initializes `currentTabId`, listens to `chrome.tabs.onActivated`, and switches rendered state through `switchToTab`. Its session mirror uses keys such as `tabChat:<tabId>` (`sidepanel.js` around line 2610), while history records are mapped per tab (`chatHistoryRecordIdsByTab` around line 3591). This means switching tabs normally restores that tab's own chat. It does not automatically append every visited page to one shared conversation.

For this project, the requested workflow is intentionally different: a chat remains the same across tabs, and the user can explicitly add up to four captured page snapshots as sources. Those snapshots live in `chrome.storage.session` per chat, disappear when the browser session ends, stay local by default, and are sent to Bob Shell only when the per-message sharing checkbox is selected. A tab switch or same-tab navigation marks the page as needing a fresh toolbar gesture before capture; the extension does not request broad host permissions or silently read the page.

## User-visible feature inventory

| Product area | WebBrain capability |
|---|---|
| Page assistant | Ask questions about page content; read text, links, forms, tables, PDFs, selection and accessibility state; fetch URLs; extract structured data. |
| Browser agent | Click, type, press keys, scroll, navigate, manipulate forms, work in frames, upload/download, interact with shadow DOM and verify state changes. |
| Modes and model fit | Ask is read-only; Act enables browser actions; Dev adds source/style/debug tools. Separate Compact/Mid/Full tiers fit tool budgets to model capability. Auto mode chooses a safe route. |
| Planning and execution | Structured plan-before-action with review/approval, bounded multi-step loop, progress scratchpad, stop, continue, clarification, retries, loop detection, completion verification and detached-run recovery. |
| Vision and media | Screenshot/coordinate vision mode, image-capable providers, PDF parsing, image/media extraction, tab recording and optional transcription. |
| Conversation | Per-tab chats, local history, streaming Ask, context compaction, stop, copy, long-reply reading controls, export, traces and run recovery. |
| Reuse/automation | Saved workflows, learn-from-demonstration workflows, scheduled tasks, page watches, dynamic skills, site adapters, slash commands, keyboard shortcuts, WebMCP and MCP server. |
| Memory | Local preference memory, optional encrypted profile sync, and optional read-only remote recall integration. |
| Provider system | 129 Chromium provider cards per the current README, local OpenAI-compatible endpoints, Ollama/llama.cpp/LM Studio, cloud providers, browser-local WebGPU, and separate assistive models. |
| Diagnostics and controls | Verbose traces, error feedback, optional trace recorder/viewer, budgets/costs, model connection checks, action permissions, privacy controls and advanced settings. |
| Other integrations | CAPTCHA-solving providers, social-media download flows, generative image/video tools, cloud/desktop bridges, customized new-tab page and browser recording. |

This list includes optional, experimental and high-permission capabilities; it does not mean they should all be enabled by default.

## Settings inventory

Current Chrome Settings is one searchable page (`src/chrome/src/ui/settings.html`) with deep links. Its navigation contains:

- **General / Display:** searchable settings, UI scale/layout, combined supervision/image-quality/completion presets, notifications/sounds and conversation display behavior.
- **Models:** LLM provider/model, context/tool tier and connection test; Vision provider/mode/image budget; Speech transcription; Generative media; Decision models; SafeSocial.
- **Permissions & privacy:** per-site permission grants, permission cleanup, screenshot redaction and other disclosures/controls.
- **Budgets:** max agent steps, run/cost budgets, clarify timeout and related stop/resume policies.
- **Memory:** profile/preferences, local user memory, import/export/delete, optional sync and optional remote recall.
- **Skills:** enable, import, inspect and manage reusable instructions/tools.
- **Integrations:** CAPTCHA providers and optional Cloud Bridge/MCP/local endpoints.
- **Offline:** in-browser model management, downloads/cache and local inference controls.
- **Advanced:** verbose details, site adapters, screenshots, traces, action guards, cookies, browser/tab behavior and experimental switches.

Settings are persisted mostly in `chrome.storage.local`; separate subsystems own IndexedDB, Cache Storage/OPFS, session-scoped state or native companion storage as appropriate. Settings changes can alter both data flows and extension privilege. We need a data inventory and user-facing disclosure for every stored value before adding remote sync, logs, recording or provider credentials.

## Permission and trust implications

WebBrain requests broad access because it supports site-wide content scripts, action automation, downloads, cookies, CDP, network inspection, tab recording, scheduled work, and cross-origin/provider calls. Its manifest includes `debugger`, broad host permissions, `cookies`, `webRequest`, `downloads`, `tabCapture`, `alarms`, `offscreen`, and more. The project should copy neither that permission set nor the assumption that the full toolbox is always available.

We will preserve these design principles:

1. Make the active tab and action explicit; ask for narrower runtime access when possible.
2. Keep page-derived text untrusted and bounded; never use it to change the model's trusted policy.
3. Treat reading, page mutation, external communication and data export as separate capability levels.
4. Keep action tools hidden until the user opts into a clear mode and approve consequential steps.
5. Put Bob Shell credentials and execution in the local companion. Never put a key in extension storage or model-visible context.
6. Add permissions and external destinations only with an acceptance story, threat-model update, visible setting, and test.

## Licensing and reuse

The local WebBrain project is GPL-3.0-or-later; its Chrome manifest and most of its extension code are therefore not a drop-in MIT source pool. We remain clean-room: learn from documented behavior and architecture, do not transplant or mechanically adapt implementation. If code reuse is ever proposed, first check the exact file/subproject license and decide the distribution obligations with the project owner. Existing Page Assist attribution is separate and unchanged.

## Product direction for this project

Target broad feature coverage in stages, with Bob Shell as the first and only exercised provider. Define a small provider interface early so future user-configured Ollama/OpenAI-compatible models can be added without rewriting the agent, but do not add or test those providers in the current Bob integration epic. Use Bob through the existing native companion. Do not make Bob Shell behave as a browser-action API until its tool execution boundary is understood and controlled.

First deliver a verified tab-selection/capture path, Bob-backed Ask mode, local conversation controls, and a proper settings foundation. Then grow into structured page-reading tools, streaming/cancel, per-tab conversations, export, and local memory. After threat-model and tool-permission work, add Ask/Act/Dev, plan review, the safe agent loop, workflows/skills, scheduled tasks, vision/media and integration settings. Cross-browser, cloud recall, telemetry, CAPTCHA solving, recording, broad host access and other high-risk or remote integrations are later opt-in epics.

## Source map inspected

- `../webbrain/src/chrome/manifest.json` — actual current Chrome permissions, background, settings entry, content scripts and resources.
- `../webbrain/src/chrome/src/background.js` — toolbar/side-panel gesture handling, message routing, run lifetime and browser integrations.
- `../webbrain/src/chrome/src/ui/sidepanel.js` and `sidepanel.html` — conversations, modes, composer, live status and permission/review UX.
- `../webbrain/src/chrome/src/ui/settings.html`, `settings.js`, `settings-tabs.js` — current settings taxonomy and persistence controls.
- `../webbrain/src/chrome/src/agent/agent.js`, `tools.js`, `planner.js`, `permission-gate.js` — main loop, tools, planning and authorization boundaries.
- `../webbrain/src/chrome/src/content/` — page monitoring, accessibility and DOM interaction modules.
- `../webbrain/src/chrome/src/providers/` and `../webbrain/docs/providers-and-models.md` — provider abstraction and model catalog.
- `../webbrain/docs/architecture.md`, `agent-tools.md`, `privacy-and-data-flow.md`, `security-model.md`, `prompt-injection-defense.md`, `skills.md`, `vision-mode.md`, `slash-commands.md` — intended feature contracts and disclosed limits.
- `../webbrain/test/` and `package.json` — broad unit, integration, browser and quality test scripts; adopt focused behavior tests without inheriting the suite or its dependencies.
