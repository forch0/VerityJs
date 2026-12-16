# Changelog

All notable changes to this project will be documented here. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the
project uses [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.1.0] - 2026-12-16

### Added

- `@verityjs/browser`: `Verity` class with explicit `collect()` lifecycle,
  `assess()`, and opt-in `send()`. Config validation throws
  `VerityConfigError` for unknown collectors and invalid timeouts.
- `@verityjs/signals`: collector contracts (`SignalResult`,
  `CollectionStatus`, stable error codes), safe executor with per-collector
  and overall deadlines, and six built-in collectors: `browser`,
  `capabilities`, `display`, `locale`, `runtime`, and opt-in `storage`.
- `@verityjs/assessment`: rules engine with explainable findings (code,
  severity, category, evidence, limitations), clamped 0–100 score, and a
  conservative built-in ruleset.
- `@verityjs/transport`: bounded `sendReport` with per-attempt timeout,
  transient-failure-only retries (max 4 attempts), payload size limit, and
  caller cancellation.
- Report schema `1.0.0` with per-collector statuses distinguishing
  `success` / `unsupported` / `unavailable` / `denied` / `timeout` /
  `error`.
- Vitest unit and integration suites, Playwright Chromium/Firefox/WebKit
  project, CI pipeline with a runtime-dependency audit and bundle-size
  report.
- Full documentation set: architecture, signal catalogue, data dictionary,
  threat model, testing strategy, and the agent engineering harness
  (`AGENTS.md`, `.agents/`).
