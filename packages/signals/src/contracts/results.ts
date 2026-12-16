import type { CollectionStatus, SignalErrorCode, SignalResult } from "./types";

const VALID_STATUSES: ReadonlySet<CollectionStatus> = new Set([
  "success",
  "unsupported",
  "unavailable",
  "denied",
  "timeout",
  "error",
]);

export function isValidStatus(status: unknown): status is CollectionStatus {
  return typeof status === "string" && VALID_STATUSES.has(status as CollectionStatus);
}

export function successResult<T>(name: string, value: T, startedAt: number): SignalResult<T> {
  return {
    name,
    status: "success",
    value,
    collectedAt: new Date().toISOString(),
    durationMs: elapsed(startedAt),
  };
}

export function failureResult(
  name: string,
  status: Exclude<CollectionStatus, "success">,
  startedAt: number,
  errorCode: SignalErrorCode,
): SignalResult<never> {
  return {
    name,
    status,
    collectedAt: new Date().toISOString(),
    durationMs: elapsed(startedAt),
    errorCode,
  };
}

function elapsed(startedAt: number): number {
  const delta = nowMs() - startedAt;
  return delta >= 0 ? delta : 0;
}

/** Millisecond clock. Uses performance.now when present, Date.now otherwise. */
export function nowMs(): number {
  const perf = (globalThis as { performance?: { now?: () => number } }).performance;
  return typeof perf?.now === "function" ? perf.now() : Date.now();
}
