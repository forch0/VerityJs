# Skill: test design

Use when writing or reviewing tests in this repository.

## Workflow

1. **Pick the layer.**
   - Vitest unit test (`packages/*/tests/`) for logic, statuses, and
     validation — globals stubbed with `vi.stubGlobal`.
   - Playwright (`tests/browser/`) for real-engine behaviour only.
2. **For every new behaviour, write the failure test first.** The
   failure-path test must assert `errorCode`, not only `status`.
3. **Never assert exact values across engines.** Browser tests assert
   status membership (`expect(STATUSES).toContain(result.status)`) and
   report shape, not specific user agents or dimensions.
4. **Control time through config, not sleeps.** Pass small `timeoutMs` /
   `retryDelayMs`; use `vi.useFakeTimers()` where the unit under test owns
   the timer.
5. **Clean up globals.** `afterEach(() => vi.unstubAllGlobals())` in every
   file that stubs.
6. **Check the report, not the internals.** Prefer asserting on
   `SignalResult` / `VerityReport` / `TransportResult` output over spying
   on private functions.

## What a good failure test looks like

```ts
it("reports a collector that never settles as timeout", async () => {
  const collector = stubCollector(() => new Promise<SignalResult>(() => {}));
  const result = await runCollector(collector, { timeoutMs: 30 });
  expect(result.status).toBe("timeout");
  expect(result.errorCode).toBe("ERR_TIMEOUT");
});
```

## Anti-patterns that fail review

- `expect(result).toBeTruthy()` — assert the actual contract.
- Real `setTimeout` sleeps to "wait for" async work.
- Asserting raw exception messages — the contract is stable error codes.
