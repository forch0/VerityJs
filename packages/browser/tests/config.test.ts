import { describe, expect, it } from "vitest";
import { Verity, VerityConfigError } from "../src/index";

describe("config validation", () => {
  it("accepts no config and applies documented defaults", () => {
    const verity = new Verity();
    const { collectors } = verity.config;
    expect(collectors["storage"]).toBe(false); // opt-in
    expect(collectors["browser"]).toBe(true);
    expect(collectors["display"]).toBe(true);
    expect(collectors["capabilities"]).toBe(true);
    expect(collectors["locale"]).toBe(true);
    expect(collectors["runtime"]).toBe(true);
    expect(verity.config.collectionTimeoutMs).toBe(2000);
    expect(verity.config.perCollectorTimeoutMs).toBe(1000);
  });

  it("rejects unknown collector names", () => {
    expect(() => new Verity({ collectors: { telescope: true } })).toThrow(VerityConfigError);
    expect(() => new Verity({ collectors: { telescope: true } })).toThrow(/Unknown collector/);
  });

  it("rejects non-boolean collector flags", () => {
    expect(() => new Verity({ collectors: { browser: "yes" as unknown as boolean } })).toThrow(
      VerityConfigError,
    );
  });

  it("rejects invalid timeouts", () => {
    expect(() => new Verity({ collectionTimeoutMs: -5 })).toThrow(VerityConfigError);
    expect(() => new Verity({ collectionTimeoutMs: Number.NaN })).toThrow(VerityConfigError);
    expect(() => new Verity({ collectionTimeoutMs: 999_999_999 })).toThrow(VerityConfigError);
    expect(() => new Verity({ perCollectorTimeoutMs: 0 })).toThrow(VerityConfigError);
  });

  it("rejects non-object config", () => {
    expect(() => new Verity(42 as unknown as undefined)).toThrow(VerityConfigError);
  });

  it("rejects a malformed assessment option", () => {
    expect(() => new Verity({ assessment: "yes" as unknown as boolean })).toThrow(
      VerityConfigError,
    );
  });

  it("returns a copy of resolved config so callers cannot mutate state", () => {
    const verity = new Verity({ collectors: { display: false } });
    const snapshot = verity.config;
    snapshot.collectors["browser"] = false;
    expect(verity.config.collectors["browser"]).toBe(true);
  });
});
