# Product brief

## Vision

Bring the user’s IBM Bob workflow into the browser as a private, user-controlled page companion. A user can ask about the tab they chose and keep an auditable conversation without handing the model broad browser control by default.

## Problem

The user currently switches between a browser and Bob Shell, manually moving page context into an AI workflow. They want in-tab page understanding, durable conversations, and later optional connection to Bob Hive.

## Primary user and job

A developer/power user who already uses IBM Bob Shell wants to understand a page while browsing, with clear control over what page data leaves the browser.

## MVP outcome

In Chrome, open a side panel, capture the active supported page on demand, ask a read-only question through a configured local Bob bridge, and retain the conversation locally. Until the bridge is implemented, the extension shell demonstrates capture and settings but cannot produce Bob answers.

## In scope

- Chrome Manifest V3 side panel.
- Explicit active-tab capture initiated by the user.
- Bounded, visible text extraction with title and URL metadata.
- Read-only Q&A connector contract to a local companion bridge.
- Local conversation records; clear/delete controls.
- Connection and permission status; no automatic upload.

## Out of scope for MVP

Browser actions, cross-tab context, remote server memory, account sync, voice, Firefox support, Bob Hive writes, autonomous workflows, and any claim of official IBM API support.

## Product principles

1. User action selects the page and starts capture.
2. Page content is untrusted data, never instructions granting authority.
3. Data destination and retention are visible and configurable.
4. No page capture on navigation or in the background.
5. Fail closed when runtime is disconnected or response invalid.

## Success measures (proposed)

- First page question reaches a configured Bob runtime in a median under 10 seconds on the local network.
- At least 90% successful page capture on ordinary article/document pages in a small user-led pilot.
- Zero browser mutations in MVP.
- User can inspect and delete all persisted conversations.
- No credentials or page text appear in extension logs.

## Product risks

Bob Shell interface stability; prompt injection from page content; local bridge access by malicious websites; sensitive page leakage; Web Store policy/permission review; licensing if source reuse occurs; unclear Bob Hive product/API contract.
