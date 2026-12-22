# Bionic Commando — kit feedback

Written in the retrospective (`kit/skills/core/80-retro`). Which skill text
changed what the run did, what the skills and kit got wrong or left out,
what was changed, what needs a maintainer's decision, what cost the most
time, operating system and tool versions.

## Skill text that changed what I did

- `60-verify`: "correct them by template in this run, as one claim made many times, and": the sample found note counts wrong in two music patterns, so all 42 patterns' counts were made again by walking each voice as the driver reads it, not only the two drawn.
- `70-minisite`: "Draw from the memory the game draws from": each stage's map is drawn from its own pair of files over the engine, with stage 3's area colour rule, and checked against the emulator's screen for stages 1, 3, 4 and 5 (`test_map.js`).

## What was changed in the kit

None.

## Candidates

A routine with two entry points, one hidden in the operand of a `BIT`
(here `$1C68` with `LDA #$07` and `$1C6B` with `LDA #$08`), was
commented from its first entry only, and the page built on it said every
knock-back costs a life. The reader review caught it by reading the
counters' arithmetic; only the second entry is fatal. A skill would say:
when a routine is entered inside a `BIT` operand, comment both entries
and name which callers take each.

## Maintainer asks

- **Tell voices apart by more than colour in the music player's ball and piano-roll views.** The reader review of Bionic Commando, like IO's, found the three voices told apart only by blue, orange and green, which a colour-blind reader cannot separate; a voice number or shape on each note in the shared player under `site/lib/` would fix it for every game.

## What cost the most time

A music-pattern walker in the kit, which follows a voice as the driver does (fixed note length, repeats, calls, a pattern that loops by calling its own start), would have saved the hour spent recounting 42 patterns by hand after the sample.
