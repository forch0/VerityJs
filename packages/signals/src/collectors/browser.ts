import { getNavigator } from "../contracts/environment";
import { failureResult, successResult, nowMs } from "../contracts/results";
import type { CollectorContext, SignalCollector, SignalResult } from "../contracts/types";

export type BrowserFamily = "chrome" | "edge" | "firefox" | "safari" | "other";

export interface BrowserSignalValue {
  /** Raw navigator.userAgent. Self-reported by the client; treat as a hint. */
  userAgent: string;
  browserFamily: BrowserFamily;
  /** Version token parsed from the user agent, when present. */
  browserVersion: string | null;
  /** Language preference list, e.g. ["en-GB", "en"]. */
  languages: string[];
}

interface ParsedUserAgent {
  family: BrowserFamily;
  version: string | null;
}

/**
 * Parses a user agent string into a coarse family and version. Kept
 * deliberately small: this is a convenience hint for code-path decisions,
 * not an authoritative identification. Order matters — Edge and Firefox
 * tokens are checked before Chrome, and Safari only matches when none of
 * the others did.
 */
export function parseUserAgent(userAgent: string): ParsedUserAgent {
  const ua = userAgent;
  const rules: readonly (readonly [RegExp, BrowserFamily])[] = [
    [/Edg(?:e|A|iOS)?\/(\d[\d.]*)/, "edge"],
    [/Firefox\/(\d[\d.]*)/, "firefox"],
    [/(?:Chrome|Chromium|CriOS)\/(\d[\d.]*)/, "chrome"],
    [/Version\/(\d[\d.]*)\s*.*Safari\//, "safari"],
  ];
  for (const [pattern, family] of rules) {
    const match = pattern.exec(ua);
    if (match) {
      return { family, version: match[1] ?? null };
    }
  }
  return { family: "other", version: null };
}

export function createBrowserCollector(): SignalCollector<BrowserSignalValue> {
  return {
    name: "browser",
    version: "1.0.0",
    description:
      "User-agent-derived browser family and language preferences. The user agent is self-reported and must not be treated as identity evidence.",
    async collect(_context: CollectorContext): Promise<SignalResult<BrowserSignalValue>> {
      const started = nowMs();
      const nav = getNavigator();
      if (!nav || typeof nav.userAgent !== "string") {
        return failureResult(this.name, "unsupported", started, "ERR_UNSUPPORTED");
      }
      const parsed = parseUserAgent(nav.userAgent);
      const languages = Array.isArray(nav.languages)
        ? nav.languages.filter((l): l is string => typeof l === "string")
        : typeof nav.language === "string"
          ? [nav.language]
          : [];
      return successResult<BrowserSignalValue>(
        this.name,
        {
          userAgent: nav.userAgent,
          browserFamily: parsed.family,
          browserVersion: parsed.version,
          languages,
        },
        started,
      );
    },
  };
}
