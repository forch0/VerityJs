# Privacy and data dictionary

This file is the inventory of everything VerityJS can collect. Every field has
an entry stating what it is, why it exists, how it is obtained, whether it is
optional, whether it leaves the device by default, its limitations, and its
privacy considerations.

Two facts apply to every entry below:

- **Nothing is transmitted by default.** "Transmitted" below means "included
  in a report if the application chooses to send one." A report only travels
  when the integrating application calls `send()` with its own endpoint.
- **Everything is a client claim.** A determined client can lie about any of
  these values. They describe what the browser presents, not what is true.

Retention recommendation for all signals: keep reports for the shortest
period that serves the documented purpose, store them as opaque diagnostic
records, and do not use any field — alone or in combination — as a stable
identifier for a person or device.

---

## Signal: `browser`

Collector default: **enabled**.

### `userAgent`

- **Type:** string
- **Purpose:** Lets an application make coarse decisions (e.g. which code
  path to ship) and gives support teams the client's self-reported agent.
- **Method:** `navigator.userAgent`
- **Optional:** No (within this collector)
- **Limitations:** Trivially spoofed; browsers freeze or reduce portions of
  it over time.
- **Privacy:** One of the more identifying single fields. Do not combine it
  with other data to build identifiers; that is out of scope for VerityJS.

### `browserFamily`

- **Type:** `"chrome" | "edge" | "firefox" | "safari" | "other"`
- **Purpose:** Coarse engine family for capability and compatibility logic.
- **Method:** Parsed from `userAgent`.
- **Optional:** No
- **Limitations:** Derived from a spoofable string; `"other"` means "not
  recognised", not "unknown browser".
- **Privacy:** Low entropy (five values).

### `browserVersion`

- **Type:** string or null
- **Purpose:** Version-aware compatibility decisions and support triage.
- **Method:** Parsed from `userAgent`.
- **Optional:** No
- **Limitations:** May be absent or frozen.
- **Privacy:** Low-to-moderate entropy.

### `languages`

- **Type:** string[]
- **Purpose:** Content localisation and environment description.
- **Method:** `navigator.languages` (falling back to `navigator.language`).
- **Optional:** No
- **Limitations:** User-configured; may reflect preference rather than
  location.
- **Privacy:** Locale data can be identifying for rare language
  combinations; keep reports' audience small.

---

## Signal: `display`

Collector default: **enabled**. Disable it if you do not need geometry.

### `screenWidth`, `screenHeight`, `availWidth`, `availHeight`

- **Type:** number (CSS pixels)
- **Purpose:** Layout decisions, compatibility diagnostics, support triage.
- **Method:** `screen.width`/`height`/`availWidth`/`availHeight`
- **Optional:** No (within this collector)
- **Limitations:** Reflects the display, not the window; virtual machines
  and remote sessions report host or virtual values.
- **Privacy:** Mildly identifying in aggregate.

### `colorDepth`

- **Type:** number (bits per pixel)
- **Purpose:** Capability diagnostic.
- **Method:** `screen.colorDepth`
- **Optional:** No
- **Limitations:** Nearly always 24; carries little diagnostic weight.
- **Privacy:** Low entropy.

### `pixelRatio`

- **Type:** number
- **Purpose:** HiDPI layout and diagnostics.
- **Method:** `window.devicePixelRatio`
- **Optional:** No
- **Limitations:** Changes with browser zoom.
- **Privacy:** Low entropy.

### `viewportWidth`, `viewportHeight`

- **Type:** number (CSS pixels)
- **Purpose:** Actual layout space at collection time.
- **Method:** `window.innerWidth`/`innerHeight`
- **Optional:** No
- **Limitations:** A point-in-time value; resized windows change it.
- **Privacy:** Low entropy.

---

## Signal: `capabilities`

Collector default: **enabled**.

### `touchPoints`, `touchSupported`

- **Type:** number / boolean
- **Purpose:** Input capability detection for UI decisions.
- **Method:** `navigator.maxTouchPoints`; presence of `ontouchstart`.
- **Optional:** No
- **Limitations:** Reports hardware capability, not how the user is actually
  interacting right now.
- **Privacy:** Low entropy.

### `cookiesEnabled`

