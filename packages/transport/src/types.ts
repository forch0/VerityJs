/**
 * Stable error codes surfaced by the transport layer. Configuration mistakes
 * throw `TransportError`; delivery failures come back inside
 * `TransportResult` as an `errorCode` instead of an exception.
 */
export type TransportErrorCode =
  | "INVALID_ENDPOINT"
  | "PAYLOAD_TOO_LARGE"
  | "UNSUPPORTED"
  | "SERIALIZATION_FAILED"
  | "TIMEOUT"
  | "NETWORK_ERROR"
  | "HTTP_ERROR"
  | "ABORTED";

/** Thrown only for caller errors detected before any request is attempted. */
export class TransportError extends Error {
  readonly code: TransportErrorCode;
  constructor(code: TransportErrorCode, message: string) {
    super(message);
    this.name = "TransportError";
    this.code = code;
  }
}

export interface TransportOptions {
  /**
   * Application-controlled destination — a path like
   * "/api/browser-reports" or an absolute URL. No default exists and no
   * third-party endpoint is ever contacted.
   */
  endpoint: string;
  /** HTTP method. Defaults to "POST". */
  method?: string;
  headers?: Record<string, string>;
  /** Per-attempt deadline in milliseconds. Defaults to 3000. */
  timeoutMs?: number;
  /**
   * Extra attempts after the first failure. Defaults to 1, capped at 3, so
   * at most 4 requests are ever made per call.
   */
  retries?: number;
  /**
   * Base delay between attempts in milliseconds. The actual wait grows
   * linearly (`retryDelayMs * attempt`). Defaults to 250.
   */
  retryDelayMs?: number;
  /**
   * Serialised payload ceiling in bytes. Oversized reports are rejected
   * before any request is made. Defaults to 65536 (64 KiB).
   */
  maxPayloadBytes?: number;
  /** Caller-provided cancellation. */
  signal?: AbortSignal;
}

export interface TransportResult {
  delivered: boolean;
  /** HTTP status when a response was received. */
  status?: number;
  /** Requests actually made. */
  attempts: number;
  durationMs: number;
  errorCode?: TransportErrorCode;
}
