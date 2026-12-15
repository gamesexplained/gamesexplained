# Dun Darach — kit feedback

Written in the retrospective (`kit/skills/core/80-retro`). Which skill text
changed what the run did, what the skills and kit got wrong or left out,
what was changed, what needs a maintainer's decision, what cost the most
time, operating system and tool versions.

## Skill text that changed what I did

- `70-minisite`: "a viewer that asks for every frame finds the shapes the listing missed": I drew every sprite on the tape, not only those a table points at, and found a street sign for a street the city does not have, a door plate numbered 68 that no door carries, the statue drawn with the rat's sitting picture and a blank sprite no thing uses.
- `70-minisite`: "Draw every one of them as a picture from the extracted bytes": the Map tab draws every street with the port's own drawing routine, and holding that drawing against the maps printed in 1985 showed north-south and east-west swapped in two tables, four lists and the player's coordinates.
- `70-minisite`: "a claim by a maker or a magazine that the code confirms or contradicts": I held Sinclair User's 55 streets against the code's 49 street segments, and the booklet's money "earned by working" against every routine that adds money, none of which pays a wage.
- `60-verify`: "Poke the variable, watch the screen": a poke of bit 13 of FRAMES showed the torch out by day, which confirmed what the greeting strings had shown about the day flag.

## What was changed in the kit

- `kit/spectrum/lockstep.js`: a stretch in which the port reports T-states while the game waits at a stop now ends as a divergence after `maxFrames` frames of them, where it used to run for ever; its header says a wait for a key pressed part way through a stretch makes each read a checkpoint. `kit/spectrum/test_lockstep.js` holds the first. Why: the port's key wait, which counts T-states, hung the lockstep with no message when it ran past the game's last read.
- `kit/skills/core/60-verify`, "Poke the variable, watch the screen": now says to test a flag in both of its states against something it picks that a reader can see. It would have mattered in games/c64/chuckie-egg-2, whose sample found three creature flags the wrong way round. Lesson: `kit/lessons/2026-12-15-dun-darach.md`.

## Candidates

Direction names given the wrong way round. The listing named the two street tables, their scenery lists, the location records' street lists and the player's two coordinates with north-south and east-west swapped, and every comment agreed with the others, because each came from the same first guess. Nothing in the listing could show it; the Map tab did, when its drawing was held against the street names (the west wall at the smallest y) and the maps printed in 1985. A rule in `50-coverage` could say: when a comment gives a direction (north, east, left, up) to an axis, a table or a coordinate, check it against something in the game that names a direction, such as a street name, a compass on the screen or a printed map. No other game folder showed the same mistake, so it waits here.

## Maintainer asks

- #1151: Have the reader review check phones with touch on

## What cost the most time

The 60-verify rule added on this branch, testing a flag in both states against what it picks, would have saved the most: the day flag's wrong meaning had spread into the listing, `facts.md`, How it works and the port's comments before the Graphics tab showed it.

## Operating system and tools

Linux x86_64 (Ubuntu 24.04, no display), a hosted cloud session. ZEsarUX 13.0 (release `ZEsarUX_linux-13.0-ubuntu24_x86_64.tar.gz`) and SkoolKit 10.2 behaved as `kit/skills/spectrum/tool-zesarux` and `tool-skoolkit` say. Python 3.13.18, Node 22.23.5.
