import { getNavigator } from "../contracts/environment";
import { failureResult, successResult, nowMs } from "../contracts/results";
import type { CollectorContext, SignalCollector, SignalResult } from "../contracts/types";

export interface LocaleSignalValue {
  /** navigator.language, when exposed. */
  language: string | null;
  /** Full language preference list, when exposed. */
  languages: string[];
  /** Resolved locale from Intl.DateTimeFormat. */
  locale: string | null;
  /**
   * Resolved time zone from Intl.DateTimeFormat, e.g. "Europe/London".
   * Comes from the environment, not the user agent.
   */
  timeZone: string | null;
}

export function createLocaleCollector(): SignalCollector<LocaleSignalValue> {
  return {
    name: "locale",
    version: "1.0.0",
    description:
      "Preferred language and environment-resolved locale/time zone. May be unavailable or overridden by the user.",
    async collect(_context: CollectorContext): Promise<SignalResult<LocaleSignalValue>> {
      const started = nowMs();
      const nav = getNavigator();
      const intl = (globalThis as { Intl?: typeof Intl }).Intl;
      if (!nav && !intl?.DateTimeFormat) {
        return failureResult(this.name, "unsupported", started, "ERR_UNSUPPORTED");
      }

      let locale: string | null = null;
      let timeZone: string | null = null;
      if (intl?.DateTimeFormat) {
        try {
          const resolved = new intl.DateTimeFormat().resolvedOptions();
          locale = typeof resolved.locale === "string" ? resolved.locale : null;
          timeZone = typeof resolved.timeZone === "string" ? resolved.timeZone : null;
        } catch {
          // Resolved options are best-effort; partial data is fine.
        }
      }

      return successResult<LocaleSignalValue>(
        this.name,
        {
          language: typeof nav?.language === "string" ? nav.language : null,
          languages: Array.isArray(nav?.languages)
            ? nav.languages.filter((l): l is string => typeof l === "string")
            : [],
          locale,
          timeZone,
        },
        started,
      );
    },
  };
}
