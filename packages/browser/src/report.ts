import type { Assessment } from "@verityjs/assessment";
import type { SignalResult } from "@verityjs/signals";

/**
 * The top-level object produced by `Verity.collect()`. JSON-serialisable;
 * `schemaVersion` changes when this shape does.
 */
export interface VerityReport {
  schemaVersion: string;
  sdkVersion: string;
  /** ISO 8601 timestamp of when `collect()` finished. */
  generatedAt: string;
  collection: {
    durationMs: number;
    /**
     * Collectors that ran to completion — any status other than `error`
     * or `timeout`, including `unsupported`, `unavailable`, and `denied`,
     * which are normal outcomes of running in restricted environments.
     */
    completed: number;
    /** Collectors that ended with status `error` or `timeout`. */
    failed: number;
    /** Collectors disabled by configuration and never executed. */
    skipped: number;
    skippedCollectors: string[];
  };
  signals: SignalResult[];
  /** Present when assessment is enabled in configuration. */
  assessment?: Assessment;
}
