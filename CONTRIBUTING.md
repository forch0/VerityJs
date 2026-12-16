# Contributing

Thanks for taking a look. This project keeps a high bar for correctness and
an explicit privacy boundary, so please read this before opening a PR.

## Setup

```bash
pnpm install
pnpm build
pnpm test
```

Node 20+ and pnpm 9 are required. `pnpm test:browser` additionally needs
`pnpm exec playwright install`.

## The short version of the rules

- The published runtime has **zero dependencies** and zero import-time
  side effects.
- Collection is explicit; transmission is explicit. Nothing happens
  automatically.
- Failure statuses (`unsupported`, `unavailable`, `denied`, `timeout`,
  `error`) are distinct and must stay distinct.
- No fingerprinting, identifiers, page-content access, or high-entropy
  probing. This is non-negotiable.
- Client data is untrusted; the assessment score is an aid, not a verdict.

The full rules agents and humans both follow are in `AGENTS.md`.

## Making changes

- New collector or rule → follow `docs/contributing.md`, which covers
  conventions, defaults, docs, and tests.
- Every PR runs lint, typecheck, tests, build, a dependency audit, a
  bundle-size report, and the three-engine Playwright matrix.
- Update `CHANGELOG.md` under Unreleased, and the data dictionary whenever
  collected fields change.

## Reporting issues

Browser-difference reports are especially welcome. Include the browser and
version, the `SignalResult` that looked wrong, and what you expected.
