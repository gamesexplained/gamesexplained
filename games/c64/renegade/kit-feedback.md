# Renegade — kit feedback

Written in the retrospective (`kit/skills/core/80-retro`). Linux x86_64
cloud container, VICE 4.0.0 (x64sc, GUI build under Xvfb), regenerator2000
0.9.20, Python 3, Node 22.

## Skill text that changed what I did

- `70-minisite`: "A map or screen a page draws from the game's data takes its character set, colour mode and shared colours from the registers the game sets for that band of the screen": I compared the map renderer's pixels with the emulator's screenshot, and that comparison found the charset copy that leaves `$F500` unwritten.
- `70-minisite`: "Draw from the memory the game draws from": the renderer copies each level's charset the way `memcpy` does, its missed byte included, instead of reading the shapes straight from the source table.
- `70-minisite`: "A shape the game paints into the screen itself is drawn by the game's own routine on the kit's processor": the fighter viewer runs `build_sprites` rather than a port of its placement rules, which have three cases and a multiplexed sprite.

## What was changed in the kit

None.

## Candidates

None.

## Maintainer asks

None.

## What cost the most time

The project helper that lists callers read VICE 4.0.0 snapshots at the wrong offset until it was switched to the kit's `snapshot.read`; the kit's own reader would have saved the hour.
