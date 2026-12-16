/**
 * Core contracts shared by all signal collectors.
 *
 * The status vocabulary is deliberately wider than "worked / failed" so that a
 * consumer can distinguish a real negative answer (`success` with a `false`
 * value) from a check that could not be performed at all.
 */

export type CollectionStatus =
  "success" | "unsupported" | "unavailable" | "denied" | "timeout" | "error";

/**
 * Stable machine-readable error codes. Raw browser exception messages are
 * never surfaced in reports; they vary between engines and can leak
 * environment details.
 */
export type SignalErrorCode =
  | "ERR_UNSUPPORTED"
  | "ERR_UNAVAILABLE"
  | "ERR_DENIED"
  | "ERR_TIMEOUT"
  | "ERR_ABORTED"
  | "ERR_MALFORMED"
  | "ERR_INTERNAL";

export interface SignalResult<T = unknown> {
  /** Identifier of the collector that produced this result. */
  name: string;
  status: CollectionStatus;
  /** Present only when `status` is "success". May legitimately be `false`. */
  value?: T;
  /** ISO 8601 timestamp of when collection finished. */
  collectedAt: string;
  /** Wall-clock time spent inside this collector, in milliseconds. */
  durationMs: number;
  errorCode?: SignalErrorCode | string;
}

/**
 * Context handed to a collector at execution time.
 */
export interface CollectorContext {
  /**
   * Fires when this collector's deadline is reached or the surrounding
   * collection is cancelled. Collectors that call abortable browser APIs
   * should pass it through.
   */
  signal: AbortSignal;
  /** Milliseconds this collector may still use when it was invoked. */
  timeoutMs: number;
}

export interface SignalCollector<T = unknown> {
  /** Stable identifier, e.g. "browser". Used in config and reports. */
  readonly name: string;
  /** Collector implementation version, independent of the package version. */
  readonly version: string;
  /** One-line description of what is collected and why. */
  readonly description: string;
  collect(context: CollectorContext): Promise<SignalResult<T>>;
}
