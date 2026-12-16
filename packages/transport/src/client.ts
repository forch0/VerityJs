import { TransportError } from "./types";
import type { TransportErrorCode, TransportOptions, TransportResult } from "./types";

const DEFAULT_TIMEOUT_MS = 3000;
const DEFAULT_RETRIES = 1;
const MAX_RETRIES = 3;
const DEFAULT_RETRY_DELAY_MS = 250;
const DEFAULT_MAX_PAYLOAD_BYTES = 65536;

interface ResolvedOptions {
  endpoint: string;
  method: string;
  headers: Record<string, string>;
  timeoutMs: number;
  maxAttempts: number;
  retryDelayMs: number;
  signal?: AbortSignal;
}

function resolveOptions(options: TransportOptions): ResolvedOptions {
  if (options === null || typeof options !== "object") {
    throw new TransportError("INVALID_ENDPOINT", "Transport options are required.");
  }
  const endpoint = typeof options.endpoint === "string" ? options.endpoint.trim() : "";
  if (endpoint === "") {
    throw new TransportError("INVALID_ENDPOINT", "An endpoint is required to send a report.");
  }
  const retries =
    typeof options.retries === "number" && Number.isFinite(options.retries)
      ? Math.min(MAX_RETRIES, Math.max(0, Math.floor(options.retries)))
      : DEFAULT_RETRIES;
  return {
    endpoint,
    method: typeof options.method === "string" ? options.method : "POST",
    headers: { "content-type": "application/json", ...(options.headers ?? {}) },
    timeoutMs:
      typeof options.timeoutMs === "number" && options.timeoutMs > 0
        ? options.timeoutMs
        : DEFAULT_TIMEOUT_MS,
    maxAttempts: 1 + retries,
    retryDelayMs:
      typeof options.retryDelayMs === "number" && options.retryDelayMs >= 0
        ? options.retryDelayMs
        : DEFAULT_RETRY_DELAY_MS,
    ...(options.signal !== undefined ? { signal: options.signal } : {}),
  };
}

function serialize(payload: unknown, maxPayloadBytes: number): string {
  let body: string;
  try {
    body = JSON.stringify(payload);
  } catch {
    throw new TransportError("SERIALIZATION_FAILED", "Report could not be serialised to JSON.");
  }
  const bytes = new TextEncoder().encode(body).length;
  if (bytes > maxPayloadBytes) {
    throw new TransportError(
      "PAYLOAD_TOO_LARGE",
      `Report is ${bytes} bytes, above the ${maxPayloadBytes}-byte limit.`,
    );
  }
  return body;
}

/** Statuses and failure kinds that may resolve on a later attempt. */
function isRetryableStatus(status: number): boolean {
  return status === 429 || status >= 500;
}

function isRetryableError(code: TransportErrorCode): boolean {
  return code === "TIMEOUT" || code === "NETWORK_ERROR";
}

interface AttemptOutcome {
  status?: number;
  errorCode: TransportErrorCode;
}

async function attempt(
  resolved: ResolvedOptions,
  body: string,
): Promise<AttemptOutcome | { ok: true; status: number }> {
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, resolved.timeoutMs);
  const onCallerAbort = () => controller.abort();
  if (resolved.signal?.aborted) {
    controller.abort();
  } else {
    resolved.signal?.addEventListener("abort", onCallerAbort, { once: true });
  }

  try {
    const response = await fetch(resolved.endpoint, {
      method: resolved.method,
      headers: resolved.headers,
      body,
      signal: controller.signal,
      credentials: "same-origin",
      redirect: "follow",
    });
    if (response.ok) {
      return { ok: true, status: response.status };
    }
    return { status: response.status, errorCode: "HTTP_ERROR" };
  } catch (error) {
    if (resolved.signal?.aborted) {
      return { errorCode: "ABORTED" };
    }
    if (
      timedOut ||
      (error !== null &&
        typeof error === "object" &&
        (error as { name?: string }).name === "TimeoutError")
    ) {
      return { errorCode: "TIMEOUT" };
    }
    return { errorCode: "NETWORK_ERROR" };
  } finally {
    clearTimeout(timer);
    resolved.signal?.removeEventListener("abort", onCallerAbort);
  }
}

function wait(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    const done = () => {
      clearTimeout(timer);
      signal?.removeEventListener("abort", done);
      resolve();
    };
    if (signal?.aborted) {
      resolve();
      return;
    }
    const timer = setTimeout(done, ms);
    signal?.addEventListener("abort", done, { once: true });
  });
}

/**
 * Delivers a serialised report to an application-controlled endpoint.
 *
 * - Validation failures (empty endpoint, oversized payload, no fetch
 *   implementation) throw `TransportError` before any request is made.
 * - Delivery failures return a `TransportResult`; this function does not
 *   throw for network, timeout, or HTTP error responses.
 * - Retries happen only for outcomes that can plausibly be transient:
 *   network errors, timeouts, HTTP 429, and HTTP 5xx.
 */
export async function sendReport(
  payload: unknown,
  options: TransportOptions,
): Promise<TransportResult> {
  if (typeof fetch !== "function") {
    throw new TransportError("UNSUPPORTED", "fetch is not available in this environment.");
  }
  const resolved = resolveOptions(options);
  const body = serialize(payload, options.maxPayloadBytes ?? DEFAULT_MAX_PAYLOAD_BYTES);
  const started = Date.now();

  let outcome: AttemptOutcome = { errorCode: "NETWORK_ERROR" };
  let attempts = 0;
  for (let i = 0; i < resolved.maxAttempts; i += 1) {
    if (resolved.signal?.aborted) {
      outcome = { errorCode: "ABORTED" };
      break;
    }
    attempts += 1;
    const result = await attempt(resolved, body);
    if ("ok" in result) {
      return {
        delivered: true,
        status: result.status,
        attempts,
        durationMs: Date.now() - started,
      };
    }
    outcome = result;
    const retryable =
      outcome.status !== undefined
        ? isRetryableStatus(outcome.status)
        : isRetryableError(outcome.errorCode);
    if (!retryable || attempts >= resolved.maxAttempts) break;
    await wait(resolved.retryDelayMs * attempts, resolved.signal);
  }

  const final: TransportResult = {
    delivered: false,
    attempts,
    durationMs: Date.now() - started,
    errorCode: outcome.errorCode,
  };
  if (outcome.status !== undefined) {
    final.status = outcome.status;
  }
  return final;
}
