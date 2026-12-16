import { afterEach, describe, expect, it, vi } from "vitest";
import { createBrowserCollector, parseUserAgent } from "../src/collectors/browser";
import { createCapabilitiesCollector } from "../src/collectors/capabilities";
import { createDisplayCollector } from "../src/collectors/display";
import { createLocaleCollector } from "../src/collectors/locale";
import { createRuntimeCollector } from "../src/collectors/runtime";
import { createStorageCollector } from "../src/collectors/storage";
import type { BrowserSignalValue } from "../src/collectors/browser";
import type { CapabilitiesSignalValue } from "../src/collectors/capabilities";
import type { DisplaySignalValue } from "../src/collectors/display";
import type { LocaleSignalValue } from "../src/collectors/locale";
import type { RuntimeSignalValue } from "../src/collectors/runtime";
import type { StorageSignalValue } from "../src/collectors/storage";
import type { CollectorContext } from "../src/contracts/types";

const context: CollectorContext = {
  signal: new AbortController().signal,
  timeoutMs: 1000,
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("parseUserAgent", () => {
  const cases: [string, string, string | null][] = [
    [
      "Mozilla/5.0 (Windows NT 10.0) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36",
      "chrome",
      "131.0.0.0",
    ],
    [
      "Mozilla/5.0 (Windows NT 10.0) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0",
      "edge",
      "131.0.0.0",
    ],
    ["Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0", "firefox", "133.0"],
    [
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_1) AppleWebKit/605.1.15 Version/17.1 Safari/605.1.15",
      "safari",
      "17.1",
    ],
    ["SomeCustomAgent/1.0", "other", null],
  ];
  it.each(cases)("parses %s", (ua, family, version) => {
    const parsed = parseUserAgent(ua);
    expect(parsed.family).toBe(family);
    expect(parsed.version).toBe(version);
  });
});

describe("browser collector", () => {
  it("collects family, version, and languages from navigator", async () => {
    vi.stubGlobal("navigator", {
      userAgent: "Mozilla/5.0 Firefox/133.0",
      language: "en-GB",
      languages: ["en-GB", "en"],
    });
    const result = await createBrowserCollector().collect(context);
    expect(result.status).toBe("success");
    const value = result.value as BrowserSignalValue;
    expect(value.browserFamily).toBe("firefox");
    expect(value.languages).toEqual(["en-GB", "en"]);
  });

  it("reports unsupported when navigator has no userAgent", async () => {
    vi.stubGlobal("navigator", {});
    const result = await createBrowserCollector().collect(context);
    expect(result.status).toBe("unsupported");
    expect(result.errorCode).toBe("ERR_UNSUPPORTED");
  });
});

describe("display collector", () => {
  it("reports unsupported without window/screen globals", async () => {
    const result = await createDisplayCollector().collect(context);
    expect(result.status).toBe("unsupported");
  });

  it("collects geometry when globals exist", async () => {
    vi.stubGlobal("window", { devicePixelRatio: 2, innerWidth: 1280, innerHeight: 720 });
    vi.stubGlobal("screen", {
      width: 1920,
      height: 1080,
      availWidth: 1920,
      availHeight: 1040,
      colorDepth: 24,
    });
    const result = await createDisplayCollector().collect(context);
    expect(result.status).toBe("success");
    const value = result.value as DisplaySignalValue;
    expect(value.screenWidth).toBe(1920);
    expect(value.pixelRatio).toBe(2);
    expect(value.viewportWidth).toBe(1280);
  });
});

describe("capabilities collector", () => {
  it("reports unsupported when neither window nor navigator exists", async () => {
    vi.stubGlobal("navigator", undefined);
    const result = await createCapabilitiesCollector().collect(context);
    expect(result.status).toBe("unsupported");
  });

  it("reports presence booleans without invoking APIs", async () => {
    vi.stubGlobal("navigator", {
      maxTouchPoints: 5,
      cookieEnabled: true,
      serviceWorker: {},
      geolocation: {},
    });
    vi.stubGlobal("window", {});
    vi.stubGlobal("Worker", Object);
    vi.stubGlobal("WebSocket", Object);
    const result = await createCapabilitiesCollector().collect(context);
    expect(result.status).toBe("success");
    const value = result.value as CapabilitiesSignalValue;
    expect(value.touchPoints).toBe(5);
    expect(value.touchSupported).toBe(true);
    expect(value.cookiesEnabled).toBe(true);
    expect(value.api.serviceWorker).toBe(true);
    expect(value.api.geolocation).toBe(true);
    expect(value.api.notifications).toBe(false);
    expect(value.api.workers).toBe(true);
  });
});

describe("locale collector", () => {
  it("resolves language and time zone", async () => {
    vi.stubGlobal("navigator", { language: "en-GB", languages: ["en-GB"] });
    const result = await createLocaleCollector().collect(context);
    expect(result.status).toBe("success");
    const value = result.value as LocaleSignalValue;
    expect(value.language).toBe("en-GB");
    // Intl exists in Node; the resolved time zone reflects the environment.
    expect(typeof value.timeZone).toBe("string");
  });
});

describe("runtime collector", () => {
  it("reports unsupported without window", async () => {
    const result = await createRuntimeCollector().collect(context);
    expect(result.status).toBe("unsupported");
  });

  it("collects context flags", async () => {
    vi.stubGlobal("window", { isSecureContext: true, crossOriginIsolated: false });
    vi.stubGlobal("document", { visibilityState: "visible" });
    vi.stubGlobal("navigator", { onLine: true, pdfViewerEnabled: true });
    const result = await createRuntimeCollector().collect(context);
    expect(result.status).toBe("success");
    const value = result.value as RuntimeSignalValue;
    expect(value.isSecureContext).toBe(true);
    expect(value.visibilityState).toBe("visible");
    expect(value.onLine).toBe(true);
    expect(value.pdfViewerEnabled).toBe(true);
  });
});

describe("storage collector", () => {
  it("reports unsupported without window", async () => {
    const result = await createStorageCollector().collect(context);
    expect(result.status).toBe("unsupported");
  });

  it("reports available storage after a successful probe", async () => {
    const store = new Map<string, string>();
    const fakeStorage = {
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
    };
    vi.stubGlobal("window", {
      localStorage: fakeStorage,
      sessionStorage: fakeStorage,
      indexedDB: {},
    });
    const result = await createStorageCollector().collect(context);
    expect(result.status).toBe("success");
    const value = result.value as StorageSignalValue;
    expect(value.localStorage).toBe("available");
    expect(value.sessionStorage).toBe("available");
    expect(value.indexedDB).toBe(true);
    // The probe must not leave data behind.
    expect(store.size).toBe(0);
  });

  it("reports denied when the browser throws SecurityError", async () => {
    const denied = {
      setItem: () => {
        throw Object.assign(new Error("denied"), { name: "SecurityError" });
      },
      removeItem: () => undefined,
    };
    vi.stubGlobal("window", { localStorage: denied, sessionStorage: null });
    const result = await createStorageCollector().collect(context);
    expect(result.status).toBe("success");
    const value = result.value as StorageSignalValue;
    expect(value.localStorage).toBe("denied");
    expect(value.sessionStorage).toBe("unavailable");
    expect(value.indexedDB).toBe(false);
  });
});
