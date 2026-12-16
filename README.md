# VerityJS

VerityJS is a TypeScript library that reads information about the browser
environment your app is running in — which APIs exist, what language and time
zone the browser uses, whether storage works, whether the page is in a secure
context — and returns it all as one structured report.

It has no dependencies. It uses only browser APIs that already exist in the
page. Nothing happens when you import it; collection starts when you call
`collect()`.

## What it does

- **Collects browser signals.** Six built-in collectors: browser info,
  display, capabilities, locale, runtime context, and storage (off by
  default). You pick which ones run.
- **Reports honest results.** Each collector returns a status —
  `success`, `unsupported`, `unavailable`, `denied`, `timeout`, or `error` —
  so a missing API is never confused with a `false` answer.
- **Fails safely.** One collector crashing or timing out doesn't stop the
  rest, and the whole run has a deadline you set.
- **Explains its assessments.** An optional ruleset produces findings that
  name the rule, the evidence used, and what the finding does _not_ prove.
- **Sends reports only when asked.** `send()` posts a report to an endpoint
  you choose, with a timeout, a size limit, and bounded retries. There is no
  hidden endpoint and nothing is sent automatically.

## When it helps

The individual checks this library makes are not hard to write — every app
already has a few of them scattered around. The value is having them behave
the same way, in one typed report, with documented limits. Concretely:

- **Shipping a feature only where it can work.** Your app wants service
  workers or WebCrypto, and you show the feature only when the browser
  actually exposes it. One `collect()` replaces a pile of `if ("x" in
navigator)` checks spread across the codebase — and tells a blocked API
  apart from one that was never there.
- **Figuring out why the app breaks for one user.** Support adds a "send
  diagnostics" button. The report comes back: plain HTTP deployment,
  `isSecureContext: false`, so the API your code calls was never exposed by
  the browser. The fix is HTTPS — found in minutes instead of a week of
  guessing.
- **Attaching environment context to error reports.** Your error tracker
  catches a failure in production. The report next to it shows the client
  was an embedded webview missing half the usual API surface — the bug
  isn't your code, it's an environment you never planned for.
- **Degrading gracefully in locked-down browsers.** Enterprise or
  privacy-hardened browsers block storage and cookies by policy. Checking
  at startup lets you show a working read-only mode instead of crashing on
  the first `localStorage.setItem`.
- **Knowing when a browser update changes the ground under you.** The same
  report runs in CI against real Chromium, Firefox, and WebKit, so an
  engine update that removes or restricts an API shows up as a test
  failure, not a production incident.

If your app never asks "does this browser support X" or "why doesn't it
work for this user", you do not need this — that is a legitimate answer,
and most apps genuinely do not.

## Who gets the most out of it

- **Support and diagnostics flows.** A "send diagnostics" button backed by
  a structured report ends the "which browser are you on, did you try
  another one" phone tag — the data you need is the data users least able
  to answer for themselves.
- **Frontend engineers gating features on capabilities.** Passkeys,
  WebCrypto, service workers, embedded webviews — anything that silently
  fails in some environments. The `unsupported` vs `denied` vs
  `unavailable` distinction is exactly the part hand-rolled checks get
  wrong.
- **Platform teams at larger companies.** One typed, tested contract
  instead of fifteen ad-hoc checks copied across the codebase — worth it
  once the duplication actually hurts.
- **Security reviewers and QA — supplementary.** Environment context on
  session reviews and bug reports is useful, but it is one data point
  among many. Nobody's security posture or test coverage hinges on it.

## A scenario, start to finish

You are rolling out passkey sign-in. Passkeys (WebAuthn) only work in
secure contexts and need the `PublicKeyCredential` API — an embedded
webview inside another app, or a plain-HTTP build of your site, will fail
halfway through the ceremony with an error users cannot act on.

So you check the environment before showing the button:

