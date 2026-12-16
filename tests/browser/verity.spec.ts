import { expect, test } from "@playwright/test";

const VALID_STATUSES = ["success", "unsupported", "unavailable", "denied", "timeout", "error"];

/**
 * These tests assert status semantics and report shape — not identical
 * values — because engines legitimately differ.
 */
test.beforeEach(async ({ page }) => {
  await page.goto("/tests/browser/fixture.html");
  await page.waitForFunction(() => (window as any).__ready === true);
});

test("collect produces a schema-valid report on every engine", async ({ page }) => {
  const report = await page.evaluate(() => (window as any).runCollect());
  expect(report.schemaVersion).toBe("1.0.0");
  expect(typeof report.sdkVersion).toBe("string");
  expect(typeof report.generatedAt).toBe("string");
  expect(Array.isArray(report.signals)).toBe(true);
  expect(report.collection.completed + report.collection.failed).toBe(report.signals.length);

  for (const signal of report.signals) {
    expect(VALID_STATUSES).toContain(signal.status);
    expect(typeof signal.collectedAt).toBe("string");
    expect(typeof signal.durationMs).toBe("number");
    if (signal.status === "success") {
      expect(signal.value).toBeDefined();
    }
  }
  // The whole report must survive JSON serialisation.
  expect(() => JSON.stringify(report)).not.toThrow();
});

test("core collectors succeed in a real browser", async ({ page }) => {
  const report = await page.evaluate(() => (window as any).runCollect());
  const byName = new Map(report.signals.map((s: any) => [s.name, s]));
  // In a real browser window these APIs always exist.
  for (const name of ["browser", "display", "locale", "runtime", "capabilities"]) {
    expect(byName.get(name)?.status, `${name} should succeed`).toBe("success");
  }
});

test("disabled collectors are skipped and recorded", async ({ page }) => {
  const report = await page.evaluate(() =>
    (window as any).runCollect({ collectors: { display: false, locale: false } }),
  );
  expect(report.collection.skipped).toBe(3); // display, locale, + storage (default off)
  expect(report.collection.skippedCollectors.sort()).toEqual(["display", "locale", "storage"]);
  expect(report.signals.some((s: any) => s.name === "display")).toBe(false);
});

test("assessment is attached and explains itself", async ({ page }) => {
  const report = await page.evaluate(() => (window as any).runCollect());
  expect(report.assessment).toBeDefined();
  expect(report.assessment.rulesetVersion).toBeTruthy();
  expect(report.assessment.score).toBeGreaterThanOrEqual(0);
  expect(report.assessment.score).toBeLessThanOrEqual(100);
  for (const finding of report.assessment.findings) {
    expect(finding.code).toBeTruthy();
    expect(finding.limitations).toBeTruthy();
  }
});
