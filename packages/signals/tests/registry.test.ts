import { describe, expect, it } from "vitest";
import {
  CollectorRegistry,
  createDefaultRegistry,
  BUILT_IN_COLLECTOR_NAMES,
} from "../src/registry";

describe("createDefaultRegistry", () => {
  it("registers all built-in collectors", () => {
    const registry = createDefaultRegistry();
    for (const name of BUILT_IN_COLLECTOR_NAMES) {
      expect(registry.has(name)).toBe(true);
      expect(registry.create(name)?.name).toBe(name);
    }
  });
});

describe("CollectorRegistry", () => {
  it("supports custom collector registration", () => {
    const registry = new CollectorRegistry();
    registry.register("custom", () => ({
      name: "custom",
      version: "1.0.0",
      description: "test",
      collect: async () => ({
        name: "custom",
        status: "success",
        value: 42,
        collectedAt: new Date().toISOString(),
        durationMs: 0,
      }),
    }));
    expect(registry.names()).toEqual(["custom"]);
    const collector = registry.create("custom");
    expect(collector).toBeDefined();
  });

  it("returns undefined for unknown names", () => {
    const registry = createDefaultRegistry();
    expect(registry.create("does-not-exist")).toBeUndefined();
  });
});
