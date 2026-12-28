# Changelog

## 0.2.3

### Patch Changes

- [#21](https://github.com/architects-toolkit/chat-ui/pull/21) [`005ccef`](https://github.com/architects-toolkit/chat-ui/commit/005ccefeb4282fbd0b0331eae6992babecb07720) Thanks [@devin-ai-integration](https://github.com/apps/devin-ai-integration)! - Harden `safeEmbedUrl` to an explicit scheme allow-list (`http`, `https`, `blob`, raster `data:` media) instead of a deny-list, so never-needed schemes can no longer reach media/embed sinks even if a future scheme-abuse vector appears.

## 0.2.2

### Patch Changes

- [#19](https://github.com/architects-toolkit/chat-ui/pull/19) [`a1993c7`](https://github.com/architects-toolkit/chat-ui/commit/a1993c7588133906fb297eef6306a55253bc45cb) Thanks [@devin-ai-integration](https://github.com/apps/devin-ai-integration)! - Sanitize attachment-preview URLs at the image sink with `safeEmbedUrl` so a host-supplied attachment URL that bypasses creation-time validation can never reach the DOM with an unsafe scheme (CodeQL js/xss-through-dom).

## 0.2.1

### Patch Changes

- [#17](https://github.com/architects-toolkit/chat-ui/pull/17) [`c2253d5`](https://github.com/architects-toolkit/chat-ui/commit/c2253d5b9387fce7487be194b0521daa0b51908c) Thanks [@devin-ai-integration](https://github.com/apps/devin-ai-integration)! - Lay out the status line as a horizontal flex row so host-supplied status accessories, such as spinners, keep their intended dimensions and vertical alignment.

## 0.2.0

### Minor Changes

- [#13](https://github.com/architects-toolkit/chat-ui/pull/13) [`ec40188`](https://github.com/architects-toolkit/chat-ui/commit/ec4018811e2921df8e77440ead6d29c013c5424e) Thanks [@devin-ai-integration](https://github.com/apps/devin-ai-integration)! - Add opt-in sent-message editing. Eligible user messages can render an inline editor that emits `transport.editMessage`; hosts own transcript rewriting, downstream-turn removal, and regeneration. Reserve `meta.editableText` for host-supplied raw prompt text and `meta.editedAt` for the rendered edited marker.

### Patch Changes

- [#13](https://github.com/architects-toolkit/chat-ui/pull/13) [`ec40188`](https://github.com/architects-toolkit/chat-ui/commit/ec4018811e2921df8e77440ead6d29c013c5424e) Thanks [@devin-ai-integration](https://github.com/apps/devin-ai-integration)! - Add the interactive mock-transport demo deployment, npm package metadata, competitive-positioning documentation, and native-webview integration documentation.

- [#13](https://github.com/architects-toolkit/chat-ui/pull/13) [`ec40188`](https://github.com/architects-toolkit/chat-ui/commit/ec4018811e2921df8e77440ead6d29c013c5424e) Thanks [@devin-ai-integration](https://github.com/apps/devin-ai-integration)! - Improve accessibility semantics for status updates, settled-turn announcements, progress meters, icon-only controls, labeled inputs, decorative/status icons, and keyboard focus visibility. Fix vanilla demo queue mutation, cancellation of pending stream ticks, and markdown task-list checkbox labels.

- [#13](https://github.com/architects-toolkit/chat-ui/pull/13) [`ccca5d4`](https://github.com/architects-toolkit/chat-ui/commit/ccca5d4416986a75bc6931892e20a3e8eaff3714) Thanks [@devin-ai-integration](https://github.com/apps/devin-ai-integration)! - Fix npm package export correctness: CommonJS consumers now resolve `.d.cts` declarations, the root and `./element` entrypoints pass package/type validation, bundlers receive `sideEffects: false`, and the browser-only IIFE artifact is no longer advertised as a module subpath.

## [0.1.0] - 2026-11-04

### Added

- Initial public release of the framework-agnostic, transport-agnostic chat view.
