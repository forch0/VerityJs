import { afterEach, describe, expect, it, vi } from "vitest";
import { Verity } from "../src/index";
import { CollectorRegistry, successResult, nowMs } from "@verityjs/signals";
import type { SignalCollector } from "@verityjs/signals";

afterEach(() => {
  vi.unstubAllGlobals();
});

function stubBrowserEnvironment() {
  vi.stubGlobal("navigator", {
    userAgent: "Mozilla/5.0 Chrome/131.0.0.0 Safari/537.36",
    language: "en-GB",
    languages: ["en-GB", "en"],
    maxTouchPoints: 0,
    cookieEnabled: true,
    onLine: true,
  });
  vi.stubGlobal("window", {
    isSecureContext: true,
    crossOriginIsolated: false,
    devicePixelRatio: 1,
    innerWidth: 1024,
    innerHeight: 768,
  });
  vi.stubGlobal("screen", {
    width: 1920,
    height: 1080,
    availWidth: 1920,
    availHeight: 1040,
    colorDepth: 24,
  });
  vi.stubGlobal("document", { visibilityState: "visible" });
}

/** A promise that never settles and holds no timer — tests deadline handling. */
function never<T>(): Promise<T> {
  return new Promise<T>((resolve) => {
    void resolve;
  });
}

function fixtureCollector(name: string, impl: () => unknown): SignalCollector {
  return {
    name,
    version: "0.0.0",
    description: "fixture",
    collect: async () => {
      await impl();
      return successResult(name, { ok: true }, nowMs());
    },
  };
}

describe("Verity.collect", () => {
  it("produces a valid report in an environment without browser APIs", async () => {
    vi.stubGlobal("window", undefined);
    vi.stubGlobal("screen", undefined);
    vi.stubGlobal("document", undefined);
    const report = await new Verity().collect();
    expect(report.schemaVersion).toBe("1.0.0");
    expect(report.sdkVersion).toBe("0.1.0");
    expect(report.generatedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(report.collection.skippedCollectors).toEqual(["storage"]);
    expect(report.collection.durationMs).toBeGreaterThanOrEqual(0);
    // In Node: window/screen/document are absent → those collectors report
    // unsupported rather than crashing.
    const byName = new Map(report.signals.map((s) => [s.name, s]));
    expect(byName.get("display")?.status).toBe("unsupported");
    expect(byName.get("runtime")?.status).toBe("unsupported");
    // Every result is JSON-serialisable.
    expect(() => JSON.stringify(report)).not.toThrow();
  });

  it("collects signals in a stubbed browser environment", async () => {
    stubBrowserEnvironment();
    const report = await new Verity().collect();
    const byName = new Map(report.signals.map((s) => [s.name, s]));
    expect(byName.get("browser")?.status).toBe("success");
    expect((byName.get("browser")?.value as { browserFamily: string }).browserFamily).toBe(
      "chrome",
    );
    expect(byName.get("display")?.status).toBe("success");
    expect(byName.get("runtime")?.status).toBe("success");
    expect(report.collection.skipped).toBe(1);
    // Default assessment is attached and reports a clean bill.
    expect(report.assessment).toBeDefined();
    expect(report.assessment?.level).toBe("low");
  });

  it("records disabled collectors as skipped without executing them", async () => {
    const report = await new Verity({ collectors: { display: false, locale: false } }).collect();
    expect(report.collection.skippedCollectors.sort()).toEqual(["display", "locale", "storage"]);
    expect(report.signals.some((s) => s.name === "display")).toBe(false);
  });

  it("omits the assessment when disabled", async () => {
    const report = await new Verity({ assessment: false }).collect();
    expect(report.assessment).toBeUndefined();
  });

  it("isolates a failing custom collector from the rest of the report", async () => {
    const registry = new CollectorRegistry();
    registry
      .register("good", () => fixtureCollector("good", () => undefined))
      .register("bad", () =>
        fixtureCollector("bad", () => {
          throw new Error("kaboom");
        }),
      )
      .register("slow", () => fixtureCollector("slow", () => never()));
    const report = await new Verity({ perCollectorTimeoutMs: 30 }, registry).collect();
    const byName = new Map(report.signals.map((s) => [s.name, s]));
    expect(byName.get("good")?.status).toBe("success");
    expect(byName.get("bad")?.status).toBe("error");
    expect(byName.get("slow")?.status).toBe("timeout");
    expect(report.collection.failed).toBe(2);
    expect(report.collection.completed).toBe(1);
  });
});

describe("Verity.assess", () => {
  it("re-evaluates an existing report", async () => {
    stubBrowserEnvironment();
    vi.stubGlobal("window", { isSecureContext: false });
    const report = await new Verity({ collectors: { browser: false } }).collect();
    const again = new Verity().assess(report);
    expect(again.rulesetVersion).toBeTruthy();
    expect(again.findings.some((f) => f.code === "INSECURE_CONTEXT")).toBe(true);
  });
});

describe("Verity.send", () => {
  it("posts the report to the configured endpoint only when invoked", async () => {
    const spy = vi.fn(async () => ({ ok: true, status: 204 }) as Response);
    vi.stubGlobal("fetch", spy);
    const verity = new Verity();
    const report = await verity.collect();
    expect(spy).not.toHaveBeenCalled(); // collect() never transmits
    const result = await verity.send(report, { endpoint: "/api/reports" });
    expect(result.delivered).toBe(true);
    expect(result.status).toBe(204);
    expect(spy).toHaveBeenCalledTimes(1);
  });
});
