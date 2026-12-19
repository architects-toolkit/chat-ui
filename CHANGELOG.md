# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- Opt-in sent-message editing: eligible user messages render an inline editor that emits `transport.editMessage`; hosts own transcript rewriting, downstream removal, and regeneration. The vanilla demo implements the destructive rewrite-and-regenerate flow.
- Reserved message metadata for editing: `meta.editableText` supplies raw prompt text for non-plain-text renderings and `meta.editedAt` renders an `edited` marker.
- Interactive mock-transport demo deployment to GitHub Pages.
- npm package metadata for repository, homepage, bugs, and discoverability keywords.
- Competitive-positioning and native-webview integration documentation.
- Accessibility semantics for status updates, settled-turn announcements, progress meters, icon-only controls, labeled inputs, decorative/status icons, and keyboard focus visibility.

### Fixed

- Vanilla demo queue controls now mutate the same backing queue they render.
- Cancelling the vanilla demo stream now invalidates and clears pending stream ticks.
- Markdown task-list checkboxes are wrapped in their visible labels so assistive technology exposes meaningful names.

## [0.1.0] - 2026-11-04

### Added

- Initial public release of the framework-agnostic, transport-agnostic chat view.