```ts
import { Verity } from "@verityjs/browser";
import type { CapabilitiesSignalValue, RuntimeSignalValue } from "@verityjs/browser";

const report = await new Verity().collect();

const runtime = report.signals.find((s) => s.name === "runtime")?.value as
  RuntimeSignalValue | undefined;
const capabilities = report.signals.find((s) => s.name === "capabilities")?.value as
  CapabilitiesSignalValue | undefined;

const passkeyReady =
  runtime?.isSecureContext === true && capabilities?.api.publicKeyCredential === true;

if (passkeyReady) {
  showPasskeyButton();
} else {
  showPasswordSignIn(); // working fallback instead of a cryptic failure
}
```

For a user inside a corporate webview served over HTTP, the report explains
exactly why the button was not shown:

```json
{
  "signals": [
    {
      "name": "runtime",
      "status": "success",
      "value": { "isSecureContext": false, "visibilityState": "visible" }
    },
    {
      "name": "capabilities",
      "status": "success",
      "value": { "api": { "publicKeyCredential": false, "serviceWorker": false } }
    }
  ],
  "assessment": {
    "score": 10,
    "level": "low",
    "findings": [
      {
        "code": "INSECURE_CONTEXT",
        "explanation": "The page is not in a secure context. Browsers restrict APIs such as service workers, geolocation, and crypto outside secure contexts, so parts of the environment could not be inspected.",
        "limitations": "Serving over HTTP is common in local development, intranets, and legacy deployments. This describes the deployment context, not the visitor."
      }
    ]
  }
}
```

The user gets password sign-in and never hits the broken passkey flow. And
when your backend reviews the report, the `limitations` field on the
finding keeps anyone from misreading it — an insecure context is a
deployment fact, not a red flag about the person.

## What it does not do

- No fingerprinting or device identification — no canvas, WebGL, fonts, or
  hardware probing.
- No tracking, no persistent identifiers, no reading of page content, form
  fields, keystrokes, or history.
- No claims about whether a visitor is human, honest, or risky. The report
  describes a browser environment; it is not a verdict, and the assessment
  score is a sorting aid, not a fraud probability.
- No working around privacy protections. If a browser blocks an API, the
  report says so.

## Install

```bash
npm install @verityjs/browser
```

## Use

```ts
import { Verity } from "@verityjs/browser";

const verity = new Verity();

const report = await verity.collect();
console.log(report.signals);

// Optional: deliver it to your own endpoint
const result = await verity.send(report, { endpoint: "/api/browser-reports" });
```

Configuring which collectors run and how long collection may take:

```ts
const verity = new Verity({
  collectors: { storage: true }, // everything else keeps its default
  collectionTimeoutMs: 1500,
});
```

Configuration options, the full report shape, every collected field, and the
status vocabulary are documented in the links below.

## Documentation

- [docs/signal-catalog.md](docs/signal-catalog.md) — what each collector
  returns and known differences between browsers
- [docs/privacy-and-data-dictionary.md](docs/privacy-and-data-dictionary.md) —
  every field, its purpose, and its privacy notes
- [docs/architecture.md](docs/architecture.md) — how the packages fit
  together and the rules the design follows
- [docs/threat-model.md](docs/threat-model.md) — what the SDK does and does
  not protect against; required reading before trusting a report on a server
- [docs/testing-strategy.md](docs/testing-strategy.md) — how the test suites
  are organised
- [examples/vanilla](examples/vanilla) — a working demo page

One rule worth repeating: **everything in a report is a claim made by the
client.** Servers should validate it and prefer evidence they can observe
themselves.

## Developing

Node 20+ and pnpm 9 (`npm install -g pnpm`).

```bash
pnpm install      # install dev dependencies
pnpm build        # build all packages
pnpm test         # unit and integration tests
pnpm test:browser # real-browser tests (needs: pnpm exec playwright install)
```

To run the demo locally:

```bash
pnpm build
pnpm --filter @verityjs/example-vanilla start   # http://localhost:8080
```

Contributions are welcome — see [CONTRIBUTING.md](CONTRIBUTING.md). Releases
are tracked in [CHANGELOG.md](CHANGELOG.md).

## License

MIT — see [LICENSE](LICENSE).
