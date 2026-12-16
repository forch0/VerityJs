# Signal catalogue

Reference for the built-in collectors: what each returns, the statuses it can
produce, and known engine differences.

Status vocabulary used below:

| Status        | Meaning                                                           |
| ------------- | ----------------------------------------------------------------- |
| `success`     | Ran and `value` contains real data (which may itself be `false`). |
| `unsupported` | The required API does not exist in this environment.              |
| `unavailable` | The API exists but could not be used.                             |
| `denied`      | Browser or user refused access (e.g. `SecurityError`).            |
| `timeout`     | Did not finish inside its deadline.                               |
| `error`       | Unexpected failure; see `errorCode`.                              |

## browser

`navigator`-derived metadata. Always synchronous and fast.

**Value**

```ts
{
  userAgent: string;
  browserFamily: "chrome" | "edge" | "firefox" | "safari" | "other";
  browserVersion: string | null;
  languages: string[];
}
```

**Statuses:** `success`, `unsupported` (no `navigator`/`userAgent`).

**Engine notes:**

- Firefox freezes parts of the user agent when `privacy.resistFingerprinting`
  is on; family still parses, the rest may be generic.
- Chromium on iOS reports `CriOS`; it parses as `chrome`.
- Any unrecognised string yields `browserFamily: "other"` — treat as "could
  not derive", not "exotic browser".

## display

Screen and viewport geometry.

**Value**

```ts
{
  screenWidth: number;
  screenHeight: number;
  availWidth: number;
  availHeight: number;
  colorDepth: number;
  pixelRatio: number;
  viewportWidth: number;
  viewportHeight: number;
}
```

**Statuses:** `success`, `unsupported` (no `window`/`screen`).

**Engine notes:**

- Values are CSS pixels, and `pixelRatio` tracks browser zoom.
- Under fingerprinting resistance, some engines round or spoof these; the
  values remain whatever the browser reports — VerityJS does not second-guess
  them.

## capabilities

Presence booleans for APIs and touch.

**Value**

```ts
{
  touchPoints: number;
  touchSupported: boolean;
  cookiesEnabled: boolean;
  api: {
    serviceWorker: boolean;
    geolocation: boolean;
    permissions: boolean;
    notifications: boolean;
    webGL: boolean;
    webAssembly: boolean;
    workers: boolean;
    webSocket: boolean;
    webCrypto: boolean;
    credentials: boolean;
    publicKeyCredential: boolean;
  }
}
```

**Statuses:** `success`, `unsupported` (no `window` and no `navigator`).

**Engine notes:**

- `webCrypto` presence ≠ usable: in insecure contexts `crypto.subtle` is
  absent even when `crypto` exists.
- `permissions` exists on Chromium/Firefox; WebKit exposes it inconsistently.
- Presence says nothing about permission state. `geolocation: true` means the
  interface exists, not that the user granted anything.

## locale

Language and environment-resolved locale.

**Value**

```ts
{
  language: string | null;
  languages: string[];
  locale: string | null;
  timeZone: string | null;
}
```

**Statuses:** `success`, `unsupported` (neither `navigator` nor
`Intl.DateTimeFormat`).

**Engine notes:**

- `timeZone` comes from `Intl` — the environment's setting, not the UA
  string — so it survives UA spoofing but follows OS configuration.
- Some locked-down builds omit `languages`; the field falls back to `[]`.

## runtime

Context flags that explain the rest of the report.

**Value**

```ts
{
  isSecureContext: boolean;
  visibilityState: string | null;
  onLine: boolean | null;
  crossOriginIsolated: boolean;
  pdfViewerEnabled: boolean | null;
}
```

**Statuses:** `success`, `unsupported` (no `window`).

**Engine notes:**

- `pdfViewerEnabled` does not exist on all engines; absence reports `null`,
  not `false`.
- `onLine` is implemented loosely everywhere — Firefox reports `false` in
  some offline-LAN setups, Chromium is optimistic.
- `isSecureContext: false` on plain-HTTP deployments explains clusters of
  `unsupported` results from other collectors; the assessment engine flags
  it via `INSECURE_CONTEXT`.

## storage (opt-in)

Storage availability via a non-destructive probe. Disabled by default.

**Value**

```ts
{
  localStorage: "available" | "unavailable" | "denied";
  sessionStorage: "available" | "unavailable" | "denied";
  indexedDB: boolean;
}
```

**Statuses:** `success`, `unsupported` (no `window`). Per-item states inside
`value` carry the `available`/`unavailable`/`denied` distinction, so the
signal can succeed while reporting denied storage.

**Engine notes:**

- Safari private browsing historically throws `QuotaExceededError` on write —
  that maps to `unavailable`, while `SecurityError` maps to `denied`.
- The probe key `__verityjs_probe__` is written and removed synchronously;
  nothing persists.
- `indexedDB` is presence-only. Real availability requires opening a
  database, which VerityJS deliberately does not do.
