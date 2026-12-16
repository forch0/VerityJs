# Skill: release readiness

Use when preparing a version bump or publish.

## Workflow

1. **Check the contract surface.** `git diff` the previous tag's
   `packages/*/src/index.ts` exports and `report.ts`. If `VerityReport`
   changed shape, `SCHEMA_VERSION` in `version.ts` must have bumped.
2. **Changelog.** Every user-visible change has an entry under the new
   version in `CHANGELOG.md`, classified Added / Changed / Fixed /
   Removed.
3. **Versions.** All `packages/*/package.json` versions and `SDK_VERSION`
   agree.
4. **Gates, in order:**
   - `pnpm install --frozen-lockfile`
   - `pnpm format:check && pnpm lint && pnpm typecheck`
   - `pnpm test`
   - `pnpm build`
   - `pnpm check:deps` (must report zero violations)
   - `pnpm report:size` (record the numbers in the release notes)
   - `pnpm test:browser` with browsers installed
5. **Package contents.** Each published package ships only `dist/` plus
   metadata — check `files` fields; no test files, no sourcemaps to
   internal paths you would not publish.
6. **Docs sweep.** README still matches the API; data dictionary covers
   every collected field.
