import type { SignalResult } from "@verityjs/signals";

export type Severity = "info" | "low" | "medium" | "high";

export type AssessmentLevel = "low" | "review" | "elevated";

/**
 * A single explainable observation produced by a rule.
 *
 * Every finding names the rule that produced it (`code`), the evidence it
 * used (`evidence`), and — just as important — what it does not prove
 * (`limitations`).
 */
export interface AssessmentFinding {
  /** Stable identifier of the rule that produced this finding. */
  code: string;
  severity: Severity;
  category: string;
  /** What the rule observed and why it may matter to the application. */
  explanation: string;
  /** Names of the signals the rule consulted. */
  evidence: string[];
  /** Honest statement of what this finding does not establish. */
  limitations: string;
}

/**
 * The output of evaluating a ruleset against collected signals.
 *
 * `score` is a prioritisation aid for sorting reports — a bounded sum of
 * severity weights. It is not a probability, a fraud score, or a verdict.
 */
export interface Assessment {
  score: number;
  level: AssessmentLevel;
  findings: AssessmentFinding[];
  rulesetVersion: string;
  evaluatedAt: string;
}

/** The part of a finding a rule supplies; the evaluator stamps the rest. */
export interface FindingDraft {
  explanation: string;
  evidence: string[];
  limitations: string;
}

export interface RuleContext {
  /** All signals from the collection run, in collection order. */
  signals: SignalResult[];
  /** Look up a signal result by collector name. */
  signal(name: string): SignalResult | undefined;
}

export interface AssessmentRule {
  /** Stable finding code, e.g. "INSECURE_CONTEXT". */
  readonly id: string;
  readonly category: string;
  readonly severity: Severity;
  /** One-line description of the technical condition this rule detects. */
  readonly description: string;
  evaluate(context: RuleContext): FindingDraft | null;
}

export interface SeverityWeights {
  info: number;
  low: number;
  medium: number;
  high: number;
}

export interface LevelThresholds {
  /** Score at or above this produces level "review". */
  review: number;
  /** Score at or above this produces level "elevated". */
  elevated: number;
}

export interface AssessmentOptions {
  /** Rules to evaluate. Defaults to the built-in ruleset. */
  rules?: AssessmentRule[];
  severityWeights?: Partial<SeverityWeights>;
  thresholds?: Partial<LevelThresholds>;
}
