## What and why

<!-- Scope of the change. Also state non-goals: what this deliberately does not do. -->

## Checklist

- [ ] Unit tests cover success and failure paths (failure tests assert `errorCode`)
- [ ] Browser tests added where browser behaviour is involved
- [ ] `docs/privacy-and-data-dictionary.md` / `docs/signal-catalog.md` updated if signals changed
- [ ] `CHANGELOG.md` updated; `SCHEMA_VERSION` bumped if the report shape changed
- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm build && pnpm check:deps` all pass
- [ ] No new runtime dependencies, no import-time side effects, no automatic transmission

## Privacy / security considerations

<!-- What new data is collected or transmitted, if any? Does client input get trusted anywhere? -->
