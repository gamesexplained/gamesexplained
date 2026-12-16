# Jack the Nipper II: In Coconut Capers — kit feedback

Written in the retrospective (`kit/skills/core/80-retro`). Which skill text
changed what the run did, what the skills and kit got wrong or left out,
what was changed, what needs a maintainer's decision, what cost the most
time, operating system and tool versions.

## Skill text that changed what I did

- `75-review`: "check any claim a repair adds against the code or a live run": repairing the reader's finding that Jack was drawn hi-res, I checked why the reference frame had his sprite in hi-res before writing a caption about it, and found the start-of-game bug that draws him so in about one game in seven.
- `70-minisite`: "is shown happening in a state normal play reaches": I reproduced the bug from power-on with one press of fire at chosen raster lines in VICE, with no pokes, before giving it a section on Discoveries.

## What was changed in the kit

- `kit/skills/core/60-verify`, "It was going to happen anyway": a wait of whole frames lands every input at the same point of the frame, so to see the spread move the input across a frame, and treat a reference screenshot or rebuilt frame as one sample; the same trap is in `games/c64/ancipital`, whose attract demo's route changed with the point of the frame the program started at. Lesson: `kit/lessons/2026-12-15-jack-the-nipper-ii.md`.
- `kit/c64/lockstep.js`: `P.io.irqFlags()` gives a handler being run the status register of the code the game's interrupt came inside. This game's frame interrupt adds the timers with the carry it finds, with no CLC first, so a port cannot work the bit out; without this the lockstep stopped on the random number. The 'vic' comparison now stops at `$D02E`: `$D02F`-`$D03F` are not on the chip, and comparing them reported differences the game does not have.
- `kit/c64/test_lockstep_irqflags.js`: a self-test of `irqFlags`, with nested interrupts and without, and of a port that takes the carry as 0 failing.

## Candidates

None.

## Maintainer asks

- #1158: vice.py: let a script press input at a chosen raster line

## What cost the most time

A way in `kit/c64/vice.py` to give input at a chosen raster line (#1158) would have saved the most: the bug was in the reference frame from the first day, and finding the lines that show it took stepping instructions by hand.

## Operating system and tools

Linux 6.18 x86_64 (Ubuntu 24.04.5 in a cloud container); VICE v4.0.0 from github.com/barryw/vice-mcp, `check-emulator` 57 of 57; regenerator2000 0.9.20. Nothing the install notes need to add.
