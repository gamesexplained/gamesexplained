# Head Over Heels — kit feedback

Written in the retrospective (`kit/skills/core/80-retro`). Which skill text
changed what the run did, what the skills and kit got wrong or left out,
what was changed, what needs a maintainer's decision, what cost the most
time, operating system and tool versions.

## Skill text that changed what I did

- `40-sweep`: "give the list to the annotation agents as a guess about purpose, never as names or comments": the Spectrum and CPC disassemblies went into every brief as leads only, and the comments were written from the 6502 bytes; that is how the C64's own room-count and jump-sound differences were found rather than copied over.
- `70-minisite`: "the player is required, with a button for every tune the game stores, unused ones too": the Music tab plays all 35 requests, including the jump blip the game never asks for, through the game's own driver.

## What was changed in the kit

None.

## Candidates

A comment on a table of numbers can describe what the numbers seem to mean
("very low notes") without anyone computing them. The frequency table's
first ten entries were called very low notes in the notes and listing;
working the frequencies out for the Discoveries page showed they are out of
order and mostly not low. A skill line in 60-verify could say: a comment
that characterises table values (low, high, in order, a scale) states the
computed values it rests on.

## Maintainer asks

None.

## What cost the most time

A decoder for the packed room format; a note in the C64 steps skill that a
documented other version's data parser is the first thing to port would
have saved most of it.

Host: Linux x86_64 cloud container, Xvfb; VICE x64sc v4.0.0; regenerator2000
0.9.20; Python 3.13.18; Node 22.23.5.
