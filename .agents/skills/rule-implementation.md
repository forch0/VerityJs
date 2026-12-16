# Skill: assessment rule implementation

Use when adding or modifying a rule in `packages/assessment/src/rules/`.

## Workflow

1. **Name the technical condition first.** A rule detects a technical
   condition (missing API surface, blocked storage, insecure context),
   never a property of a person. If the idea is "this browser looks
   suspicious", stop — that is out of scope.
2. **Write the rule.** `id` in SCREAMING_SNAKE_CASE, a `category`
   (`environment` or `collection` unless you have a reason), the lowest
   `severity` that is honest, and `evaluate()` returning a `FindingDraft`
   or `null`.
3. **Guard on missing data.** If the signal your logic needs is absent or
   its status is not `success`, return `null`. Missing data is not
   evidence and never contributes to the score.
4. **Write `limitations` like you mean it.** Name at least one common,
   innocent explanation for the same observation.
5. **Register and version.** Add to `defaultRules()`; bump
   `RULESET_VERSION` when the finding set changes.
6. **Test.** Fire-on-condition, silent-on-missing-data, and a check that
   the draft has all three required fields.

## Severity guide

- `info` — worth knowing, zero weight, e.g. incomplete collection.
- `low` — a technical constraint the app may need to handle.
- `medium`/`high` — reserved for conditions the application defined as
  operationally significant. The built-in ruleset does not use them; think
  hard before being the first.
