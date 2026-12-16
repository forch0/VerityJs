import { getWindow, isDeniedError } from "../contracts/environment";
import { failureResult, successResult, nowMs } from "../contracts/results";
import type { CollectorContext, SignalCollector, SignalResult } from "../contracts/types";

export type StorageAvailability = "available" | "unavailable" | "denied";

export interface StorageSignalValue {
  /** Result of a write-and-remove probe against a throwaway key. */
  localStorage: StorageAvailability;
  sessionStorage: StorageAvailability;
  /** Presence of the IndexedDB interface. No database is opened. */
  indexedDB: boolean;
}

const PROBE_KEY = "__verityjs_probe__";

/**
 * Non-destructive probe: writes one byte-sized value to a namespaced
 * throwaway key and removes it immediately. Reading `window.localStorage`
 * itself can throw SecurityError in restricted contexts, so property access
 * is inside the try.
 */
function probeWebStorage(getStorage: () => Storage | undefined): StorageAvailability {
  try {
    const storage = getStorage();
    if (storage === undefined || storage === null) {
      return "unavailable";
    }
    storage.setItem(PROBE_KEY, "1");
    storage.removeItem(PROBE_KEY);
    return "available";
  } catch (error) {
    return isDeniedError(error) ? "denied" : "unavailable";
  }
}

export function createStorageCollector(): SignalCollector<StorageSignalValue> {
  return {
    name: "storage",
    version: "1.0.0",
    description:
      "Whether local/session storage and IndexedDB can be used. Opt-in and non-destructive; uses a write-and-remove probe on a throwaway key.",
    async collect(_context: CollectorContext): Promise<SignalResult<StorageSignalValue>> {
      const started = nowMs();
      const win = getWindow();
      if (!win) {
        return failureResult(this.name, "unsupported", started, "ERR_UNSUPPORTED");
      }
      return successResult<StorageSignalValue>(
        this.name,
        {
          localStorage: probeWebStorage(() => win.localStorage),
          sessionStorage: probeWebStorage(() => win.sessionStorage),
          indexedDB: "indexedDB" in win && win.indexedDB !== null,
        },
        started,
      );
    },
  };
}
