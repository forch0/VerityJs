# Skill: collector implementation

Use when adding or modifying a signal collector in `packages/signals`.

## Workflow

1. **Define the value type first.** Export an interface named
   `<Name>SignalValue`. Every field needs a JSDoc line saying what it is.
   If you cannot write a privacy note for a field, do not collect it.
2. **Check the privacy boundary.** The field must not be high-entropy
   (rendering output, font lists, hardware IDs) and must not come from page
   content or user input.
3. **Guard the globals.** Use `getNavigator()` / `getWindow()` /
   `getDocument()` / `getScreen()` — never bare `window.` / `navigator.`
   access at module scope or without an existence check.
4. **Implement status semantics.**
   - Required API missing → `failureResult(name, "unsupported", started, "ERR_UNSUPPORTED")`
   - Access refused (SecurityError etc.) → let it throw; the executor maps
     it, or catch it yourself and return `denied`/`unavailable` per-field.
   - Never return `success` with a fabricated negative value.
5. **Register it.** Add a factory to `createDefaultRegistry()` in
   `src/registry.ts`. Decide the default in
   `packages/browser/src/config.ts`: privacy-neutral collectors may default
   on; anything that writes state or probes must default off.
6. **Document it.** Add every field to
   `docs/privacy-and-data-dictionary.md` (all nine headings) and the signal
   to `docs/signal-catalog.md` including engine notes.
7. **Test it.** Minimum: success, unsupported (globals absent), and each
   distinct denied/unavailable path. If the collector writes anything, test
   that nothing remains afterwards.
8. **Verify.** `pnpm --filter @verityjs/signals test`, `typecheck`, then
   `pnpm check:deps` from the repo root.

## Common mistakes

- Reading `window.x` before checking `window` exists — breaks Node tests
  and Workers.
- Catching an error and returning `success` with `false` — this is the
  exact bug the status vocabulary exists to prevent.
- Adding the collector name to config types but not to the registry (or
  vice versa).
