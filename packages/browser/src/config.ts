import type { AssessmentOptions } from "@verityjs/assessment";
import type { CollectorRegistry } from "@verityjs/signals";
import { VerityConfigError } from "./errors";

export interface VerityConfig {
  /**
   * Per-collector switches. Names not present use the defaults below.
   * Unknown names are rejected at construction time.
   */
  collectors?: Partial<Record<string, boolean>>;
  /** Deadline for a whole `collect()` call, in milliseconds. Default 2000. */
  collectionTimeoutMs?: number;
  /** Deadline for each individual collector, in milliseconds. Default 1000. */
  perCollectorTimeoutMs?: number;
  /**
   * `true` (default) evaluates the built-in ruleset inside `collect()`;
   * `false` disables assessment; an object supplies custom rules or weights.
   */
  assessment?: boolean | AssessmentOptions;
}

export interface ResolvedVerityConfig {
  collectors: Record<string, boolean>;
  collectionTimeoutMs: number;
  perCollectorTimeoutMs: number;
  /** `false` when disabled, otherwise options passed to the evaluator. */
  assessment: false | AssessmentOptions;
}

export const DEFAULT_COLLECTION_TIMEOUT_MS = 2000;
export const DEFAULT_PER_COLLECTOR_TIMEOUT_MS = 1000;
/** Sane upper bound for deadlines; longer waits defeat bounded execution. */
export const MAX_TIMEOUT_MS = 300_000;

/**
 * Built-in defaults. `storage` is opt-in: the availability check writes and
 * removes a probe value, so it only runs when the application asks for it.
 */
const BUILT_IN_DEFAULTS: Record<string, boolean> = {
  browser: true,
  capabilities: true,
  display: true,
  locale: true,
  runtime: true,
  storage: false,
};

function validateTimeout(value: unknown, field: string, fallback: number): number {
  if (value === undefined) return fallback;
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
    throw new VerityConfigError(`${field} must be a positive number of milliseconds.`, field);
  }
  if (value > MAX_TIMEOUT_MS) {
    throw new VerityConfigError(
      `${field} must be ${MAX_TIMEOUT_MS} ms or less to keep execution bounded.`,
      field,
    );
  }
  return value;
}

/**
 * Validates user config against the collector registry and returns a fully
 * resolved configuration. Throws `VerityConfigError` on any problem.
 */
export function resolveConfig(
  config: VerityConfig | undefined,
  registry: CollectorRegistry,
): ResolvedVerityConfig {
  if (config === undefined) {
    config = {};
  }
  if (config === null || typeof config !== "object" || Array.isArray(config)) {
    throw new VerityConfigError("Verity config must be an object.");
  }

  const collectors: Record<string, boolean> = {};
  for (const name of registry.names()) {
    // Collectors the application registered itself default to enabled;
    // built-ins use their documented defaults (storage stays opt-in).
    collectors[name] = name in BUILT_IN_DEFAULTS ? (BUILT_IN_DEFAULTS[name] ?? false) : true;
  }

  const overrides = config.collectors;
  if (overrides !== undefined) {
    if (typeof overrides !== "object" || overrides === null || Array.isArray(overrides)) {
      throw new VerityConfigError("collectors must be an object of name → boolean.", "collectors");
    }
    for (const [name, enabled] of Object.entries(overrides)) {
      if (!registry.has(name)) {
        throw new VerityConfigError(
          `Unknown collector "${name}". Known collectors: ${registry.names().join(", ")}.`,
          "collectors",
        );
      }
      if (typeof enabled !== "boolean") {
        throw new VerityConfigError(`collectors.${name} must be a boolean.`, "collectors");
      }
      collectors[name] = enabled;
    }
  }

  let assessment: ResolvedVerityConfig["assessment"];
  if (config.assessment === undefined || config.assessment === true) {
    assessment = {};
  } else if (config.assessment === false) {
    assessment = false;
  } else if (typeof config.assessment === "object" && config.assessment !== null) {
    assessment = config.assessment;
  } else {
    throw new VerityConfigError("assessment must be a boolean or an options object.", "assessment");
  }

  return {
    collectors,
    collectionTimeoutMs: validateTimeout(
      config.collectionTimeoutMs,
      "collectionTimeoutMs",
      DEFAULT_COLLECTION_TIMEOUT_MS,
    ),
    perCollectorTimeoutMs: validateTimeout(
      config.perCollectorTimeoutMs,
      "perCollectorTimeoutMs",
      DEFAULT_PER_COLLECTOR_TIMEOUT_MS,
    ),
    assessment,
  };
}
