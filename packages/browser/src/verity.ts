import {
  evaluateRules,
  defaultRules,
  type Assessment,
  type AssessmentOptions,
} from "@verityjs/assessment";
import {
  createDefaultRegistry,
  nowMs,
  runCollectors,
  type CollectorRegistry,
  type SignalCollector,
  type SignalResult,
} from "@verityjs/signals";
import { sendReport } from "@verityjs/transport";
import type { TransportOptions, TransportResult } from "@verityjs/transport";
import { resolveConfig, type ResolvedVerityConfig, type VerityConfig } from "./config";
import type { VerityReport } from "./report";
import { SCHEMA_VERSION, SDK_VERSION } from "./version";

const FAILED_STATUSES = new Set(["error", "timeout"]);

/**
 * Public entry point of the SDK.
 *
 * Constructing an instance validates configuration only — nothing is
 * collected, no browser API is touched, and no network request is made.
 * Collection starts on `collect()`; delivery starts on `send()`.
 */
export class Verity {
  readonly #config: ResolvedVerityConfig;
  readonly #registry: CollectorRegistry;

  /**
   * @param config Collector switches, deadlines, and assessment options.
   * @param registry Collector registry; pass a custom instance to add your
   *   own collectors alongside (or instead of) the built-ins.
   */
  constructor(config?: VerityConfig, registry: CollectorRegistry = createDefaultRegistry()) {
    this.#registry = registry;
    this.#config = resolveConfig(config, registry);
  }

  /** A copy of the validated configuration this instance runs with. */
  get config(): ResolvedVerityConfig {
    return {
      ...this.#config,
      collectors: { ...this.#config.collectors },
    };
  }

  /**
   * Runs every enabled collector and returns a normalised report.
   *
   * Resolves in normal operation even when collectors fail — per-signal
   * outcomes live in `report.signals`. When assessment is enabled the
   * report also carries an `assessment` block.
   */
  async collect(signal?: AbortSignal): Promise<VerityReport> {
    const started = nowMs();
    const enabled: SignalCollector[] = [];
    const skipped: string[] = [];

    for (const name of this.#registry.names()) {
      if (this.#config.collectors[name] === true) {
        const collector = this.#registry.create(name);
        if (collector) enabled.push(collector);
      } else {
        skipped.push(name);
      }
    }

    const options: Parameters<typeof runCollectors>[1] = {
      collectionTimeoutMs: this.#config.collectionTimeoutMs,
      perCollectorTimeoutMs: this.#config.perCollectorTimeoutMs,
    };
    if (signal !== undefined) {
      options.signal = signal;
    }
    const signals = await runCollectors(enabled, options);

    const report: VerityReport = {
      schemaVersion: SCHEMA_VERSION,
      sdkVersion: SDK_VERSION,
      generatedAt: new Date().toISOString(),
      collection: {
        durationMs: nowMs() - started,
        completed: signals.filter((s) => !FAILED_STATUSES.has(s.status)).length,
        failed: signals.filter((s) => FAILED_STATUSES.has(s.status)).length,
        skipped: skipped.length,
        skippedCollectors: skipped,
      },
      signals,
    };

    if (this.#config.assessment !== false) {
      report.assessment = this.evaluate(signals);
    }
    return report;
  }

  /**
   * Evaluates the configured ruleset against an existing report or signal
   * list. Useful for re-scoring a stored report or trying custom rules.
   */
  assess(reportOrSignals: VerityReport | SignalResult[]): Assessment {
    const signals = Array.isArray(reportOrSignals) ? reportOrSignals : reportOrSignals.signals;
    return this.evaluate(signals);
  }

  /**
   * Delivers a report to an application-controlled endpoint. This is the
   * only network operation the SDK performs, and it runs only when called.
   */
  async send(report: VerityReport, options: TransportOptions): Promise<TransportResult> {
    return sendReport(report, options);
  }

  private evaluate(signals: SignalResult[]): Assessment {
    const assessment: AssessmentOptions =
      this.#config.assessment === false ? {} : this.#config.assessment;
    return evaluateRules(signals, assessment.rules ?? defaultRules(), {
      ...(assessment.severityWeights !== undefined
        ? { severityWeights: assessment.severityWeights }
        : {}),
      ...(assessment.thresholds !== undefined ? { thresholds: assessment.thresholds } : {}),
    });
  }
}
