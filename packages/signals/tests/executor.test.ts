import { describe, expect, it } from "vitest";
import { runCollector, runCollectors } from "../src/executor";
import { successResult, nowMs } from "../src/contracts/results";
import type { SignalCollector, SignalResult } from "../src/contracts/types";

/** A promise that never settles and holds no timer — tests deadline handling. */
function never<T>(): Promise<T> {
  return new Promise<T>((resolve) => {
    void resolve;
  });
}

function namedError(name: string): Error {
  return Object.assign(new Error("boom"), { name });
}

function stubCollector(
  impl: () => Promise<SignalResult> | SignalResult,
  name = "stub",
): SignalCollector {
  return {
    name,
    version: "0.0.0",
    description: "test stub",
    collect: async () => impl(),
  };
}

describe("runCollector", () => {
  it("passes through a successful result", async () => {
    const collector = stubCollector(() => successResult("stub", { a: 1 }, nowMs()));
    const result = await runCollector(collector, { timeoutMs: 500 });
    expect(result.status).toBe("success");
    expect(result.value).toEqual({ a: 1 });
    expect(result.name).toBe("stub");
    expect(typeof result.collectedAt).toBe("string");
    expect(result.durationMs).toBeGreaterThanOrEqual(0);
  });

  it("maps SecurityError to denied", async () => {
    const collector = stubCollector(() => {
      throw namedError("SecurityError");
    });
    const result = await runCollector(collector, { timeoutMs: 500 });
    expect(result.status).toBe("denied");
    expect(result.errorCode).toBe("ERR_DENIED");
  });

  it("maps NotAllowedError to denied", async () => {
    const collector = stubCollector(() => {
      throw namedError("NotAllowedError");
    });
    const result = await runCollector(collector, { timeoutMs: 500 });
    expect(result.status).toBe("denied");
  });

  it("maps NotSupportedError to unsupported", async () => {
    const collector = stubCollector(() => {
      throw namedError("NotSupportedError");
    });
    const result = await runCollector(collector, { timeoutMs: 500 });
    expect(result.status).toBe("unsupported");
    expect(result.errorCode).toBe("ERR_UNSUPPORTED");
  });

  it("maps unexpected throws to error with a stable code", async () => {
    const collector = stubCollector(() => {
      throw new Error("sensitive internal detail");
    });
    const result = await runCollector(collector, { timeoutMs: 500 });
    expect(result.status).toBe("error");
    expect(result.errorCode).toBe("ERR_INTERNAL");
    // Raw exception text must not leak into the report.
    expect(JSON.stringify(result)).not.toContain("sensitive internal detail");
  });

  it("reports a collector that never settles as timeout", async () => {
    const collector = stubCollector(() => never<SignalResult>());
    const result = await runCollector(collector, { timeoutMs: 30 });
    expect(result.status).toBe("timeout");
    expect(result.errorCode).toBe("ERR_TIMEOUT");
  });

  it("reports a malformed result as error", async () => {
    const collector = stubCollector(() => ({ nope: true }) as unknown as SignalResult);
    const result = await runCollector(collector, { timeoutMs: 500 });
    expect(result.status).toBe("error");
    expect(result.errorCode).toBe("ERR_MALFORMED");
  });

  it("rejects non-serialisable success values", async () => {
    const circular: Record<string, unknown> = {};
    circular.self = circular;
    const collector = stubCollector(() => successResult("stub", circular, nowMs()));
    const result = await runCollector(collector, { timeoutMs: 500 });
    expect(result.status).toBe("error");
    expect(result.errorCode).toBe("ERR_MALFORMED");
  });

  it("aborts on an outer signal", async () => {
    const controller = new AbortController();
    const collector = stubCollector(() => never<SignalResult>());
    const pending = runCollector(collector, { timeoutMs: 10_000, signal: controller.signal });
    controller.abort();
    const result = await pending;
    expect(result.status).toBe("timeout");
  });
});

describe("runCollectors", () => {
  it("isolates failures: one bad collector does not affect the others", async () => {
    const good = stubCollector(() => successResult("good", true, nowMs()), "good");
    const bad = stubCollector(() => {
      throw new Error("x");
    }, "bad");
    const results = await runCollectors([good, bad], {
      collectionTimeoutMs: 1000,
      perCollectorTimeoutMs: 500,
    });
    expect(results).toHaveLength(2);
    expect(results.find((r) => r.name === "good")?.status).toBe("success");
    expect(results.find((r) => r.name === "bad")?.status).toBe("error");
  });

  it("enforces the overall deadline on slow collectors", async () => {
    const slow = stubCollector(() => never<SignalResult>());
    const started = Date.now();
    const results = await runCollectors([slow], {
      collectionTimeoutMs: 40,
      perCollectorTimeoutMs: 10_000,
    });
    expect(Date.now() - started).toBeLessThan(2000);
    expect(results[0]?.status).toBe("timeout");
  });
});
