import { afterEach, describe, expect, it, vi } from "vitest";
import { sendReport, TransportError } from "../src/index";

const report = { schemaVersion: "1.0.0", signals: [] };

function mockFetch(impl: (url: unknown, init: RequestInit) => Promise<unknown>) {
  const spy = vi.fn(impl);
  vi.stubGlobal("fetch", spy);
  return spy;
}

function okResponse(status = 200) {
  return { ok: true, status } as Response;
}

function errorResponse(status: number) {
  return { ok: false, status } as Response;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("sendReport validation", () => {
  it("rejects an empty endpoint before any request", async () => {
    const spy = mockFetch(async () => okResponse());
    await expect(sendReport(report, { endpoint: "  " })).rejects.toThrow(TransportError);
    await expect(sendReport(report, { endpoint: "  " })).rejects.toMatchObject({
      code: "INVALID_ENDPOINT",
    });
    expect(spy).not.toHaveBeenCalled();
  });

  it("rejects oversized payloads before any request", async () => {
    const spy = mockFetch(async () => okResponse());
    const big = { data: "x".repeat(10_000) };
    await expect(sendReport(big, { endpoint: "/api", maxPayloadBytes: 100 })).rejects.toMatchObject(
      { code: "PAYLOAD_TOO_LARGE" },
    );
    expect(spy).not.toHaveBeenCalled();
  });

  it("rejects non-serialisable payloads", async () => {
    mockFetch(async () => okResponse());
    const circular: Record<string, unknown> = {};
    circular.self = circular;
    await expect(sendReport(circular, { endpoint: "/api" })).rejects.toMatchObject({
      code: "SERIALIZATION_FAILED",
    });
  });

  it("throws UNSUPPORTED when fetch does not exist", async () => {
    vi.stubGlobal("fetch", undefined);
    await expect(sendReport(report, { endpoint: "/api" })).rejects.toMatchObject({
      code: "UNSUPPORTED",
    });
  });
});

describe("sendReport delivery", () => {
  it("delivers on the first attempt and posts JSON", async () => {
    const spy = mockFetch(async () => okResponse(200));
    const result = await sendReport(report, { endpoint: "/api/reports" });
    expect(result.delivered).toBe(true);
    expect(result.status).toBe(200);
    expect(result.attempts).toBe(1);
    const [, init] = spy.mock.calls[0]! as [string, RequestInit];
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body as string)).toEqual(report);
    expect((init.headers as Record<string, string>)["content-type"]).toBe("application/json");
  });

  it("retries 5xx then reports HTTP_ERROR when retries are exhausted", async () => {
    const spy = mockFetch(async () => errorResponse(503));
    const result = await sendReport(report, {
      endpoint: "/api",
      retries: 2,
      retryDelayMs: 1,
    });
    expect(result.delivered).toBe(false);
    expect(result.errorCode).toBe("HTTP_ERROR");
    expect(result.status).toBe(503);
    expect(result.attempts).toBe(3);
    expect(spy).toHaveBeenCalledTimes(3);
  });

  it("does not retry a plain 4xx", async () => {
    const spy = mockFetch(async () => errorResponse(400));
    const result = await sendReport(report, { endpoint: "/api", retries: 3, retryDelayMs: 1 });
    expect(result.delivered).toBe(false);
    expect(result.attempts).toBe(1);
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it("retries 429", async () => {
    const spy = mockFetch(async () => errorResponse(429));
    const result = await sendReport(report, { endpoint: "/api", retries: 1, retryDelayMs: 1 });
    expect(result.attempts).toBe(2);
    expect(spy).toHaveBeenCalledTimes(2);
  });

  it("retries network errors and succeeds if one lands", async () => {
    let calls = 0;
    const spy = mockFetch(async () => {
      calls += 1;
      if (calls === 1) throw new TypeError("network down");
      return okResponse(202);
    });
    const result = await sendReport(report, { endpoint: "/api", retries: 1, retryDelayMs: 1 });
    expect(result.delivered).toBe(true);
    expect(result.attempts).toBe(2);
    expect(spy).toHaveBeenCalledTimes(2);
  });

  it("reports NETWORK_ERROR after exhausting retries", async () => {
    mockFetch(async () => {
      throw new TypeError("offline");
    });
    const result = await sendReport(report, { endpoint: "/api", retries: 1, retryDelayMs: 1 });
    expect(result.delivered).toBe(false);
    expect(result.errorCode).toBe("NETWORK_ERROR");
    expect(result.attempts).toBe(2);
  });

  it("caps retries at 3", async () => {
    const spy = mockFetch(async () => errorResponse(500));
    const result = await sendReport(report, { endpoint: "/api", retries: 99, retryDelayMs: 1 });
    expect(result.attempts).toBe(4);
    expect(spy).toHaveBeenCalledTimes(4);
  });

  it("returns ABORTED when the caller cancels", async () => {
    const controller = new AbortController();
    controller.abort();
    const result = await sendReport(report, {
      endpoint: "/api",
      signal: controller.signal,
    });
    expect(result.delivered).toBe(false);
    expect(result.errorCode).toBe("ABORTED");
  });

  it("times out slow requests and reports TIMEOUT", async () => {
    vi.useFakeTimers();
    mockFetch((_url: unknown, init: RequestInit) => {
      return new Promise((_resolve, reject) => {
        init.signal?.addEventListener("abort", () =>
          reject(Object.assign(new Error("aborted"), { name: "AbortError" })),
        );
      });
    });
    const pending = sendReport(report, { endpoint: "/api", timeoutMs: 50, retries: 0 });
    await vi.advanceTimersByTimeAsync(60);
    const result = await pending;
    expect(result.delivered).toBe(false);
    expect(result.errorCode).toBe("TIMEOUT");
  });
});