- **Type:** boolean
- **Purpose:** Whether the browser claims cookies can be set.
- **Method:** `navigator.cookieEnabled`
- **Optional:** No
- **Limitations:** The browser's claim, not a round-trip write test; third-
  party cookie settings are not reflected.
- **Privacy:** Low entropy.

### `api.*`

- **Type:** object of booleans — `serviceWorker`, `geolocation`,
  `permissions`, `notifications`, `webGL`, `webAssembly`, `workers`,
  `webSocket`, `webCrypto`, `credentials`, `publicKeyCredential`
- **Purpose:** Feature-availability matrix for enabling workflows.
- **Method:** Presence checks (`"x" in navigator` / global). No API is
  invoked and no permission prompt is triggered.
- **Optional:** No
- **Limitations:** Presence ≠ permission ≠ function. An API can exist and
  still be denied or broken.
- **Privacy:** Very low entropy per flag.

---

## Signal: `locale`

Collector default: **enabled**.

### `language`, `languages`, `locale`

- **Type:** string / string[] / string or null
- **Purpose:** Localisation and environment description.
- **Method:** `navigator.language(s)`; `Intl.DateTimeFormat().resolvedOptions().locale`
- **Optional:** No
- **Limitations:** User-controlled.
- **Privacy:** Can be identifying for rare locales.

### `timeZone`

- **Type:** string or null (IANA name, e.g. `"Europe/London"`)
- **Purpose:** Scheduling display, support diagnostics.
- **Method:** `Intl.DateTimeFormat().resolvedOptions().timeZone`
- **Optional:** No
- **Limitations:** Reflects the OS/browser setting; VPNs do not change it,
  but users can set it to anything.
- **Privacy:** Coarse location hint; handle accordingly.

---

## Signal: `runtime`

Collector default: **enabled**.

### `isSecureContext`

- **Type:** boolean
- **Purpose:** Explains why other APIs are absent; gates secure-only
  features.
- **Method:** `window.isSecureContext`
- **Optional:** No
- **Limitations:** Deployment fact, not a user attribute.
- **Privacy:** None significant.

### `visibilityState`

- **Type:** string or null
- **Purpose:** Whether the report was collected in a foreground tab.
- **Method:** `document.visibilityState`
- **Optional:** No
- **Limitations:** Point-in-time.
- **Privacy:** None significant.

### `onLine`

- **Type:** boolean or null
- **Purpose:** Browser's connectivity claim at collection time.
- **Method:** `navigator.onLine`
- **Optional:** No
- **Limitations:** Browsers implement this loosely; `true` does not prove
  reachability.
- **Privacy:** None significant.

### `crossOriginIsolated`, `pdfViewerEnabled`

- **Type:** boolean / boolean or null
- **Purpose:** Environment flags for feature gating and diagnostics.
- **Method:** `window.crossOriginIsolated`; `navigator.pdfViewerEnabled`
- **Optional:** No
- **Limitations:** `pdfViewerEnabled` is absent on some engines (null).
- **Privacy:** Low entropy.

---

## Signal: `storage`

Collector default: **disabled** (opt-in). The availability probe writes one
value to a throwaway key (`__verityjs_probe__`) and removes it immediately.

### `localStorage`, `sessionStorage`

- **Type:** `"available" | "unavailable" | "denied"`
- **Purpose:** Whether storage-dependent features can work.
- **Method:** Write-and-remove probe inside try/catch. `SecurityError` and
  similar map to `"denied"`.
- **Optional:** Yes — the entire collector is opt-in.
- **Limitations:** A successful probe does not guarantee quota; a denied
  result usually reflects policy, not a fault.
- **Privacy:** Low entropy.

### `indexedDB`

- **Type:** boolean
- **Purpose:** Whether the IndexedDB interface exists.
- **Method:** Presence check only; no database is opened.
- **Optional:** Yes (with the collector)
- **Limitations:** Presence does not imply open succeeds.
- **Privacy:** Low entropy.

---

## What is never collected

- Canvas, WebGL, or audio rendering output
- Installed font lists
- Hardware identifiers or serials
- Keystrokes, form contents, clipboard, browsing history, page content
- Persistent or cross-site identifiers of any kind
- Precise geolocation
