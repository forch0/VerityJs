# AGENTS.md

Instructions for AI coding agents working in this repository. Human
contributors should read it too — these are the project's rules, and they
apply to all code regardless of who or what wrote it.

## What this project is

VerityJS is a dependency-free TypeScript SDK for transparent browser
environment assessment. Read `README.md` for the product description and
`docs/architecture.md` for the module map before changing anything.

## Hard rules — these fail review every time

1. **Zero runtime dependencies.** No `dependencies` outside `workspace:*`
   packages in any `packages/*/package.json`. No imports of Node builtins or
   third-party packages in `packages/*/src/`. `pnpm check:deps` verifies this.
2. **No side effects at import time.** Importing or instantiating the SDK
   must not touch a browser API, start a timer, or make a request. All
   global access goes through the helpers in
   `packages/signals/src/contracts/environment.ts`, inside `collect()`.
3. **Never collapse statuses.** `unsupported`, `unavailable`, `denied`,
   `timeout`, and `error` are distinct, and none of them may be reported as
   `success` with a `false` value.
4. **Never transmit automatically.** No request exists unless the integrator
   calls `send()` with an endpoint. Do not add beacon, queue, or "helpful"
   auto-send behaviour.
5. **No fingerprinting.** Do not add collectors for canvas/WebGL/audio
   output, font lists, hardware identifiers, or anything whose main use is
   telling devices apart. Do not add identifiers at all.
6. **Missing data is not evidence.** Rules must return `null` when the
   signals they need are absent, and no rule may infer identity or intent.
7. **Everything bounded.** Deadlines, retries, and payload limits are
   configurable but capped. No unbounded timers, loops, or queues.

## TypeScript conventions

- Strict mode is on (`exactOptionalPropertyTypes` included) — do not loosen
  it, and do not use `!` to silence it.
- `import type` for type-only imports (`verbatimModuleSyntax` is on).
- Public API leaves a package only through its `index.ts`. Export types
  with `export type`.
- Prefer `interface` for object shapes, `type` for unions and aliases.

## Architecture boundaries

- `@verityjs/signals` knows nothing about assessment or transport.
- `@verityjs/assessment` operates on finished `SignalResult[]`; it never
  collects.
- `@verityjs/transport` knows nothing about reports' internals; it moves a
  serialised payload.
- `@verityjs/browser` orchestrates; it contains no collector or rule logic.

## Testing expectations

- Vitest unit tests under `packages/*/tests/`; stub globals with
  `vi.stubGlobal`, clean up with `vi.unstubAllGlobals`.
- Playwright tests in `tests/browser/` assert status semantics across
  Chromium, Firefox, WebKit — never identical values across engines.
- Failure-path tests must assert the `errorCode`, not just the status.
- See `docs/testing-strategy.md` before writing tests.

## Definition of done

A change is done when:

- [ ] Its scope and non-goals are stated in the PR description.
- [ ] New collectors/rules have unit tests for success and failure paths.
- [ ] Browser-facing behaviour has Playwright coverage where practical.
- [ ] `docs/privacy-and-data-dictionary.md` and `docs/signal-catalog.md`
      are updated when signals change.
- [ ] `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, and
      `pnpm check:deps` pass.
- [ ] `CHANGELOG.md` has an entry; `SCHEMA_VERSION` bumps if the report
      shape changed.
- [ ] A human reviewed it. Agent output is not evidence of correctness.

## Files that always need human review

- Anything in `docs/threat-model.md`, `docs/privacy-and-data-dictionary.md`
- `packages/transport/` (network behaviour)
- `packages/assessment/src/rules/` (claims made about users' environments)
- CI and release workflows

## Improving these instructions

When an agent makes a recurring mistake, do not stack on more rules.
Record it in `.agents/learning-log.md`, find the spec or test gap that
allowed it, fix that, and note the fix in the log.
