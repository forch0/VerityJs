# Review checklists

Five review perspectives. A change usually needs one or two of them — pick
by what the change touches. Reviewers (human or agent) should answer these
questions in the PR thread rather than silently.

## Architecture reviewer

- Does the change respect package boundaries (`signals` collects,
  `assessment` judges, `transport` delivers, `browser` orchestrates)?
- Is every new export intentional public API?
- Did an abstraction appear before the second use case existed? Remove it.
- Do types still express the contract, or did `any`/`unknown` creep into
  public signatures?

## Browser compatibility reviewer

- Is every browser API reached through the environment helpers, behind an
  existence check?
- Are statuses honest for each engine — could Firefox/Safari produce a
  result the code labels `error` that is really `unsupported`?
- If behaviour differs by engine, is the difference documented in
  `docs/signal-catalog.md` and asserted in Playwright as a status, not a
  value?

## Security and privacy reviewer

- Does every collected field have a stated purpose and a dictionary entry?
- Could any new field identify a device or person, alone or combined?
- Is anything new transmitted, persisted, or timed without explicit
  configuration? (Must be no.)
- Do rules still treat client data as claims? Does any finding read like a
  verdict about a person?

## QA reviewer

- Is there a test for the failure path, and does it assert `errorCode`?
- Are async tests free of real sleeps and fixed clocks where needed?
- Do tests assert statuses/structure rather than engine-specific values?
- What input would break this that is not covered?

## Performance reviewer

- Any new work on the import path? (Must be none.)
- Does any collector now do allocation-heavy or awaited work without a
  deadline?
- Did bundle size grow? (`pnpm report:size` — check the PR's numbers.)
- Any timers/listeners added without a matching cleanup?
