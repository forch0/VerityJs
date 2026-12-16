# Testing strategy

The tests exist to prove three claims the library makes: collection is safe,
statuses are honest, and delivery is bounded. Different test layers cover
different claims.

## Layers

### Unit tests (Vitest, `packages/*/tests/`)

Run in Node with stubbed browser globals (`vi.stubGlobal`). They cover:

- **Each collector's success path** — correct fields, correct types.
- **Unsupported paths** — the required globals absent → `unsupported`, never
  a crash, never a fake `false`.
- **Denied paths** — `SecurityError`-style throws → `denied`.
- **Rejected promises and thrown errors** — mapped to `error` /
  `ERR_INTERNAL`, with raw exception text kept out of the result.
- **Timeouts** — a collector that never settles → `timeout` inside its
  deadline.
- **Malformed results** — bad status or unserialisable value → `error` /
  `ERR_MALFORMED`.
- **Config validation** — unknown collectors, bad types, out-of-range
  timeouts all throw `VerityConfigError`.
- **Assessment rules** — each rule fires on its condition, stays silent on
  missing data, and every finding carries code, severity, category,
  evidence, and limitations.
- **Transport** — success, retryable vs non-retryable statuses, retry caps,
  payload limits, timeout, caller abort — all against a mocked `fetch`.

### Integration tests (`packages/browser/tests/verity.test.ts`)

Drive `Verity` end to end: construction (no side effects), `collect()`
across a fully stubbed environment and across a bare one, disabled-collector
accounting, failure isolation with a custom registry, assessment attachment,
and `send()` against mocked `fetch`.

### Browser tests (Playwright, `tests/browser/`)

Load the **built** bundle in real Chromium, Firefox, and WebKit and assert
_status semantics_, not identical values — engines legitimately differ:

- Enabled collectors return one of the six valid statuses.
- The report shape matches the schema.
- Disabled collectors are skipped and recorded.
- A report is JSON-serialisable.

Environment-fixture cases (restricted storage, insecure context) run where
the engine supports the fixture; where it cannot be induced reliably they
stay covered by unit tests.

## CI pipeline

Every pull request runs, in order: install with `--frozen-lockfile` →
format check → lint → typecheck → unit/integration tests → build →
runtime-dependency audit → bundle-size report → Playwright matrix.

## Rules for writing tests

- Assert statuses and structure across browsers; assert exact values only
  in unit tests where globals are fully stubbed.
- A test for a failure path must check the `errorCode`, not just the status.
- No test may depend on wall-clock timing beyond "the deadline was
  respected"; use small configured timeouts, not sleeps.
- New collectors and rules ship with tests in the same change — see the
  definition of done in `AGENTS.md`.
