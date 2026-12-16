# Skill: privacy review

Use before merging any change that adds, removes, or alters a collected
field, a rule, or transport behaviour.

## Checklist

- [ ] Every new field has a purpose you can write down in one sentence, and
      it is in `docs/privacy-and-data-dictionary.md` with all nine headings.
- [ ] No high-entropy output: no canvas/WebGL/audio data, no font lists, no
      hardware or serial identifiers, no derived device ID.
- [ ] Nothing reads page content, form values, keystrokes, clipboard, or
      history.
- [ ] Any write/probe is opt-in (default off) and non-destructive.
- [ ] No new transmission path. `send()` remains the only one, endpoint
      always caller-supplied, no telemetry defaults added anywhere.
- [ ] New rules cannot fire on missing data and carry an honest
      `limitations` field.
- [ ] No new persistent state: no cookies written, no IDs stored, no
      cross-session anything.
- [ ] Docs and README updated where the change is user-visible.

If any box cannot be ticked, the change needs a human decision, not a
workaround.
