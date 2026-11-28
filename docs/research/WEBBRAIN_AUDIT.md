# WebBrain source audit

**Audit date:** 2026-11-27. **Input:** local `../webbrain/` checkout; inspected its package metadata, current Chrome manifest, architecture docs, source tree, license and governance files. This is a point-in-time audit, not a claim that every source module was exhaustively reviewed.

## Findings

- The supplied checkout identifies itself as WebBrain 49.2.0 in `package.json`; its architecture document is versioned 25.8.5 and describes a Chrome MV3 build plus a separate Firefox build. Treat the architecture document as a map, verify details in code.
- The documented Chrome design separates side-panel UI, background service worker and an agent loop; browser interaction is mediated through content scripts / scripting and Chrome-specific CDP/offscreen pieces. Provider adapters, permissions, planning, safety, traces, memory, and large test suites are separate concerns.
- The repo is a mature, broad autonomous browser agent: chat plus read/write actions, many provider integrations, PDF/vision, workflows, provider settings, observability, and automated quality/security corpora. Copying its overall scope would overshoot this project’s first release.
- The checkout’s top-level LICENSE is GPL-3.0-or-later; its docs state WebBrain 33.0.0 onward is GPL-3.0-or-later, while historical versions and independent subprojects may differ. A derivative that copies/adapts covered code has copyleft obligations. This project starts clean-room and records patterns/ideas only. If code reuse is later considered, legal review and a deliberate licensing decision must precede it. Check per-file notices and bundled assets too.
- Package scripts reveal a substantial Node test/build regimen and Chrome/Firefox build scripts. We should adopt the separation and verification mindset, not inherit its code or tool complexity.

## Reuse recommendation

**Reuse as a design reference; do not fork/copy code for MVP.** Build a small MV3 side panel, a least-privilege page-capture path, a runtime connector abstraction, and independently owned data/storage. Reasons: Bob’s integration model differs from ordinary LLM providers; the source is copyleft; and we only need read-only Q&A first. Revisit if a prototype demonstrates a clear maintenance advantage and licensing is settled.

## Files worth reviewing as implementation evolves

- `../webbrain/docs/architecture.md`
- `../webbrain/src/chrome/ARCHITECTURE.md`
- `../webbrain/src/chrome/manifest.json`
- `../webbrain/src/chrome/src/agent/agent.js`
- `../webbrain/src/chrome/src/ui/sidepanel.js` (if present; use `rg --files ../webbrain/src/chrome` to locate the current side-panel entrypoint)
- `../webbrain/src/chrome/src/providers/`
- `../webbrain/src/chrome/src/agent/user-memory.js`
- `../webbrain/test/security/` and focused agent/provider tests

## Limits

The repository tree is unusually large and includes generated/vendor/model assets. This audit sampled architecture, manifests and top-level governance/licensing; it did not perform a line-by-line security or license audit. The local checkout may differ from the public default branch.
