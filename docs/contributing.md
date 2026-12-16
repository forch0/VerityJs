# Contributor guide

Conventions for the two most common changes: adding a collector and adding
an assessment rule. For workflow and setup, see `CONTRIBUTING.md` at the
repository root.

## Adding a collector

1. Create `packages/signals/src/collectors/<name>.ts` exporting
   `create<Name>Collector(): SignalCollector<YourValueType>` and the value
   interface. Collectors are created via factories, never singletons.
2. Guard every global: reach browser APIs only through `getNavigator()`,
   `getWindow()`, `getDocument()`, `getScreen()`. If required globals are
   absent, return `failureResult(name, "unsupported", started, "ERR_UNSUPPORTED")`.
3. Never turn "couldn't check" into `false`. Denied permissions → `denied`;
   API present but unusable → `unavailable`; unexpected throws propagate —
   the executor maps them.
4. Keep probes non-destructive and cheap. If a check must write state to
   test it (like storage), clean up inside the same call and make the
   collector opt-in by default.
5. Register it in `createDefaultRegistry()` and decide its default:
   privacy-neutral collectors default on; anything that writes, probes, or
   is commonly unneeded defaults off.
6. Add fields to `docs/privacy-and-data-dictionary.md` and the signal to
   `docs/signal-catalog.md` in the same change.
7. Tests: success path, unsupported path, denied path (if applicable), and
   any probe's cleanup guarantee.

## Adding an assessment rule

1. Rules live in `packages/assessment/src/rules/`. Give each a stable
   `id` (SCREAMING_SNAKE), a `category`, and an honest `severity`.
2. `evaluate()` returns a `FindingDraft` or `null`. Return `null` whenever
   the data needed for the judgement is missing — **missing data is never
   evidence**.
3. Every draft needs `explanation` (what was observed and why it may
   matter), `evidence` (the signal names consulted), and `limitations`
   (what the finding does not prove). The last field is mandatory on
   purpose: it is what keeps findings honest.
4. Do not write rules that infer identity, honesty, or intent from a single
   browser attribute. Technical consistency conditions only.
5. Register in `defaultRules()`; bump `RULESET_VERSION` if the finding set
   changes.
6. Tests: fires on its condition, silent when inputs are absent, finding
   carries all required fields.

## Public API changes

- Anything exported from a package `index.ts` is public API. Export types
  with `export type` and keep the surface deliberate.
- Changing `VerityReport`'s shape requires bumping `SCHEMA_VERSION` in
  `packages/browser/src/version.ts` and a CHANGELOG entry.
- Runtime code must not import third-party packages or Node builtins —
  `pnpm check:deps` enforces this and CI will fail otherwise.
