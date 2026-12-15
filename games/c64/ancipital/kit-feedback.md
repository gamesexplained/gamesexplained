# Ancipital — kit feedback

Written in the retrospective (`kit/skills/core/80-retro`). Which skill text
changed what the run did, what the skills and kit got wrong or left out,
what was changed, what needs a maintainer's decision, what cost the most
time, operating system and tool versions.

## Skill text that changed what I did

- `60-verify`: "every run from one snapshot makes the same "random" choice, so one result from it is one sample": when the port's attract demo went to room 60 and VICE's to room 68, I ran the demo from 20 start phases instead of trusting the one run, and the page now says room 68 comes first about one time in three.
- `c64-reference`: "Test the reset as well (`vice_machine_reset`), because it is not the same path": I reset the game in VICE during play, saw the title come back, and kept the frozen game that followed off the page as an open question.
- `70-minisite`: "A `Bug:` is shown happening in a state normal play reaches": the G goat bug is shown from an arrival in room 25 and the bomb, and the best-game-at-100 % lead stayed in `TODO.md`, as it needs a score set by hand.
- `70-minisite`: "Read every score, date and quotation off the scanned page, not off the archive's text layer": the text layer of Personal Computer Games had lost the review's scores and misread the panel's names; the Overview's figures come from the page images.

## What was changed in the kit

None.

## Candidates

- **A no-input outcome depends on the start's phase within the frame.**
  This game's attract demo draws its rooms from a table of random numbers
  that the interrupt also draws from, so which room comes first depends on
  where the raster is when the program is handed control, which a disk
  load leaves to chance. One run from one snapshot showed room 68 first,
  and a first draft called it certain; the port's different answer caught
  it, and 20 starts with a delay loop of up to a frame before the
  hand-over showed five different first rooms. `60-verify` says one run
  from a snapshot is one sample and suggests waiting a different number of
  frames, but a wait of whole frames keeps the phase. The skill would say:
  for an outcome with no input, vary the start by part of a frame (a delay
  loop of a few thousand cycles before the program starts), as whole
  frames change nothing. The lesson is in `kit/lessons/2026-12-15-ancipital.md`.

## Maintainer asks

None.

## What cost the most time

A kit script that starts a snapshot at several phases of the frame and reports each outcome would have saved the hour spent on the attract demo's first room.

## Operating system and tools

Linux x86-64 (the cloud container), VICE vice-mcp v4.0.0, regenerator2000 0.9.20, Node and Chromium as installed in the container.
