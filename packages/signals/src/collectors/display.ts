import { getScreen, getWindow } from "../contracts/environment";
import { failureResult, successResult, nowMs } from "../contracts/results";
import type { CollectorContext, SignalCollector, SignalResult } from "../contracts/types";

export interface DisplaySignalValue {
  screenWidth: number;
  screenHeight: number;
  availWidth: number;
  availHeight: number;
  colorDepth: number;
  /** CSS pixels per device pixel (window.devicePixelRatio). */
  pixelRatio: number;
  viewportWidth: number;
  viewportHeight: number;
}

export function createDisplayCollector(): SignalCollector<DisplaySignalValue> {
  return {
    name: "display",
    version: "1.0.0",
    description:
      "Screen geometry, colour depth, pixel ratio, and viewport size. Mildly identifying in aggregate; enable only when the application needs it.",
    async collect(_context: CollectorContext): Promise<SignalResult<DisplaySignalValue>> {
      const started = nowMs();
      const win = getWindow();
      const scr = getScreen();
      if (!win || !scr) {
        return failureResult(this.name, "unsupported", started, "ERR_UNSUPPORTED");
      }
      return successResult<DisplaySignalValue>(
        this.name,
        {
          screenWidth: scr.width,
          screenHeight: scr.height,
          availWidth: scr.availWidth,
          availHeight: scr.availHeight,
          colorDepth: scr.colorDepth,
          pixelRatio: typeof win.devicePixelRatio === "number" ? win.devicePixelRatio : 1,
          viewportWidth: win.innerWidth,
          viewportHeight: win.innerHeight,
        },
        started,
      );
    },
  };
}
