import type { BrowserSignalValue, RuntimeSignalValue, StorageSignalValue } from "@verityjs/signals";
import type { AssessmentRule, RuleContext } from "../types";

/**
 * The built-in ruleset.
 *
 * These rules are deliberately conservative. They describe technical
 * conditions an application may need to handle — a missing API surface, a
 * blocked storage area, an insecure context. None of them infer a person's
 * identity or intent from a browser attribute, and missing data is never
 * treated as suspicious on its own.
 */

export const insecureContextRule: AssessmentRule = {
  id: "INSECURE_CONTEXT",
  category: "environment",
  severity: "low",
  description: "The page is not running in a secure context, so many browser APIs are withheld.",
  evaluate(context: RuleContext) {
    const runtime = context.signal("runtime");
    if (runtime?.status !== "success") return null;
    const value = runtime.value as RuntimeSignalValue;
    if (value.isSecureContext !== false) return null;
    return {
      explanation:
        "The page is not in a secure context. Browsers restrict APIs such as service workers, geolocation, and crypto outside secure contexts, so parts of the environment could not be inspected.",
      evidence: ["runtime"],
      limitations:
        "Serving over HTTP is common in local development, intranets, and legacy deployments. This describes the deployment context, not the visitor.",
    };
  },
};

export const limitedEnvironmentRule: AssessmentRule = {
  id: "LIMITED_ENVIRONMENT",
  category: "environment",
  severity: "low",
  description: "Most enabled collectors found their APIs unsupported in this environment.",
  evaluate(context: RuleContext) {
    const total = context.signals.length;
    if (total === 0) return null;
    const unsupported = context.signals.filter((s) => s.status === "unsupported");
    if (unsupported.length === 0 || unsupported.length / total < 0.5) return null;
    const names = unsupported.map((s) => s.name).join(", ");
    return {
      explanation: `${unsupported.length} of ${total} collectors reported their APIs as unsupported (${names}). The environment lacks much of the API surface modern applications assume.`,
      evidence: unsupported.map((s) => s.name),
      limitations:
        "Old browsers, embedded webviews, and heavily restricted builds legitimately lack APIs. Low API coverage constrains what can be assessed; it says nothing about intent.",
    };
  },
};

export const collectionIncompleteRule: AssessmentRule = {
  id: "COLLECTION_INCOMPLETE",
  category: "collection",
  severity: "info",
  description: "One or more collectors timed out or errored, so the report is partial.",
  evaluate(context: RuleContext) {
    const failed = context.signals.filter((s) => s.status === "timeout" || s.status === "error");
    if (failed.length === 0) return null;
    const names = failed.map((s) => `${s.name} (${s.status})`).join(", ");
    return {
      explanation: `Collection did not finish cleanly: ${names}. The report reflects a partial view of the environment.`,
      evidence: failed.map((s) => s.name),
      limitations:
        "Timeouts and collector errors are operational facts about this run, not attributes of the visitor. Re-collection may produce a complete report.",
    };
  },
};

export const storageRestrictedRule: AssessmentRule = {
  id: "STORAGE_RESTRICTED",
  category: "environment",
  severity: "low",
  description: "Web storage is denied or unavailable, so storage-dependent features cannot work.",
  evaluate(context: RuleContext) {
    const storage = context.signal("storage");
    if (!storage || storage.status === "unsupported") return null;
    if (storage.status === "denied" || storage.status === "unavailable") {
      return {
        explanation: `Storage availability could not be checked (${storage.status}). Features that depend on web storage may fail.`,
        evidence: ["storage"],
        limitations:
          "Blocked storage is normal under private browsing, strict cookie policies, and managed environments. It is a functional constraint, not a risk indicator.",
      };
    }
    if (storage.status !== "success") return null;
    const value = storage.value as StorageSignalValue;
    const denied = (["localStorage", "sessionStorage"] as const).filter(
      (k) => value[k] === "denied",
    );
    if (denied.length === 0) return null;
    return {
      explanation: `Access to ${denied.join(" and ")} was refused by the browser or the user. Storage-dependent features will not work in this session.`,
      evidence: ["storage"],
      limitations:
        "Denied storage is a policy outcome — private modes, tracking protection, and user settings all produce it. It does not imply evasion or risk.",
    };
  },
};

export const unrecognisedUserAgentRule: AssessmentRule = {
  id: "UNRECOGNISED_USER_AGENT",
  category: "environment",
  severity: "info",
  description: "The user agent string did not match a known browser family.",
  evaluate(context: RuleContext) {
    const browser = context.signal("browser");
    if (browser?.status !== "success") return null;
    const value = browser.value as BrowserSignalValue;
    if (value.browserFamily !== "other") return null;
    return {
      explanation:
        "The user agent string did not match Chrome, Edge, Firefox, or Safari, so the browser family could not be derived.",
      evidence: ["browser"],
      limitations:
        "Embedded webviews, privacy-focused browsers, crawlers, and new engines all produce unrecognised user agents. This is a parsing limitation, not evidence of spoofing.",
    };
  },
};

/** The built-in ruleset, in evaluation order. */
export function defaultRules(): AssessmentRule[] {
  return [
    insecureContextRule,
    limitedEnvironmentRule,
    collectionIncompleteRule,
    storageRestrictedRule,
    unrecognisedUserAgentRule,
  ];
}

/** Version of the built-in ruleset; embedded in every assessment. */
export const RULESET_VERSION = "1.0.0";
