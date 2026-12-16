# Threat model

This document names the risks VerityJS is designed around, and the ones it
deliberately leaves to the integrating application.

## Trust boundary

**Everything in a `VerityReport` is untrusted client input.** The browser is
the least trustworthy component in the system: extensions, automation
frameworks, modified builds, and determined users can all alter what the
APIs return. The SDK reports what the browser presents; the consuming
backend must:

- Validate the report against the schema before using it.
- Apply its own size and rate limits.
- Treat client values as claims, and prefer server-observed evidence
  (network behaviour, authentication events, request history) for security
  decisions.
- Never use the client-side assessment score as the sole reason to block,
  throttle, or accuse anyone.

## Enumerated risks

### 1. A malicious page misuses the SDK

**Risk:** An attacker running their own page imports VerityJS to learn which
signals reveal their automation tooling, or crafts convincing reports.

**Position:** Accepted, and largely unfixable from inside the library —
client code is inspectable by definition. Mitigation is on the server:
reports are claims, and VerityJS makes no anti-tampering promises. The SDK
reduces collateral damage by collecting a small, documented set of signals
and exposing a transparent API.

### 2. An integration enables more collection than intended

**Risk:** A developer copies config that turns on collectors they did not
review, or configures transport to an endpoint they do not control.

**Mitigations:** Collectors are individually switched; `storage` defaults
off; every signal is documented in `privacy-and-data-dictionary.md`;
transport requires an explicit endpoint on every call and has no default
destination; the report itself is inspectable JSON the integrator can read
before sending.

### 3. A collector returns malformed or unexpected values

**Risk:** A custom collector, a browser bug, or a hostile page environment
produces a result that violates the contract — a missing status, a cyclic
value, a wrong name.

**Mitigations:** The executor normalises every result: invalid status or a
non-serialisable value becomes `status: "error"` with `ERR_MALFORMED`;
`name`, `collectedAt`, and `durationMs` are re-derived when absent.
Malformed output can poison at most its own result.

### 4. A report is modified before reaching the backend

**Risk:** A client edits fields between `collect()` and delivery, or tampers
with the body in transit.

**Position:** Accepted by design — there is no integrity mechanism that runs
entirely client-side against a hostile client. HTTPS protects the channel,
not the source. Backends should corroborate important claims with
server-observed evidence and should not trust any single field.

### 5. A backend treats client data as trusted evidence

**Risk:** The most common real-world misuse: a server blocks users on a
client-reported score or signal.

**Mitigations:** Documentation states the rule repeatedly; finding objects
carry a `limitations` field that travels with them into the report; the
score is described in code comments and the README as a prioritisation aid,
not a verdict. This risk cannot be eliminated by the SDK — it is a property
of the consumer — so the library makes the honest interpretation the
convenient one.

### 6. A browser update changes API behaviour

**Risk:** An engine removes, restricts, or renames an API and a collector
that assumed its presence misbehaves.

**Mitigations:** Collectors check presence before use and map failures to
statuses rather than crashing; the Playwright suite runs on Chromium,
Firefox, and WebKit in CI so engine drift surfaces as test failures;
per-engine differences are documented in `signal-catalog.md`.

### 7. A dependency or build change introduces unexpected runtime code

**Risk:** A supply-chain compromise or a careless `npm install` adds runtime
code to a library whose value proposition includes being dependency-free.

**Mitigations:** Zero runtime dependencies is enforced, not assumed:
`pnpm check:deps` inspects every package's `dependencies` and scans built
bundles for foreign imports; CI runs it on every change; the lockfile is
enforced in CI (`--frozen-lockfile`); published packages ship only `dist/`.

## Out of scope

- Detecting or resisting a fully controlled client environment (headless
  automation, patched engines). Nothing client-side can reliably do this,
  and pretending otherwise would be dishonest.
- Consent management. VerityJS gives integrators the control and the
  documentation; consent UX and legal notices are the application's job.
- Server-side storage, retention enforcement, and access control for
  reports once delivered.
