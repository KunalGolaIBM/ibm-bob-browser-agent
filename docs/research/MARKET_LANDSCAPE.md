# Market and repository landscape

**Reviewed:** 2026-11-28. Product features and store availability move quickly; this is a directional comparison, not a full feature benchmark.

## User need and differentiation

The need is established by a recognizable product category: browser side panels that let users ask questions about an open page, plus browser agents that can take actions. Several projects already deliver the generic shell. Our credible differentiation is a Bob Shell-centered workflow, local companion boundary, transparent page-context sharing, and later selective Bob Hive use. The product should not compete on broad automation in its first release.

## Candidate foundations

| Product/repository | What public sources show | License / reuse note | Fit for this project |
|---|---|---|---|
| [WebBrain](https://github.com/webbrain-one/webbrain) | Full browser agent, Chrome/Firefox, side panel, page chat and automation, multi-provider, mature architecture | Local supplied checkout is GPL-3.0-or-later (v33+ per its governance docs); derivative reuse carries copyleft implications | Best architecture reference; avoid code reuse in clean-room MVP |
| [Page Assist](https://github.com/n4ze3m/page-assist) | Sidebar and web UI for local models; project/store materials describe Ollama, Chrome AI and OpenAI-compatible providers, documents, tab context, MCP and memory capabilities | Repository is public; verify exact current license and per-file notices before reuse | Strongest small-scope UI/provider reference; Bob Shell is not an ordinary OpenAI-compatible endpoint, so integration is still custom |
| [Cebian](https://github.com/maotoumao/cebian) | Browser-side-panel assistant/agent; project site describes page reading, browser interaction, MCP and skills | Repository README, LICENSE, and contributing guide identify AGPL-3.0-only; no code reused | Useful agent/MCP concept reference; action capability increases security burden |
| [Official ChatGPT Chrome extension](https://learn.chatgpt.com/docs/chrome-extension) | Official help says the extension works with Chrome-family browsers and the ChatGPT desktop app, and describes page context included in chats | No OpenAI-owned public source repository was found in this targeted search; this does not prove none exists | Useful UX comparator, not a code foundation |

Page Assist’s Chrome Web Store listing currently reports 300,000 users and enumerates sidebar, model/provider, document, tab, MCP and memory features. Store counts and feature descriptions are publisher-provided and volatile; they indicate category demand, not market share. Sources: [store listing](https://chromewebstore.google.com/detail/page-assist-a-web-ui-for/jfgfiigpkhlkbnfnbobbkinehhfdhndo?hl=en), [official repository](https://github.com/n4ze3m/page-assist).

## Reuse decision

Start with our own small Chrome MV3 implementation. A side-panel UI can be built quickly, while all likely candidates still need a Bob-specific local/native bridge. WebBrain’s broad agent architecture and GPL obligations are not justified for an MVP limited to read-only Q&A. Reassess Page Assist if its current license, build structure and bridge integration can materially reduce time without compromising ownership boundaries.

## Practical implications

- There is no “swap the model” change that automatically turns Bob Shell into a browser provider: public docs show CLI/ACP/MCP workflows, and a companion integration remains necessary.
- The extension UI and page capture are commodity capabilities; trust, local bridge onboarding, safe data routing and Bob compatibility are the difficult product work.
- Cross-browser portability should wait until Chrome’s permission, side panel and native companion flows are proven.
- Bob Hive and memory are potential differentiators, but neither should block the read-only MVP.

## Evidence links

- [WebBrain repository](https://github.com/webbrain-one/webbrain) · [WebBrain governance/licensing](https://github.com/webbrain-one/webbrain/blob/main/GOVERNANCE.md)
- [Page Assist repository](https://github.com/n4ze3m/page-assist) · [Page Assist Chrome Web Store](https://chromewebstore.google.com/detail/page-assist-a-web-ui-for/jfgfiigpkhlkbnfnbobbkinehhfdhndo?hl=en)
- [Cebian repository](https://github.com/maotoumao/cebian) · [Cebian overview](https://cebian.catcat.work/en/)
- [OpenAI ChatGPT browser extension help](https://learn.chatgpt.com/docs/chrome-extension)
