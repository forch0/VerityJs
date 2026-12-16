import { describe, expect, it } from "vitest";
import type { SignalResult } from "@verityjs/signals";
import { evaluateRules, MAX_SCORE } from "../src/evaluator";
import { defaultRules, RULESET_VERSION } from "../src/rules/environment";
import type { AssessmentRule } from "../src/types";

function signal(name: string, status: SignalResult["status"], value?: unknown): SignalResult {
  const base: SignalResult = {
    name,
    status,
    collectedAt: new Date().toISOString(),
    durationMs: 1,
  };
  if (value !== undefined) {
    base.value = value;
  }
  return base;
}

describe("evaluateRules", () => {
  it("returns a low-level, empty assessment for clean signals", () => {
    const signals = [
      signal("browser", "success", { browserFamily: "chrome" }),
      signal("runtime", "success", { isSecureContext: true }),
      signal("storage", "success", {
        localStorage: "available",
        sessionStorage: "available",
        indexedDB: true,
      }),
    ];
    const assessment = evaluateRules(signals, defaultRules());
    expect(assessment.findings).toHaveLength(0);
    expect(assessment.score).toBe(0);
    expect(assessment.level).toBe("low");
    expect(assessment.rulesetVersion).toBe(RULESET_VERSION);
  });

  it("flags an insecure context", () => {
    const assessment = evaluateRules(
      [signal("runtime", "success", { isSecureContext: false })],
      defaultRules(),
    );
    const finding = assessment.findings.find((f) => f.code === "INSECURE_CONTEXT");
    expect(finding).toBeDefined();
    expect(finding?.severity).toBe("low");
    expect(finding?.evidence).toEqual(["runtime"]);
    expect(finding?.limitations.length).toBeGreaterThan(0);
  });

  it("flags a limited environment when most collectors are unsupported", () => {
    const signals = [
      signal("browser", "unsupported"),
      signal("display", "unsupported"),
      signal("locale", "unsupported"),
      signal("runtime", "success", { isSecureContext: true }),
    ];
    const assessment = evaluateRules(signals, defaultRules());
    const finding = assessment.findings.find((f) => f.code === "LIMITED_ENVIRONMENT");
    expect(finding).toBeDefined();
    expect(finding?.evidence.sort()).toEqual(["browser", "display", "locale"]);
  });

  it("reports incomplete collection as info, not suspicion", () => {
    const signals = [signal("browser", "timeout"), signal("display", "error")];
    const assessment = evaluateRules(signals, defaultRules());
    const finding = assessment.findings.find((f) => f.code === "COLLECTION_INCOMPLETE");
    expect(finding?.severity).toBe("info");
  });

  it("flags denied storage without treating it as risk", () => {
    const signals = [
      signal("storage", "success", {
        localStorage: "denied",
        sessionStorage: "available",
        indexedDB: true,
      }),
    ];
    const assessment = evaluateRules(signals, defaultRules());
    const finding = assessment.findings.find((f) => f.code === "STORAGE_RESTRICTED");
    expect(finding).toBeDefined();
    expect(finding?.limitations).toMatch(/policy|private|settings/i);
  });

  it("flags unrecognised user agents as a parsing limitation", () => {
    const signals = [signal("browser", "success", { browserFamily: "other" })];
    const assessment = evaluateRules(signals, defaultRules());
    expect(assessment.findings.some((f) => f.code === "UNRECOGNISED_USER_AGENT")).toBe(true);
  });

  it("does not treat missing data as suspicious", () => {
    // An unsupported browser collector produces no UNRECOGNISED_USER_AGENT
    // finding — absence of data is not evidence.
    const signals = [signal("browser", "unsupported")];
    const assessment = evaluateRules(signals, defaultRules());
    expect(assessment.findings.some((f) => f.code === "UNRECOGNISED_USER_AGENT")).toBe(false);
  });

  it("honours custom severity weights and thresholds", () => {
    const signals = [signal("runtime", "success", { isSecureContext: false })];
    const assessment = evaluateRules(signals, defaultRules(), {
      severityWeights: { low: 60 },
      thresholds: { review: 10, elevated: 50 },
    });
    expect(assessment.score).toBe(60);
    expect(assessment.level).toBe("elevated");
  });

  it("clamps the score at MAX_SCORE", () => {
    const loudRule: AssessmentRule = {
      id: "LOUD",
      category: "test",
      severity: "high",
      description: "always fires",
      evaluate: () => ({ explanation: "x", evidence: [], limitations: "y" }),
    };
    const assessment = evaluateRules([], [loudRule, loudRule, loudRule]);
    expect(assessment.score).toBe(MAX_SCORE);
  });

  it("skips rules that throw instead of failing the assessment", () => {
    const broken: AssessmentRule = {
      id: "BROKEN",
      category: "test",
      severity: "high",
      description: "throws",
      evaluate: () => {
        throw new Error("bad rule");
      },
    };
    const assessment = evaluateRules([], [broken]);
    expect(assessment.findings).toHaveLength(0);
    expect(assessment.score).toBe(0);
  });

  it("every finding carries code, severity, category, evidence, and limitations", () => {
    const signals = [
      signal("runtime", "success", { isSecureContext: false }),
      signal("storage", "denied"),
    ];
    const assessment = evaluateRules(signals, defaultRules());
    for (const finding of assessment.findings) {
      expect(finding.code).toBeTruthy();
      expect(["info", "low", "medium", "high"]).toContain(finding.severity);
      expect(finding.category).toBeTruthy();
      expect(finding.explanation).toBeTruthy();
      expect(Array.isArray(finding.evidence)).toBe(true);
      expect(finding.limitations).toBeTruthy();
    }
  });
});
