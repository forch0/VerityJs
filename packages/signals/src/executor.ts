import { errorName, isDeniedError, isUnsupportedError } from "./contracts/environment";
import { failureResult, isValidStatus, nowMs } from "./contracts/results";
import type { CollectorContext, SignalCollector, SignalResult } from "./contracts/types";

class CollectorTimeoutError extends Error {
  override readonly name = "CollectorTimeoutError";
}

export interface RunCollectorOptions {
  /** Milliseconds this collector may use before it is reported as "timeout". */
  timeoutMs: number;
  /** Outer cancellation (e.g. the overall collection deadline). */
  signal?: AbortSignal;
}

export interface RunCollectorsOptions {
  /** Deadline for the whole batch, in milliseconds. */
  collectionTimeoutMs: number;
  /** Per-collector deadline, in milliseconds. */
  perCollectorTimeoutMs: number;
  /** Outer cancellation. */
  signal?: AbortSignal;
}

/**
 * Runs one collector with failure isolation and a bounded deadline.
 *
 * Never rejects. Every outcome — success, missing API, denial, timeout,
 * crash, or a malformed result — becomes a `SignalResult` with the matching
 * status. Raw browser exception messages are deliberately dropped; only
 * stable error codes surface in reports.
 */
export async function runCollector<T>(
  collector: SignalCollector<T>,
  options: RunCollectorOptions,
): Promise<SignalResult> {
  const name = collector.name;
  const started = nowMs();
  const controller = new AbortController();

  let timer: ReturnType<typeof setTimeout> | undefined;
  let onOuterAbort: (() => void) | undefined;
  const cancel = new Promise<never>((_resolve, reject) => {
    const fire = () => {
      controller.abort();
      reject(new CollectorTimeoutError());
    };
    if (options.signal?.aborted) {
      fire();
      return;
    }
    onOuterAbort = fire;
    options.signal?.addEventListener("abort", fire, { once: true });
    timer = setTimeout(fire, Math.max(1, options.timeoutMs));
  });
  // Swallow the rejection on this subscription so a late timeout does not
  // surface as an unhandled rejection after collect() already settled.
  cancel.catch(() => undefined);

  try {
    const context: CollectorContext = {
      signal: controller.signal,
      timeoutMs: options.timeoutMs,
    };
    const raw = await Promise.race([collector.collect(context), cancel]);
    return normalizeResult(name, raw, started);
  } catch (error) {
    if (
      error instanceof CollectorTimeoutError ||
      controller.signal.aborted ||
      options.signal?.aborted ||
      errorName(error) === "AbortError"
    ) {
      return failureResult(name, "timeout", started, "ERR_TIMEOUT");
    }
    if (isDeniedError(error)) {
      return failureResult(name, "denied", started, "ERR_DENIED");
    }
    if (isUnsupportedError(error)) {
      return failureResult(name, "unsupported", started, "ERR_UNSUPPORTED");
    }
    return failureResult(name, "error", started, "ERR_INTERNAL");
  } finally {
    if (timer !== undefined) clearTimeout(timer);
    if (onOuterAbort && options.signal) {
      options.signal.removeEventListener("abort", onOuterAbort);
    }
  }
}

/**
 * Runs a set of collectors concurrently under two deadlines: a per-collector
 * limit and an overall collection deadline. Collectors that outlive the
 * overall deadline are reported as "timeout"; the batch itself always
 * resolves. All timers are cleared before this function returns.
 */
export async function runCollectors(
  collectors: readonly SignalCollector[],
  options: RunCollectorsOptions,
): Promise<SignalResult[]> {
  const deadline = nowMs() + options.collectionTimeoutMs;
  const controller = new AbortController();

  let timer: ReturnType<typeof setTimeout> | undefined;
  const onOuterAbort = () => controller.abort();
  try {
    if (options.signal?.aborted) {
      controller.abort();
    } else {
      options.signal?.addEventListener("abort", onOuterAbort, { once: true });
      timer = setTimeout(() => controller.abort(), options.collectionTimeoutMs);
    }
    return await Promise.all(
      collectors.map((collector) => {
        const remaining = Math.max(1, deadline - nowMs());
        return runCollector(collector, {
          timeoutMs: Math.min(options.perCollectorTimeoutMs, remaining),
          signal: controller.signal,
        });
      }),
    );
  } finally {
    if (timer !== undefined) clearTimeout(timer);
    options.signal?.removeEventListener("abort", onOuterAbort);
  }
}

/**
 * Defensive normalisation of whatever a collector returned. A collector is
 * application-extensible code; its output is checked against the contract
 * before it enters a report.
 */
function normalizeResult(name: string, raw: unknown, started: number): SignalResult {
  if (raw === null || typeof raw !== "object" || !isValidStatus((raw as SignalResult).status)) {
    return failureResult(name, "error", started, "ERR_MALFORMED");
  }
  const result = raw as SignalResult;
  if (result.status === "success") {
    try {
      JSON.stringify(result.value);
    } catch {
      return failureResult(name, "error", started, "ERR_MALFORMED");
    }
  }
  const duration =
    typeof result.durationMs === "number" && result.durationMs >= 0
      ? result.durationMs
      : nowMs() - started;
  return {
    ...result,
    name,
    collectedAt:
      typeof result.collectedAt === "string" ? result.collectedAt : new Date().toISOString(),
    durationMs: duration,
  };
}
