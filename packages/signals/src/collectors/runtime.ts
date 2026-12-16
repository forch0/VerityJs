import { getDocument, getNavigator, getWindow } from "../contracts/environment";
import { failureResult, successResult, nowMs } from "../contracts/results";
import type { CollectorContext, SignalCollector, SignalResult } from "../contracts/types";

export interface RuntimeSignalValue {
  /**
   * Whether the page runs in a secure context (HTTPS or a potentially
   * trustworthy origin). Many APIs are only exposed in secure contexts, so
   * this explains clusters of "unsupported" results elsewhere.
   */
  isSecureContext: boolean;
  /** document.visibilityState at collection time; null when unavailable. */
  visibilityState: string | null;
  /** navigator.onLine — the browser's connectivity claim, not a probe. */
  onLine: boolean | null;
  /** Whether cross-origin isolation is active. */
  crossOriginIsolated: boolean;
  /** Built-in PDF viewer claim; null when the property does not exist. */
  pdfViewerEnabled: boolean | null;
}

export function createRuntimeCollector(): SignalCollector<RuntimeSignalValue> {
  return {
    name: "runtime",
    version: "1.0.0",
    description:
      "Secure-context status, document visibility, and environment flags that explain other signals' availability.",
    async collect(_context: CollectorContext): Promise<SignalResult<RuntimeSignalValue>> {
      const started = nowMs();
      const win = getWindow();
      if (!win) {
        return failureResult(this.name, "unsupported", started, "ERR_UNSUPPORTED");
      }
      const nav = getNavigator();
      const doc = getDocument();
      return successResult<RuntimeSignalValue>(
        this.name,
        {
          isSecureContext: win.isSecureContext === true,
          visibilityState: doc ? doc.visibilityState : null,
          onLine: typeof nav?.onLine === "boolean" ? nav.onLine : null,
          crossOriginIsolated: win.crossOriginIsolated === true,
          pdfViewerEnabled:
            nav && "pdfViewerEnabled" in nav ? Boolean((nav as Navigator).pdfViewerEnabled) : null,
        },
        started,
      );
    },
  };
}
