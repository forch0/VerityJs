import { getNavigator, getWindow } from "../contracts/environment";
import { failureResult, successResult, nowMs } from "../contracts/results";
import type { CollectorContext, SignalCollector, SignalResult } from "../contracts/types";

export interface CapabilitiesSignalValue {
  /** navigator.maxTouchPoints; 0 when the API or touch is absent. */
  touchPoints: number;
  /** Any claimed touch capability (maxTouchPoints > 0 or an ontouchstart handler slot). */
  touchSupported: boolean;
  /** navigator.cookieEnabled — the browser's own claim, not a round-trip test. */
  cookiesEnabled: boolean;
  /**
   * Presence checks only: `true` means the interface exists. No API is
   * invoked, no permission is requested, and no rendering surface is read.
   */
  api: {
    serviceWorker: boolean;
    geolocation: boolean;
    permissions: boolean;
    notifications: boolean;
    webGL: boolean;
    webAssembly: boolean;
    workers: boolean;
    webSocket: boolean;
    webCrypto: boolean;
    /** Credential Management API (navigator.credentials). */
    credentials: boolean;
    /** WebAuthn — needed for passkey ceremonies. */
    publicKeyCredential: boolean;
  };
}

export function createCapabilitiesCollector(): SignalCollector<CapabilitiesSignalValue> {
  return {
    name: "capabilities",
    version: "1.0.0",
    description:
      "Boolean availability of selected browser APIs and touch support. Prefers capability booleans over identifying outputs.",
    async collect(_context: CollectorContext): Promise<SignalResult<CapabilitiesSignalValue>> {
      const started = nowMs();
      const win = getWindow();
      const nav = getNavigator();
      if (!win && !nav) {
        return failureResult(this.name, "unsupported", started, "ERR_UNSUPPORTED");
      }

      const g = globalThis as Record<string, unknown>;
      const touchPoints = typeof nav?.maxTouchPoints === "number" ? nav.maxTouchPoints : 0;
      const touchSupported = touchPoints > 0 || (win !== undefined && "ontouchstart" in win);

      return successResult<CapabilitiesSignalValue>(
        this.name,
        {
          touchPoints,
          touchSupported,
          cookiesEnabled: typeof nav?.cookieEnabled === "boolean" ? nav.cookieEnabled : false,
          api: {
            serviceWorker: nav !== undefined && "serviceWorker" in nav,
            geolocation: nav !== undefined && "geolocation" in nav,
            permissions: nav !== undefined && "permissions" in nav,
            notifications: "Notification" in g,
            webGL: "WebGLRenderingContext" in g,
            webAssembly: "WebAssembly" in g,
            workers: "Worker" in g,
            webSocket: "WebSocket" in g,
            webCrypto: "crypto" in g,
            credentials: nav !== undefined && "credentials" in nav,
            publicKeyCredential: "PublicKeyCredential" in g,
          },
        },
        started,
      );
    },
  };
}
