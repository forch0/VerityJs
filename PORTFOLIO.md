# VerityJS — Portfolio

**One-liner:** A dependency-free TypeScript SDK that reads browser environment
signals, turns them into a structured report, and delivers it reliably — built
like a real open-source library, not a demo.

**Repository:** https://github.com/forch0/VerityJs
**Status:** v0.1.0 released · CI green on all three browser engines
**License:** MIT

---

## The problem it solves

Web apps constantly need to know things about the browser they run in — does
this API exist, is the page in a secure context, will storage work, what
language and time zone is configured. Every team writes these checks by hand,
scattered through the codebase, and gets them subtly wrong: a blocked API
reported as `false`, a missing API treated as an error, one bad check crashing
the rest.

VerityJS puts that work behind one typed interface with honest failure
semantics, explainable rules, and explicit privacy boundaries.

## Who it helps

- **Support and diagnostics workflows** — a structured environment report
  ends the "which browser, did you try another" phone tag; the data users
  can't answer for themselves is exactly the data support needs.
- **Frontend engineers gating features on capabilities** — passkeys,
  WebCrypto, service workers, embedded webviews; the
  `unsupported`/`denied`/`unavailable` distinction is what hand-rolled
  checks get wrong.
- **Platform teams** — one typed, tested contract instead of scattered
  ad-hoc checks across a codebase.
- **Security reviewers and QA (supplementary)** — useful environment
  context on session reviews and bug reports, but deliberately one data
  point among many, not a verdict.

## What it does

- **Six signal collectors** (browser, display, capabilities, locale, runtime,
  opt-in storage) that report `success`, `unsupported`, `unavailable`,
  `denied`, `timeout`, or `error` — a missing API is never confused with a
  `false` answer.
- **An explainable assessment layer**: named rules produce findings that carry
  their own evidence and a `limitations` field stating what they do _not_
  prove.
- **Opt-in transport**: reports go to an endpoint the integrator chooses, with
  per-attempt timeouts, capped retries, and a payload size limit.
- **Zero runtime dependencies**, verified by a CI audit that scans both
  package metadata and the built bundles for foreign imports.

## Why it stands out

- **It is honest about its limits.** The report schema distinguishes five
  kinds of "couldn't check" from a real result. Most libraries in this space
  flatten those into a boolean.
- **Privacy is enforced in code, not just docs.** No fingerprinting vectors
  (canvas, WebGL, fonts), no auto-transmission, storage access is opt-in and
  non-destructive, and every collected field has a written entry in a data
  dictionary.
- **The trust model is explicit.** The threat model states plainly that all
  client-reported data is untrusted — the SDK is designed so its output can
  never be honestly read as a verdict about a person.
- **Failure is a first-class output.** Per-collector deadlines, result
  normalisation (malformed results become `ERR_MALFORMED`), and stable error
  codes instead of raw browser exception text.

## Numbers and evidence

- **4 packages** in a pnpm workspace: `browser`, `signals`, `assessment`,
  `transport`
- **~14 kB gzip** total across all four built bundles (`pnpm report:size`)
- **69 unit/integration tests** (Vitest) + **cross-engine suite** running the
  built bundle in real Chromium, Firefox, and WebKit (Playwright)
- **CI pipeline**: format → lint → typecheck → tests → build → dependency
  audit → bundle-size report → three-engine browser matrix
- **TypeScript strict mode** including `exactOptionalPropertyTypes` and
  `verbatimModuleSyntax`
- **Full docs set**: architecture, signal catalogue, per-field data
  dictionary, threat model, testing strategy

## Architecture

```
@verityjs/browser     public API: Verity class, config, report assembly
   ├── @verityjs/signals      collector contracts + registry + safe executor
   ├── @verityjs/assessment   rules engine (findings carry evidence + limits)
   └── @verityjs/transport    bounded fetch client (timeout/retry/size cap)
```

Design rules enforced throughout: no import-time side effects, no unbounded
timers or queues, no third-party runtime code, every global access behind a
checked helper.

## Engineering process

- Specification-driven: built from a written product spec with acceptance
  criteria per requirement (`docs/verityjs_product.md`).
- AI-assisted development harness in the repo: `AGENTS.md` rules, agent
  skills, review checklists, task template, and a learning log — agent output
  is never accepted without tests and human review.
- Every feature ships with its tests, docs updates, and a changelog entry.

## CV bullet

> Designed and built VerityJS, a dependency-free TypeScript browser
> environment SDK with modular signal collectors, explainable assessment
> rules, and bounded telemetry; enforced zero-runtime-dependency and privacy
> constraints in CI, and validated behaviour across Chromium, Firefox, and
> WebKit with a Playwright test matrix.

## Talking points for interviews

- Why a `status` field instead of booleans — five failure modes need
  different handling downstream
- How failure isolation works — per-collector deadlines inside an overall
  deadline, results normalised defensively
- Why findings carry a `limitations` field — keeping assessments honest
- Why zero dependencies matters — auditability and a small trust surface,
  verified mechanically in CI
- What was deliberately left out — fingerprinting, auto-upload, verdicts —
  and why scope refusal is a feature

## Try it

```bash
git clone https://github.com/forch0/VerityJs && cd VerityJs
pnpm install && pnpm build && pnpm test
pnpm --filter @verityjs/example-vanilla start   # demo at localhost:8080
```
