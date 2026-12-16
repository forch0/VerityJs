# Architecture

VerityJS is a pnpm workspace of four small packages. Each has one job, and
dependencies between them point in a single direction:

```
@verityjs/browser  ──depends on──▶  signals, assessment, transport
@verityjs/assessment ──depends on──▶ signals (types only)
@verityjs/transport ──depends on──▶ nothing
@verityjs/signals   ──depends on──▶ nothing
```

`@verityjs/browser` is the package applications install. The others are
published separately so that, for example, a server-side consumer can depend
on `@verityjs/assessment` to re-evaluate a stored report without pulling in
browser-facing code.

## Data flow

```
new Verity(config)
      │
      ▼  validate config against the collector registry
collect() ──▶ resolve enabled collectors
      │
      ▼  runCollectors(): concurrent execution, per-collector deadline,
      │    overall deadline, failure isolation, result normalisation
      ▼
SignalResult[] ──▶ assembled into VerityReport
      │
      ├─▶ (if enabled) evaluateRules() → Assessment attached to report
      │
      ▼
send(report, options) ──▶ serialise, size check, fetch with timeout,
                           bounded retry → TransportResult
```

Nothing in this flow runs on import or on construction. `collect()` and
`send()` are the only two operations that do work.

## Package responsibilities

### `@verityjs/signals`

- **Contracts** (`src/contracts/`): `SignalCollector`, `SignalResult`,
  `CollectionStatus`, error codes, safe global accessors, result builders.
- **Collectors** (`src/collectors/`): one file per signal group. A collector
  is a small object — `name`, `version`, `description`, `collect()` — with no
  base class and no shared mutable state.
- **Registry** (`src/registry.ts`): name → factory map. Factories, not
  instances, so every `collect()` call starts from fresh collector state.
- **Executor** (`src/executor.ts`): the only place that understands timeouts
  and failure mapping. `runCollector` never rejects; every outcome becomes a
  `SignalResult` with an honest status.

### `@verityjs/assessment`

- **Rules** (`src/rules/`): pure functions over the finished signal list.
  A rule returns a `FindingDraft` (explanation, evidence, limitations) or
  `null`. Severity and code live on the rule, not in the draft, so findings
  stay consistent.
- **Evaluator** (`src/evaluator.ts`): runs rules in order, stamps findings,
  sums severity weights into a clamped 0–100 score, derives the level from
  configurable thresholds.

### `@verityjs/transport`

- **Client** (`src/client.ts`): serialise → size check → fetch with a
  per-attempt deadline → retry only transient failures. Caller-visible
  outcomes are a `TransportResult`, not exceptions, except for invalid
  options which fail fast before any request exists.

### `@verityjs/browser`

- **Config** (`src/config.ts`): validation and defaults. Unknown collector
  names and out-of-range values throw `VerityConfigError` at construction.
- **Verity** (`src/verity.ts`): orchestration only. It knows nothing about
  how individual collectors or rules work.
- **Report** (`src/report.ts`): the public schema. `SCHEMA_VERSION` bumps
  whenever this shape changes.

## Design rules

1. **No side effects at import time.** Modules must be importable in Node
   for tests. Every browser global is reached through `getNavigator()`,
   `getWindow()`, `getDocument()`, `getScreen()` and only inside `collect()`.
2. **No third-party runtime dependencies.** CI verifies this from package
   metadata and by scanning built bundles for foreign imports.
3. **Failures are data.** A collector that crashes, times out, or is refused
   produces a `SignalResult` describing that outcome. The report is the error
   channel; `collect()` does not reject for per-signal problems.
4. **Missing is not false.** `unsupported`, `unavailable`, `denied`,
   `timeout`, and `error` are distinct from `success` with a `false` value,
   and from each other.
5. **Bounded everything.** Deadlines, retry counts, payload size, and rule
   scores all have explicit limits. There are no background timers or queues.
6. **Untrusted in, untrusted out.** Signals are client claims. The SDK
   normalises them defensively (malformed results become `error` results)
   and the docs repeat that servers must validate and distrust them.

## Extension points

- **Custom collectors**: implement `SignalCollector` and register a factory
  on a `CollectorRegistry`, then pass it to `new Verity(config, registry)`.
- **Custom rules**: implement `AssessmentRule` and supply
  `assessment.rules` in config (replaces the built-in set).
- **Custom severity weights / thresholds**: `assessment.severityWeights` and
  `assessment.thresholds`.

## What is deliberately absent

- No fingerprinting or ID generation of any kind.
- No automatic upload, beacon scheduling, or queue persistence.
- No canvas/WebGL/audio/font probing — high-entropy outputs are out of scope.
- No monkey-patching, no attempt to evade privacy protections.
