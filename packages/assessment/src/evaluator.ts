import type { SignalResult } from "@verityjs/signals";
import { defaultRules, RULESET_VERSION } from "./rules/environment";
import type {
  Assessment,
  AssessmentLevel,
  AssessmentRule,
  LevelThresholds,
  RuleContext,
  SeverityWeights,
} from "./types";

export const DEFAULT_SEVERITY_WEIGHTS: SeverityWeights = {
  info: 0,
  low: 10,
  medium: 25,
  high: 50,
};

export const DEFAULT_THRESHOLDS: LevelThresholds = {
  review: 20,
  elevated: 50,
};

export const MAX_SCORE = 100;

export interface EvaluateOptions {
  severityWeights?: Partial<SeverityWeights>;
  thresholds?: Partial<LevelThresholds>;
}

export function buildRuleContext(signals: SignalResult[]): RuleContext {
  const byName = new Map<string, SignalResult>();
  for (const signal of signals) {
    byName.set(signal.name, signal);
  }
  return {
    signals,
    signal: (name) => byName.get(name),
  };
}

/**
 * Evaluates a ruleset against collected signals.
 *
 * Deterministic: the same signals and rules always produce the same
 * findings and score. A rule that throws is skipped rather than allowed to
 * fail the whole assessment. The score is clamped to 0–100.
 */
export function evaluateRules(
  signals: SignalResult[],
  rules: AssessmentRule[] = defaultRules(),
  options: EvaluateOptions = {},
): Assessment {
  const weights: SeverityWeights = { ...DEFAULT_SEVERITY_WEIGHTS, ...options.severityWeights };
  const thresholds: LevelThresholds = { ...DEFAULT_THRESHOLDS, ...options.thresholds };
  const context = buildRuleContext(signals);

  const findings: Assessment["findings"] = [];
  let score = 0;
  for (const rule of rules) {
    let draft;
    try {
      draft = rule.evaluate(context);
    } catch {
      continue;
    }
    if (!draft) continue;
    findings.push({
      code: rule.id,
      severity: rule.severity,
      category: rule.category,
      explanation: draft.explanation,
      evidence: [...draft.evidence],
      limitations: draft.limitations,
    });
    score += weights[rule.severity];
  }
  score = Math.min(MAX_SCORE, Math.max(0, score));

  const level: AssessmentLevel =
    score >= thresholds.elevated ? "elevated" : score >= thresholds.review ? "review" : "low";

  return {
    score,
    level,
    findings,
    rulesetVersion: RULESET_VERSION,
    evaluatedAt: new Date().toISOString(),
  };
}
