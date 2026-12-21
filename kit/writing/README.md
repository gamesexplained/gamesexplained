# Which model did the work?

Use the ID for the actual invocation. Ask the harness for its current
run or response model when it exposes one. A system message may only
say `gpt-6` while the harness reports `openai/gpt-6.3-astra`. Preserve
both. The list of available models, an app name, a requested checker,
a config file and another agent's session do not establish what ran.

If the session gives only a family and the harness has no more detail,
ask once with the opening questions whether the contributor can confirm
the exact ID shown for this run. Accept an explicit answer for this
invocation. A family name such as `gpt-6` or `claude` is not an ID:
`record_model.py` refuses it, because it covers models that differ in
accuracy. If nobody can name the exact model, record `unknown`, as
`AGENTS.md` says. Never manufacture an API ID from a marketing name.

## Record each handoff

Run from the repository root. Substitute the game folder, step and
actual reports. Pass only the sources you have. For example, either of
these commands can record an orientation, depending on the evidence.

```sh
python3 kit/scripts/record_model.py "$game" 10-orient --session gpt-6 --harness openai/gpt-6.3-astra
python3 kit/scripts/record_model.py "$game" 10-orient --session gpt-6 --confirmed gpt-6.3-astra
```

Use the printed ID for `models.py is-proven` and the corresponding
`accuracy` entry. If reports disagree, check the invocation before
continuing. When a detail cannot be resolved, keep only what is known
and describe the discrepancy in the run notes. The lead records each
helper's own report in turn so two writers never update the same file
at once. Repeat the evidence flags at each step. The script never
inherits an ID from the last step.

`game.json` keeps the model summary, every participant in `step_models`,
and the source IDs in `model_records`. A writing record includes its
phase, kit version, profile and whether it was overridden. Record a
change of writer even halfway through an edit. Keep the existing
`copy` field for human authorship and review. No older game needs a
backfill. The verification rules in `models.py` still depend on the
coverage and verification IDs and the separate listing checks.

## Select the writing advice

For the copy step, add `--phase draft` or `--phase edit`. Read the
printed files only. The shared brief always applies. An explicit Astra
or Claude Opus ID adds its own file. For an Opus writer, `opus.md` is
binding: it holds the house style and the copy steps every run followed
before writers had notes of their own. All other writers get the shared
brief alone. The checker reads the most recent writing record,
even when a reviewer has since joined. A game with no writing record
gets the Opus checks, which every older game was written under. Its
suggestions never determine the tier.

```sh
python3 kit/scripts/record_model.py "$game" 70-minisite --phase draft --session "$writer"
python3 kit/scripts/record_model.py "$game" 70-minisite --phase edit --session "$editor"
python3 kit/scripts/copy_lint.py "$game"
```

For a trial, add `--profile shared`, `--profile astra` or `--profile opus`
to the recording command for each pass you want to change. This alters
the advice alone. To inspect one check without writing a record, pass
the same flag to `copy_lint.py`. Its optional `--strict` mode is for
testing diagnostics. A clean report says nothing about readability.

## Compare revisions

Give each writer the same verified findings, controls and time to edit.
Compare a shared-only pass with the suggested profile. Start from the
same draft to isolate the edit. Start fresh to test drafting advice.
Keep the kit commit and trial settings in the run notes. Shuffle the
pages and give the reader the same brief without naming the writers
or the profiles. Compare the passages readers cited and what they could
predict. Check the facts independently.

Try a promising fix with a second game and the other writer. Move it
to the shared guidance if it travels well. Retire it if it only reduces
warning counts. Revisit the choice when the model changes.
