# Beach Head — kit feedback

Written in the retrospective (`kit/skills/core/80-retro`). Which skill text
changed what the run did, what the skills and kit got wrong or left out,
what was changed, what needs a maintainer's decision, what cost the most
time, operating system and tool versions.

## Skill text that changed what I did

- `kit/skills/core/60-verify`: "A wrong comment is usually one belief written down more than once": settling the sample's one "once a frame" finding led to a search that found the same belief in 34 other comments, all corrected.
- `kit/skills/core/75-review`: "A lead the reader found missing from the list joins it, with its outcome.": the reader found that the fortress gun's shot restarts the beach with more objects; it was added to the notes and to Discoveries.
- `kit/skills/core/12-media`: "Answer them `data`, and `70-minisite` draws the picture": led to checking that the disk has no loading picture, only the loader's text, before answering every file.

## What was changed in the kit

Nothing.

## Candidates

- Annotation agents assume that a routine a stage's main loop calls runs once a frame. In this game no main loop waits for the screen; the interrupt runs the movers and timers. The belief went into 35 comments and was caught only by the sample check. A line in `kit/skills/core/50-coverage` would say: before writing "once a frame", find what paces the caller's loop (a raster wait, a timer, the interrupt) and say "once a pass" when nothing does.

## Maintainer asks

None.

## What cost the most time

Reaching each stage for its reference screenshot without playing to it; a note in the C64 steps skill on entering a stage by setting PC from a safe point in a main loop would have saved it.
